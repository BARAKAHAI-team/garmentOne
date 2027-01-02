import { Readable } from 'node:stream';
import { NextFunction, Request, RequestHandler, Response, Router } from 'express';
import { log } from '../lib/logger';
import { getSupabaseAdmin } from '../lib/supabase';
import { requireAuth } from '../middleware/auth';
import { mapEntitlementRow } from '../services/mappers';
import {
  isSmtpConfigured,
  sendDownloadLinkEmail,
  type DownloadLinkEmailFile,
} from '../services/notificationService';
import { isSyntheticPhoneEmail } from '../services/phoneAuthService';
import {
  consumeOneTimeDownloadToken,
  createOneTimeDownloadToken,
  createSignedDownloadUrl,
  deriveFileFormat,
  getR2ObjectStream,
  StorageHttpError,
} from '../services/storageService';

const EMAIL_LINK_TTL_SECONDS = 600; // 10 minutes
const EMAIL_LINK_COOLDOWN_MS = 30_000; // 30s anti-spam cooldown per user+item
const emailLinkCooldowns = new Map<string, number>();

const wrap =
  (fn: (req: Request, res: Response) => Promise<unknown>): RequestHandler =>
  (req: Request, res: Response, next: NextFunction) => {
    fn(req, res).catch((err) => {
      if (err instanceof StorageHttpError) {
        return res.status(err.status).json({ error: err.message });
      }
      return next(err);
    });
  };

function getStreamBaseUrl(req: Request): string {
  const protoHeader = req.headers['x-forwarded-proto'];
  const proto = Array.isArray(protoHeader)
    ? protoHeader[0]
    : (protoHeader?.split(',')[0] ?? req.protocol ?? 'http');
  const host = req.get('host') || 'localhost:4000';
  return `${proto.trim()}://${host}`;
}

export const downloadsRouter = Router();

/**
 * POST /api/downloads/free/:patternId
 * Requires sign-in (`requireAuth`). Verifies pattern is free, records entitlement + download log,
 * and returns a 60-second single-use download URL that streams privately from Cloudflare R2.
 */
downloadsRouter.post(
  '/free/:patternId',
  requireAuth,
  wrap(async (req, res) => {
    const userId = req.user!.id;
    const patternId = String(req.params.patternId ?? '');

    const supabase = getSupabaseAdmin();
    const { data: pattern, error: patErr } = await supabase
      .from('patterns')
      .select('id, slug, is_free, formats, status')
      .eq('id', patternId)
      .maybeSingle();

    if (patErr || !pattern) {
      return res.status(404).json({ error: 'Pattern not found.' });
    }
    if (!pattern.is_free) {
      return res.status(403).json({ error: 'This pattern requires purchase before downloading.' });
    }

    const { data: existing } = await supabase
      .from('entitlements')
      .select('*, patterns(slug, category_slug, title, formats)')
      .eq('user_id', userId)
      .eq('pattern_id', pattern.id)
      .maybeSingle();

    let savedRow = existing as Record<string, unknown> | null;
    if (savedRow) {
      const used = Number(savedRow.downloads_used ?? 0);
      const max = Number(savedRow.max_downloads ?? 5);
      const nextUsed = Math.min(max, used + 1);
      const { data: updated, error } = await supabase
        .from('entitlements')
        .update({ downloads_used: nextUsed })
        .eq('id', String(savedRow.id))
        .select('*, patterns(slug, category_slug, title, formats)')
        .single();
      if (error || !updated) {
        return res.status(400).json({ error: error?.message ?? 'Could not update download count.' });
      }
      savedRow = updated as Record<string, unknown>;
    } else {
      const { data: inserted, error } = await supabase
        .from('entitlements')
        .insert({
          user_id: userId,
          pattern_id: pattern.id,
          source: 'free',
          downloads_used: 1,
          max_downloads: 5,
        })
        .select('*, patterns(slug, category_slug, title, formats)')
        .single();
      if (error || !inserted) {
        return res.status(400).json({ error: error?.message ?? 'Could not record pattern download.' });
      }
      savedRow = inserted as Record<string, unknown>;
    }

    const entitlement = mapEntitlementRow(savedRow);

    const { data: fileRows } = await supabase
      .from('pattern_files')
      .select('id, file_name, format, storage_bucket, storage_path, size_bytes')
      .eq('pattern_id', pattern.id)
      .order('created_at', { ascending: true });

    const attachedFiles = fileRows ?? [];
    const primaryFile = attachedFiles[0];
    const logFormat = primaryFile?.format
      ? String(primaryFile.format)
      : deriveFileFormat(String(primaryFile?.file_name ?? pattern.slug));

    await supabase.from('download_logs').insert({
      entitlement_id: entitlement.id,
      user_id: userId,
      format: logFormat,
    });

    const files: Array<{
      id: string;
      fileName: string;
      format: string;
      sizeBytes: number;
      downloadUrl: string;
      expiresInSeconds: number;
    }> = [];

    for (const row of attachedFiles) {
      if (!row.storage_path) continue;
      const issued = await createOneTimeDownloadToken({
        userId,
        entitlementId: entitlement.id,
        patternFileId: String(row.id),
        storageBucket: String(row.storage_bucket ?? 'r2'),
        storagePath: String(row.storage_path),
        fileName: String(row.file_name ?? pattern.slug),
      });
      files.push({
        id: String(row.id),
        fileName: String(row.file_name ?? pattern.slug),
        format: String(row.format ?? deriveFileFormat(String(row.file_name ?? pattern.slug))),
        sizeBytes: Number(row.size_bytes ?? 0),
        downloadUrl: `${getStreamBaseUrl(req)}/api/downloads/stream/${issued.token}`,
        expiresInSeconds: issued.expiresInSeconds,
      });
    }

    const downloadUrl = files[0]?.downloadUrl;
    const expiresInSeconds = files[0]?.expiresInSeconds;
    if (files.length > 0) {
      log.download(
        `Issued ${files.length} one-time 60s FREE pattern link(s) for "${pattern.slug}" -> user=${userId}`
      );
    }

    return res.json({
      fileName: (primaryFile?.file_name as string | undefined) || String(pattern.slug),
      entitlement,
      downloadUrl,
      expiresInSeconds,
      files,
    });
  })
);

/**
 * POST /api/downloads/entitlement/:entitlementId
 * Verifies ownership + remaining quota, increments `downloads_used`, logs download,
 * and returns a 60-second single-use download URL that streams privately from Cloudflare R2.
 */
downloadsRouter.post(
  '/entitlement/:entitlementId',
  requireAuth,
  wrap(async (req, res) => {
    const userId = req.user!.id;
    const entitlementId = String(req.params.entitlementId ?? '');

    const supabase = getSupabaseAdmin();
    const { data: target, error: fetchErr } = await supabase
      .from('entitlements')
      .select('*, patterns(slug, category_slug, title, formats)')
      .eq('id', entitlementId)
      .eq('user_id', userId)
      .maybeSingle();

    if (fetchErr || !target) {
      return res.status(404).json({ error: 'Entitlement not found.' });
    }

    const used = Number(target.downloads_used ?? 0);
    const max = Number(target.max_downloads ?? 5);
    if (used >= max) {
      return res.status(403).json({ error: 'Maximum download limit reached.' });
    }

    const { data: updated, error: updErr } = await supabase
      .from('entitlements')
      .update({ downloads_used: used + 1 })
      .eq('id', entitlementId)
      .eq('user_id', userId)
      .select('*, patterns(slug, category_slug, title, formats)')
      .single();

    if (updErr || !updated) {
      return res.status(400).json({ error: updErr?.message ?? 'Could not update entitlement.' });
    }

    const mapped = mapEntitlementRow(updated as Record<string, unknown>);

    const { data: fileRows } = await supabase
      .from('pattern_files')
      .select('id, file_name, format, storage_bucket, storage_path, size_bytes')
      .eq('pattern_id', mapped.patternId)
      .order('created_at', { ascending: true });

    const attachedFiles = fileRows ?? [];
    const primaryFile = attachedFiles[0];
    const logFormat = primaryFile?.format
      ? String(primaryFile.format)
      : deriveFileFormat(String(primaryFile?.file_name ?? mapped.patternSlug));

    await supabase.from('download_logs').insert({
      entitlement_id: mapped.id,
      user_id: userId,
      format: logFormat,
    });

    const files: Array<{
      id: string;
      fileName: string;
      format: string;
      sizeBytes: number;
      downloadUrl: string;
      expiresInSeconds: number;
    }> = [];

    for (const row of attachedFiles) {
      if (!row.storage_path) continue;
      const issued = await createOneTimeDownloadToken({
        userId,
        entitlementId: mapped.id,
        patternFileId: String(row.id),
        storageBucket: String(row.storage_bucket ?? 'r2'),
        storagePath: String(row.storage_path),
        fileName: String(row.file_name ?? mapped.patternSlug),
      });
      files.push({
        id: String(row.id),
        fileName: String(row.file_name ?? mapped.patternSlug),
        format: String(row.format ?? deriveFileFormat(String(row.file_name ?? mapped.patternSlug))),
        sizeBytes: Number(row.size_bytes ?? 0),
        downloadUrl: `${getStreamBaseUrl(req)}/api/downloads/stream/${issued.token}`,
        expiresInSeconds: issued.expiresInSeconds,
      });
    }

    const downloadUrl = files[0]?.downloadUrl;
    const expiresInSeconds = files[0]?.expiresInSeconds;
    if (files.length > 0) {
      log.download(
        `Issued ${files.length} one-time 60s PAID pattern link(s) for "${mapped.patternSlug}" -> user=${userId}`
      );
    }

    return res.json({
      ...mapped,
      fileName: (primaryFile?.file_name as string | undefined) || mapped.title,
      downloadUrl,
      expiresInSeconds,
      files,
    });
  })
);

/**
 * GET /api/downloads/stream/:token
 * Single-use, 60-second anti-share download endpoint.
 * Atomically burns the token on first GET so sharing or reusing the link always returns 410 Gone.
 * Never exposes R2 bucket names or presigned URLs to the browser.
 */
downloadsRouter.get(
  '/stream/:token',
  wrap(async (req, res) => {
    const token = String(req.params.token ?? '').trim();
    const record = await consumeOneTimeDownloadToken(token);

    if (!record) {
      log.download(`Rejected download token (expired or already used): ${token.slice(0, 8)}...`);
      res.setHeader('Cache-Control', 'no-store, private');
      return res.status(410).json({
        error:
          'This one-time download link has expired or has already been used. Please start a fresh download from your account.',
      });
    }

    log.download(`Consumed one-time token -> streaming "${record.file_name}" to user=${record.user_id}`);

    const safeFileName = String(record.file_name || 'pattern-file').replace(/["\r\n]/g, '');
    const bucket = String(record.storage_bucket ?? 'r2');
    const storagePath = String(record.storage_path);

    res.setHeader('Cache-Control', 'no-store, private');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Disposition', `attachment; filename="${safeFileName}"`);

    if (bucket === 'r2' || storagePath.startsWith('pattern-files/')) {
      const obj = await getR2ObjectStream(storagePath);
      if (obj.ContentType) {
        res.setHeader('Content-Type', obj.ContentType);
      } else {
        res.setHeader('Content-Type', 'application/octet-stream');
      }
      if (obj.ContentLength) {
        res.setHeader('Content-Length', String(obj.ContentLength));
      }
      const body = obj.Body;
      if (body && typeof (body as Readable).pipe === 'function') {
        (body as Readable).pipe(res);
        return;
      }
      if (body && 'transformToByteArray' in body) {
        const bytes = await body.transformToByteArray();
        res.end(Buffer.from(bytes));
        return;
      }
      return res.status(404).json({ error: 'File stream unavailable.' });
    }

    // Legacy Supabase Storage fallback
    const signedUrl = await createSignedDownloadUrl({
      storageBucket: bucket,
      storagePath,
      downloadFileName: safeFileName,
      expiresInSeconds: 60,
    });
    return res.redirect(302, signedUrl);
  })
);

/**
 * GET /api/downloads/print?orderNumber=...&slug=...
 * Resolves printable product artwork after verifying paid order status.
 */
downloadsRouter.get(
  '/print',
  wrap(async (req, res) => {
    const orderNumber = String(req.query.orderNumber ?? '').trim();
    const slug = String(req.query.slug ?? '').trim();

    if (!slug) {
      return res.status(400).json({ error: 'Missing item slug.' });
    }

    const supabase = getSupabaseAdmin();

    const { data: prod } = await supabase
      .from('products')
      .select('id, slug, name, size_chart')
      .eq('slug', slug)
      .maybeSingle();

    const chart = prod?.size_chart as {
      printFile?: { fileName?: string; url?: string; priceInr?: number } | null;
    } | null;

    const rawUrl = chart?.printFile?.url;
    if (!rawUrl || !prod) {
      return res.status(404).json({ error: 'No print file found for this item.' });
    }

    const fileName = chart?.printFile?.fileName || `${slug}-print-artwork`;
    const isPaidPrint = Number(chart?.printFile?.priceInr ?? 0) > 0;

    if (isPaidPrint) {
      if (!orderNumber) {
        return res.status(403).json({ error: 'Purchase required to download this print file.' });
      }
      const { data: order } = await supabase
        .from('orders')
        .select('id, payment_status, order_items(slug, product_id)')
        .eq('order_number', orderNumber)
        .maybeSingle();

      if (!order || order.payment_status !== 'paid') {
        return res.status(403).json({ error: 'Payment has not been completed for this order.' });
      }

      const orderItems = (order.order_items ?? []) as Array<{
        slug?: string | null;
        product_id?: string | null;
      }>;
      const purchasedThisPrint = orderItems.some(
        (item) => item.slug === prod.slug || item.product_id === prod.id
      );
      if (!purchasedThisPrint) {
        return res.status(403).json({ error: 'This print file is not part of that order.' });
      }
    }

    if (rawUrl.startsWith('r2://')) {
      const r2Key = rawUrl.slice('r2://'.length);
      let userId: string | null = null;
      const authHeader = req.headers.authorization;
      const bearer = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;
      if (bearer) {
        const { data: authRes } = await supabase.auth.getUser(bearer);
        userId = authRes.user?.id ?? null;
      }

      if (userId) {
        const issued = await createOneTimeDownloadToken({
          userId,
          storageBucket: 'r2',
          storagePath: r2Key,
          fileName,
        });
        log.download(`Issued 60s one-time product print link for "${slug}" -> "${fileName}"`);
        return res.json({
          downloadUrl: `${getStreamBaseUrl(req)}/api/downloads/stream/${issued.token}`,
          fileName,
          expiresInSeconds: issued.expiresInSeconds,
        });
      }

      const downloadUrl = await createSignedDownloadUrl({
        storageBucket: 'r2',
        storagePath: r2Key,
        downloadFileName: fileName,
        expiresInSeconds: 60,
      });
      log.download(`Issued 60s signed product print URL for "${slug}" -> "${fileName}"`);
      return res.json({ downloadUrl, fileName, expiresInSeconds: 60 });
    }

    return res.json({ downloadUrl: rawUrl, fileName });
  })
);

/**
 * POST /api/downloads/email-link
 * Sends an email via SMTP to the signed-in user containing single-use download link(s)
 * active for 10 minutes (600s). Supports both pattern entitlements and paid product print files.
 */
downloadsRouter.post(
  '/email-link',
  requireAuth,
  wrap(async (req, res) => {
    if (!isSmtpConfigured()) {
      return res.status(503).json({
        error: 'Email service is temporarily unavailable. Please try downloading directly.',
      });
    }

    const userId = req.user!.id;
    const body = (req.body ?? {}) as {
      entitlementId?: string;
      orderNumber?: string;
      slug?: string;
    };
    const entitlementId = String(body.entitlementId ?? '').trim();
    const orderNumber = String(body.orderNumber ?? '').trim();
    const slug = String(body.slug ?? '').trim();

    if (!entitlementId && !(orderNumber && slug)) {
      return res.status(400).json({ error: 'Missing download reference.' });
    }

    const cooldownKey = entitlementId
      ? `${userId}:ent:${entitlementId}`
      : `${userId}:print:${orderNumber}:${slug}`;
    const lastSentAt = emailLinkCooldowns.get(cooldownKey) ?? 0;
    const remainingMs = EMAIL_LINK_COOLDOWN_MS - (Date.now() - lastSentAt);
    if (remainingMs > 0) {
      const waitSec = Math.ceil(remainingMs / 1000);
      return res.status(429).json({
        error: `Please wait ${waitSec}s before requesting another email link.`,
      });
    }

    const supabase = getSupabaseAdmin();

    // Resolve recipient strictly from the authenticated user's account/order (never from req.body).
    // Ignore synthetic phone-auth emails so phone OTP users receive mail at their real contact email.
    let recipientEmail =
      req.user?.email && !isSyntheticPhoneEmail(req.user.email)
        ? String(req.user.email).trim()
        : '';
    if (!recipientEmail) {
      const { data: profile } = await supabase
        .from('profiles')
        .select('email')
        .eq('id', userId)
        .maybeSingle();
      const profileEmail = String(profile?.email ?? '').trim();
      recipientEmail = !isSyntheticPhoneEmail(profileEmail) ? profileEmail : '';
    }

    if (entitlementId) {
      const { data: target, error: fetchErr } = await supabase
        .from('entitlements')
        .select('*, patterns(slug, category_slug, title, formats)')
        .eq('id', entitlementId)
        .eq('user_id', userId)
        .maybeSingle();

      if (fetchErr || !target) {
        return res.status(404).json({ error: 'Download entitlement not found.' });
      }

      const used = Number(target.downloads_used ?? 0);
      const max = Number(target.max_downloads ?? 5);
      if (used >= max) {
        return res.status(403).json({ error: 'Maximum download limit reached.' });
      }

      let verifiedOrderNumber: string | undefined;
      if (target.order_id) {
        const { data: linkedOrder } = await supabase
          .from('orders')
          .select('order_number, contact_email')
          .eq('id', String(target.order_id))
          .eq('user_id', userId)
          .maybeSingle();
        if (linkedOrder?.order_number) {
          verifiedOrderNumber = String(linkedOrder.order_number);
        }
        if (!recipientEmail && linkedOrder?.contact_email) {
          recipientEmail = String(linkedOrder.contact_email).trim();
        }
      }

      if (!recipientEmail || !recipientEmail.includes('@')) {
        return res.status(400).json({
          error: 'No email address saved on your account yet. Please add one in Account → Profile first.',
        });
      }

      const mapped = mapEntitlementRow(target as Record<string, unknown>);
      const { data: fileRows } = await supabase
        .from('pattern_files')
        .select('id, file_name, format, storage_bucket, storage_path, size_bytes')
        .eq('pattern_id', mapped.patternId)
        .order('created_at', { ascending: true });

      const attachedFiles = (fileRows ?? []).filter((r) => Boolean(r.storage_path));
      if (attachedFiles.length === 0) {
        return res.status(404).json({ error: 'No downloadable files attached yet for this pattern.' });
      }

      const emailFiles: DownloadLinkEmailFile[] = [];
      for (const row of attachedFiles) {
        const issued = await createOneTimeDownloadToken({
          userId,
          entitlementId: mapped.id,
          patternFileId: String(row.id),
          storageBucket: String(row.storage_bucket ?? 'r2'),
          storagePath: String(row.storage_path),
          fileName: String(row.file_name ?? mapped.patternSlug),
          ttlSeconds: EMAIL_LINK_TTL_SECONDS,
        });
        emailFiles.push({
          fileName: String(row.file_name ?? mapped.patternSlug),
          sizeBytes: Number(row.size_bytes ?? 0),
          downloadUrl: `${getStreamBaseUrl(req)}/api/downloads/stream/${issued.token}`,
        });
      }

      await sendDownloadLinkEmail({
        to: recipientEmail,
        itemTitle: mapped.title,
        orderNumber: verifiedOrderNumber,
        expiresMinutes: Math.round(EMAIL_LINK_TTL_SECONDS / 60),
        files: emailFiles,
      });

      const nextUsed = used + 1;
      await supabase
        .from('entitlements')
        .update({ downloads_used: nextUsed })
        .eq('id', entitlementId)
        .eq('user_id', userId);

      const primaryFile = attachedFiles[0];
      const logFormat = primaryFile?.format
        ? String(primaryFile.format)
        : deriveFileFormat(String(primaryFile?.file_name ?? mapped.patternSlug));
      await supabase.from('download_logs').insert({
        entitlement_id: mapped.id,
        user_id: userId,
        format: logFormat,
      });

      emailLinkCooldowns.set(cooldownKey, Date.now());
      log.download(
        `Emailed ${emailFiles.length} 10m one-time pattern link(s) for "${mapped.patternSlug}" -> ${recipientEmail}`
      );

      return res.json({
        ok: true,
        sentTo: recipientEmail,
        expiresInSeconds: EMAIL_LINK_TTL_SECONDS,
        fileCount: emailFiles.length,
        downloadsUsed: nextUsed,
        maxDownloads: max,
      });
    }

    // Paid product printable artwork email link
    const { data: prod } = await supabase
      .from('products')
      .select('id, slug, name, size_chart')
      .eq('slug', slug)
      .maybeSingle();

    const chart = prod?.size_chart as {
      printFile?: { fileName?: string; url?: string; priceInr?: number } | null;
    } | null;

    const rawUrl = chart?.printFile?.url;
    if (!rawUrl || !prod) {
      return res.status(404).json({ error: 'No print file found for this item.' });
    }

    const { data: order } = await supabase
      .from('orders')
      .select('id, order_number, payment_status, contact_email, order_items(slug, product_id)')
      .eq('order_number', orderNumber)
      .eq('user_id', userId)
      .maybeSingle();

    if (!order || order.payment_status !== 'paid') {
      return res.status(403).json({ error: 'A paid order belonging to your account is required.' });
    }

    const orderItems = (order.order_items ?? []) as Array<{
      slug?: string | null;
      product_id?: string | null;
    }>;
    const purchasedThisPrint = orderItems.some(
      (item) => item.slug === prod.slug || item.product_id === prod.id
    );
    if (!purchasedThisPrint) {
      return res.status(403).json({ error: 'This print file is not part of that order.' });
    }

    if (!recipientEmail && order.contact_email) {
      recipientEmail = String(order.contact_email).trim();
    }
    if (!recipientEmail || !recipientEmail.includes('@')) {
      return res.status(400).json({ error: 'No email address found on your account.' });
    }

    const fileName = chart?.printFile?.fileName || `${slug}-print-artwork`;
    let downloadUrl = rawUrl;
    if (rawUrl.startsWith('r2://')) {
      const r2Key = rawUrl.slice('r2://'.length);
      const issued = await createOneTimeDownloadToken({
        userId,
        storageBucket: 'r2',
        storagePath: r2Key,
        fileName,
        ttlSeconds: EMAIL_LINK_TTL_SECONDS,
      });
      downloadUrl = `${getStreamBaseUrl(req)}/api/downloads/stream/${issued.token}`;
    }

    await sendDownloadLinkEmail({
      to: recipientEmail,
      itemTitle: `${prod.name} — Print File`,
      orderNumber: String(order.order_number),
      expiresMinutes: Math.round(EMAIL_LINK_TTL_SECONDS / 60),
      files: [{ fileName, downloadUrl }],
    });

    emailLinkCooldowns.set(cooldownKey, Date.now());
    log.download(
      `Emailed 10m one-time print file link for "${slug}" (${order.order_number}) -> ${recipientEmail}`
    );

    return res.json({
      ok: true,
      sentTo: recipientEmail,
      expiresInSeconds: EMAIL_LINK_TTL_SECONDS,
      fileCount: 1,
    });
  })
);
