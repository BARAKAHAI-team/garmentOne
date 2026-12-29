import { NextFunction, Request, RequestHandler, Response, Router } from 'express';
import multer from 'multer';
import { formatBytesCompact, log } from '../lib/logger';
import { getSupabaseAdmin } from '../lib/supabase';
import { requireAdmin } from '../middleware/auth';
import {
  mapJobOrderRow,
  mapOrderRow,
  mapPatternRow,
  mapPostRow,
  mapProductRow,
} from '../services/mappers';
import * as storageService from '../services/storageService';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 100 * 1024 * 1024 }, // 100 MB max
});

const maybeMultipart: RequestHandler = (req, res, next) => {
  const ct = req.headers['content-type'] ?? '';
  if (ct.includes('multipart/form-data')) {
    return upload.single('file')(req, res, next);
  }
  return next();
};

const wrap =
  (fn: (req: Request, res: Response) => Promise<unknown>): RequestHandler =>
  (req: Request, res: Response, next: NextFunction) => {
    fn(req, res).catch((err) => {
      if (err instanceof storageService.StorageHttpError) {
        return res.status(err.status).json({ error: err.message });
      }
      return next(err);
    });
  };

export const adminRouter = Router();
adminRouter.use(requireAdmin);

/**
 * POST /api/admin/data
 * Unified admin endpoint backed by Cloudinary (public images), Cloudflare R2 (private CDR/AI/PDF/XLSX & print files),
 * and Supabase Postgres (catalog, orders, jobs, and file metadata links).
 */
adminRouter.post(
  '/data',
  maybeMultipart,
  wrap(async (req, res) => {
    const supabase = getSupabaseAdmin();
    const contentType = req.headers['content-type'] ?? '';

    if (contentType.includes('multipart/form-data')) {
      const action = String(req.body?.action ?? '');
      if (!req.file) {
        return res.status(400).json({ error: 'Missing file upload.' });
      }
      log.admin(
        `Upload action=${action} file="${req.file.originalname}" (${formatBytesCompact(req.file.size)})`
      );

      if (action === 'uploadPublicAsset') {
        const folder = String(req.body?.folder ?? 'patterns') as storageService.PublicUploadFolder;
        const slug = String(req.body?.slug ?? 'item');
        if (!['patterns', 'products', 'posts', 'product-prints'].includes(folder)) {
          return res.status(400).json({ error: 'Invalid upload folder.' });
        }
        const uploaded = await storageService.uploadPublicAsset({
          buffer: req.file.buffer,
          folder,
          slug,
          fileName: req.file.originalname,
          mimeType: req.file.mimetype,
        });
        return res.json({ data: uploaded.url });
      }

      if (action === 'uploadPrivatePatternFile') {
        const patternId = String(req.body?.patternId ?? '');
        const format = req.body?.format ? String(req.body.format) : undefined;
        const record = await storageService.uploadPrivatePatternFile({
          patternId,
          format,
          buffer: req.file.buffer,
          fileName: req.file.originalname,
          mimeType: req.file.mimetype,
          sizeBytes: req.file.size,
        });
        return res.json({ data: record });
      }

      return res.status(400).json({ error: `Unknown multipart action: ${action}` });
    }

    const body = (req.body ?? {}) as { action?: string; payload?: Record<string, unknown> };
    const action = body.action ?? '';
    const payload = body.payload ?? {};
    if (action !== 'getAdminNotifications') {
      log.admin(`action=${action}`);
    }

    switch (action) {
      case 'getAdminDashboardStats': {
        const [patternsRes, productsRes, postsRes, ordersRes, jobsRes] = await Promise.all([
          supabase.from('patterns').select('id', { count: 'exact', head: true }),
          supabase.from('products').select('id', { count: 'exact', head: true }),
          supabase.from('posts').select('id', { count: 'exact', head: true }),
          supabase
            .from('orders')
            .select('*, order_items(*), shipments(*)', { count: 'exact' })
            .order('created_at', { ascending: false })
            .limit(5),
          supabase
            .from('job_orders')
            .select('*, job_attachments(*)', { count: 'exact' })
            .order('created_at', { ascending: false })
            .limit(5),
        ]);

        const firstError =
          patternsRes.error || productsRes.error || postsRes.error || ordersRes.error || jobsRes.error;
        if (firstError) {
          return res.json({
            data: {
              patternsCount: 0,
              productsCount: 0,
              postsCount: 0,
              ordersCount: 0,
              jobsCount: 0,
              recentOrders: [],
              recentJobs: [],
              schemaReady: false,
              schemaError: `${firstError.code ? `[${firstError.code}] ` : ''}${firstError.message}`,
            },
          });
        }

        return res.json({
          data: {
            patternsCount: patternsRes.count ?? 0,
            productsCount: productsRes.count ?? 0,
            postsCount: postsRes.count ?? 0,
            ordersCount: ordersRes.count ?? 0,
            jobsCount: jobsRes.count ?? 0,
            recentOrders: (ordersRes.data ?? []).map((r) => mapOrderRow(r as Record<string, unknown>)),
            recentJobs: (jobsRes.data ?? []).map((r) => mapJobOrderRow(r as Record<string, unknown>)),
            schemaReady: true,
          },
        });
      }

      case 'getPatternFiles': {
        const patternId = String(payload.patternId ?? '');
        const { data, error } = await supabase
          .from('pattern_files')
          .select('*')
          .eq('pattern_id', patternId)
          .order('format');
        if (error) return res.status(400).json({ error: error.message });
        return res.json({
          data: (data ?? []).map((row) =>
            storageService.mapPatternFileRow(row as Record<string, unknown>)
          ),
        });
      }

      case 'deletePatternFile': {
        const fileId = String(payload.fileId ?? '');
        const storagePath = String(payload.storagePath ?? '');
        await storageService.deletePatternFile({ fileId, storagePath });
        return res.json({ data: true });
      }

      case 'getAdminSignedUrl': {
        const bucket = String(payload.bucket ?? 'r2');
        const path = String(payload.path ?? '');
        if (!['r2', 'pattern-files', 'job-attachments'].includes(bucket) || !path) {
          return res.status(400).json({ error: 'Invalid bucket or path.' });
        }
        const signedUrl = await storageService.createSignedDownloadUrl({
          storageBucket: bucket,
          storagePath: path,
          expiresInSeconds: 120,
        });
        return res.json({ data: signedUrl });
      }

      case 'adminGetPatterns': {
        const { data, error } = await supabase
          .from('patterns')
          .select('*')
          .order('created_at', { ascending: false });
        if (error) return res.status(400).json({ error: error.message });
        return res.json({
          data: (data ?? []).map((row) => ({
            ...mapPatternRow(row as Record<string, unknown>),
            status: (row.status as 'pending' | 'approved' | 'rejected') ?? 'approved',
          })),
        });
      }

      case 'adminSavePattern': {
        const input = payload as {
          id?: string;
          slug: string;
          title: string;
          category: string;
          shortDescription: string;
          description: string;
          formats: string[];
          isFree: boolean;
          price: number;
          hasPrintOption: boolean;
          printPrice?: number;
          brownSheetPrice?: number;
          whiteSheetPrice?: number;
          includedItems: string[];
          sizesCovered: string;
          seamAllowanceNote: string;
          licenseTerms: string;
          illustration: string;
          imageUrl: string | null;
          galleryUrls?: string[];
          featured: boolean;
          status: 'pending' | 'approved' | 'rejected';
        };

        const cleanedGallery = Array.isArray(input.galleryUrls)
          ? Array.from(new Set(input.galleryUrls.map((u) => String(u ?? '').trim()).filter(Boolean)))
          : [];
        const finalGallery =
          cleanedGallery.length > 0
            ? cleanedGallery
            : input.imageUrl
              ? [input.imageUrl]
              : [];
        const primaryImage = finalGallery[0] ?? input.imageUrl ?? null;

        const rowPayload = {
          slug: input.slug,
          title: input.title,
          category_slug: input.category,
          short_description: input.shortDescription,
          description: input.description,
          formats: Array.isArray(input.formats) ? input.formats : [],
          is_free: input.isFree,
          price_inr: input.isFree ? 0 : input.price,
          has_print_option: input.hasPrintOption,
          print_price_inr: input.hasPrintOption
            ? (input.brownSheetPrice ?? input.printPrice ?? null)
            : null,
          included_items: input.includedItems,
          sizes_covered: input.sizesCovered,
          seam_allowance_note: input.hasPrintOption
            ? `sheet_prices:${JSON.stringify({
                brown: input.brownSheetPrice ?? input.printPrice ?? 240,
                white: input.whiteSheetPrice ?? input.brownSheetPrice ?? input.printPrice ?? 240,
              })}`
            : input.seamAllowanceNote,
          license_terms: input.licenseTerms,
          illustration: input.illustration,
          image_url: primaryImage,
          gallery_urls: finalGallery,
          featured: input.featured,
          status: input.status,
        };

        const query = input.id
          ? supabase.from('patterns').update(rowPayload).eq('id', input.id)
          : supabase.from('patterns').insert(rowPayload);

        const { data, error } = await query.select().single();
        if (error || !data) {
          return res.status(400).json({ error: error?.message ?? 'Could not save pattern' });
        }
        return res.json({
          data: {
            ...mapPatternRow(data as Record<string, unknown>),
            status: (data.status as 'pending' | 'approved' | 'rejected') ?? 'approved',
          },
        });
      }

      case 'adminDeletePattern': {
        const id = String(payload.id ?? '');
        const { error } = await supabase.from('patterns').delete().eq('id', id);
        if (error) return res.status(400).json({ error: error.message });
        return res.json({ data: true });
      }

      case 'adminSetPatternFeatured': {
        const id = String(payload.id ?? '');
        const featured = Boolean(payload.featured);
        const { error } = await supabase.from('patterns').update({ featured }).eq('id', id);
        if (error) return res.status(400).json({ error: error.message });
        return res.json({ data: true });
      }

      case 'adminGetProducts': {
        const { data, error } = await supabase
          .from('products')
          .select('*, product_variants(*)')
          .order('created_at', { ascending: false });
        if (error) return res.status(400).json({ error: error.message });
        return res.json({
          data: (data ?? []).map((row) => ({
            ...mapProductRow(row as Record<string, unknown>),
            isActive: Boolean(row.is_active),
          })),
        });
      }

      case 'adminSaveProduct': {
        const input = payload as {
          id?: string;
          slug: string;
          name: string;
          category: string;
          categoryLabel: string;
          shortDescription: string;
          description: string;
          fabricDetails: string;
          fitDetails: string;
          careInstructions: string;
          price: number;
          illustration: string;
          imageUrl: string | null;
          galleryUrls?: string[];
          sizeChart: Record<string, unknown>;
          printFile?: Record<string, unknown> | null;
          featured: boolean;
          isActive: boolean;
          variants: Array<{
            id?: string;
            size: string;
            color: string;
            colorHex: string;
            stock: number;
            sku?: string;
            imageUrl?: string | null;
            galleryUrls?: string[];
          }>;
        };

        const cleanedProdGallery = Array.isArray(input.galleryUrls)
          ? Array.from(new Set(input.galleryUrls.map((u) => String(u ?? '').trim()).filter(Boolean)))
          : [];
        const finalProdGallery =
          cleanedProdGallery.length > 0
            ? cleanedProdGallery
            : input.imageUrl
              ? [input.imageUrl]
              : [];
        const primaryProdImage = finalProdGallery[0] ?? input.imageUrl ?? null;

        const rowPayload = {
          slug: input.slug,
          name: input.name,
          category: input.category,
          category_label: input.categoryLabel,
          short_description: input.shortDescription,
          description: input.description,
          fabric_details: input.fabricDetails,
          fit_details: input.fitDetails,
          care_instructions: input.careInstructions,
          price_inr: input.price,
          illustration: input.illustration,
          image_url: primaryProdImage,
          gallery_urls: finalProdGallery,
          size_chart: {
            ...input.sizeChart,
            printFile: input.printFile ?? null,
          },
          featured: input.featured,
          is_active: input.isActive,
        };

        const query = input.id
          ? supabase.from('products').update(rowPayload).eq('id', input.id)
          : supabase.from('products').insert(rowPayload);

        const { data: savedProd, error: prodErr } = await query.select().single();
        if (prodErr || !savedProd) {
          return res.status(400).json({ error: prodErr?.message ?? 'Could not save product' });
        }

        const { error: delVarErr } = await supabase
          .from('product_variants')
          .delete()
          .eq('product_id', savedProd.id);
        if (delVarErr) return res.status(400).json({ error: delVarErr.message });

        if (input.variants.length > 0) {
          const { error: insVarErr } = await supabase.from('product_variants').insert(
            input.variants.map((v) => {
              const cleaned = Array.isArray(v.galleryUrls)
                ? Array.from(
                    new Set(v.galleryUrls.map((u) => String(u ?? '').trim()).filter(Boolean))
                  )
                : [];
              const finalGallery =
                cleaned.length > 0 ? cleaned : v.imageUrl ? [v.imageUrl] : [];
              return {
                product_id: savedProd.id,
                size: v.size.trim(),
                color: v.color.trim(),
                color_token: v.colorHex,
                stock: Math.max(0, v.stock),
                sku: v.sku?.trim() || null,
                image_url: finalGallery[0] ?? v.imageUrl ?? null,
                gallery_urls: finalGallery,
              };
            })
          );
          if (insVarErr) return res.status(400).json({ error: insVarErr.message });
        }

        const { data: full, error: fullErr } = await supabase
          .from('products')
          .select('*, product_variants(*)')
          .eq('id', savedProd.id)
          .single();
        if (fullErr || !full) {
          return res.status(400).json({ error: fullErr?.message ?? 'Could not reload product' });
        }
        return res.json({
          data: {
            ...mapProductRow(full as Record<string, unknown>),
            isActive: Boolean(full.is_active),
          },
        });
      }

      case 'adminDeleteProduct': {
        const id = String(payload.id ?? '');
        const { error } = await supabase.from('products').delete().eq('id', id);
        if (error) return res.status(400).json({ error: error.message });
        return res.json({ data: true });
      }

      case 'adminGetPosts': {
        const { data, error } = await supabase
          .from('posts')
          .select('*')
          .order('published_at', { ascending: false });
        if (error) return res.status(400).json({ error: error.message });

        const counts = new Map<string, number>();
        const { data: commentRows, error: commentErr } = await supabase
          .from('post_comments')
          .select('post_id');
        if (!commentErr && commentRows) {
          for (const c of commentRows) {
            const pid = String(c.post_id);
            counts.set(pid, (counts.get(pid) ?? 0) + 1);
          }
        }

        return res.json({
          data: (data ?? []).map((row) => {
            const mapped = mapPostRow(row as Record<string, unknown>);
            return {
              ...mapped,
              published: Boolean(row.published),
              commentCount: counts.get(mapped.id) ?? 0,
            };
          }),
        });
      }

      case 'adminGetPostComments': {
        const postId = payload.postId ? String(payload.postId).trim() : null;

        let commentQuery = supabase
          .from('post_comments')
          .select('id, post_id, parent_id, user_id, author_name, body, created_at')
          .order('created_at', { ascending: false });

        if (postId) {
          commentQuery = commentQuery.eq('post_id', postId);
        }

        const { data: rows, error } = await commentQuery;
        if (error) {
          return res.status(400).json({ error: error.message });
        }

        const allRows = rows ?? [];
        if (allRows.length === 0) {
          return res.json({ data: [] });
        }

        const postIds = Array.from(new Set(allRows.map((r) => String(r.post_id))));
        const commentIds = allRows.map((r) => String(r.id));

        const [postsRes, likesRes] = await Promise.all([
          supabase.from('posts').select('id, title, slug').in('id', postIds),
          supabase.from('post_comment_likes').select('comment_id').in('comment_id', commentIds),
        ]);

        const postMeta = new Map<string, { title: string; slug: string }>();
        for (const p of postsRes.data ?? []) {
          postMeta.set(String(p.id), {
            title: String(p.title ?? 'Untitled article'),
            slug: String(p.slug ?? ''),
          });
        }

        const likeCounts = new Map<string, number>();
        for (const l of likesRes.data ?? []) {
          const cid = String(l.comment_id);
          likeCounts.set(cid, (likeCounts.get(cid) ?? 0) + 1);
        }

        const byId = new Map<string, Record<string, unknown>>();
        for (const r of allRows) {
          byId.set(String(r.id), r as Record<string, unknown>);
        }

        return res.json({
          data: allRows.map((r) => {
            const id = String(r.id);
            const pid = String(r.post_id);
            const meta = postMeta.get(pid);
            const parentRow = r.parent_id ? byId.get(String(r.parent_id)) : undefined;
            return {
              id,
              postId: pid,
              postTitle: meta?.title ?? 'Untitled article',
              postSlug: meta?.slug ?? '',
              parentId: r.parent_id ? String(r.parent_id) : null,
              parentAuthor: parentRow ? String(parentRow.author_name ?? 'Reader') : null,
              author: String(r.author_name ?? 'Reader'),
              body: String(r.body ?? ''),
              likes: likeCounts.get(id) ?? 0,
              createdAt: String(r.created_at ?? ''),
            };
          }),
        });
      }

      case 'adminDeleteComment': {
        const commentId = String(payload.commentId ?? '').trim();
        if (!commentId) {
          return res.status(400).json({ error: 'Missing commentId.' });
        }
        const { error } = await supabase.from('post_comments').delete().eq('id', commentId);
        if (error) return res.status(400).json({ error: error.message });
        log.admin(`Journal comment deleted by admin id=${commentId}`);
        return res.json({ data: true });
      }

      case 'adminSavePost': {
        const input = payload as {
          id?: string;
          slug: string;
          title: string;
          excerpt: string;
          category: string;
          author: string;
          readTimeMinutes: number;
          illustration: string;
          imageUrl: string | null;
          featured: boolean;
          published: boolean;
          publishedAt: string;
          body: unknown;
        };

        const rowPayload = {
          slug: input.slug,
          title: input.title,
          excerpt: input.excerpt,
          category: input.category,
          author: input.author,
          read_time_minutes: input.readTimeMinutes,
          illustration: input.illustration,
          image_url: input.imageUrl,
          body: input.body,
          featured: input.featured,
          published: input.published,
          published_at: new Date(input.publishedAt || Date.now()).toISOString(),
        };

        const query = input.id
          ? supabase.from('posts').update(rowPayload).eq('id', input.id)
          : supabase.from('posts').insert(rowPayload);

        const { data, error } = await query.select().single();
        if (error || !data) {
          return res.status(400).json({ error: error?.message ?? 'Could not save article' });
        }
        return res.json({
          data: {
            ...mapPostRow(data as Record<string, unknown>),
            published: Boolean(data.published),
          },
        });
      }

      case 'adminDeletePost': {
        const id = String(payload.id ?? '');
        const { error } = await supabase.from('posts').delete().eq('id', id);
        if (error) return res.status(400).json({ error: error.message });
        return res.json({ data: true });
      }

      case 'adminGetOrders': {
        const { data, error } = await supabase
          .from('orders')
          .select('*, order_items(*), shipments(*)')
          .order('created_at', { ascending: false });
        if (error) return res.status(400).json({ error: error.message });
        return res.json({
          data: (data ?? []).map((row) => mapOrderRow(row as Record<string, unknown>)),
        });
      }

      case 'adminUpdateOrderStatus': {
        const orderId = String(payload.orderId ?? '');
        const status = String(payload.status ?? '');
        const shipment = payload.shipment as
          | { carrier: string; trackingNumber: string; trackingUrl?: string }
          | undefined;

        const { error } = await supabase.from('orders').update({ status }).eq('id', orderId);
        if (error) return res.status(400).json({ error: error.message });

        if (shipment && shipment.trackingNumber.trim()) {
          const { error: shipErr } = await supabase.from('shipments').upsert(
            {
              order_id: orderId,
              carrier: shipment.carrier.trim() || 'Shadowfax',
              tracking_number: shipment.trackingNumber.trim(),
              tracking_url: shipment.trackingUrl?.trim() || null,
              shipped_at: status === 'Shipped' ? new Date().toISOString() : null,
              delivered_at: status === 'Delivered' ? new Date().toISOString() : null,
            },
            { onConflict: 'order_id' }
          );
          if (shipErr) return res.status(400).json({ error: shipErr.message });
        }
        return res.json({ data: true });
      }

      case 'adminGetJobOrders': {
        const { data, error } = await supabase
          .from('job_orders')
          .select('*, job_attachments(*)')
          .order('created_at', { ascending: false });
        if (error) return res.status(400).json({ error: error.message });
        return res.json({
          data: (data ?? []).map((row) => {
            const r = row as Record<string, unknown>;
            const rawAttachments = Array.isArray(r.job_attachments)
              ? (r.job_attachments as Record<string, unknown>[])
              : [];
            return {
              ...mapJobOrderRow(r),
              attachmentPaths: rawAttachments.map((a) => ({
                name: String(a.file_name ?? ''),
                storagePath: String(a.storage_path ?? ''),
                sizeBytes: Number(a.size_bytes ?? 0),
              })),
            };
          }),
        });
      }

      case 'adminUpdateJobOrder': {
        const jobId = String(payload.jobId ?? '');
        const patch = (payload.patch ?? {}) as {
          status: string;
          notes?: string;
        };
        const { error } = await supabase
          .from('job_orders')
          .update({
            status: patch.status,
            notes: patch.notes ?? null,
          })
          .eq('id', jobId);
        if (error) return res.status(400).json({ error: error.message });

        // Keep notifications in sync: reviewing/updating a job marks its unread alert as read.
        await supabase
          .from('admin_notifications')
          .update({ is_read: true, read_at: new Date().toISOString() })
          .eq('job_order_id', jobId)
          .eq('is_read', false);

        return res.json({ data: true });
      }

      case 'getAdminNotifications': {
        const { data, error } = await supabase
          .from('admin_notifications')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(50);
        if (error) {
          return res.json({ data: { notifications: [], unreadCount: 0 } });
        }
        const notifications = (data ?? []).map((row) => {
          const r = row as Record<string, unknown>;
          return {
            id: String(r.id),
            type: String(r.type ?? 'job_order'),
            title: String(r.title ?? ''),
            message: String(r.message ?? ''),
            jobOrderId: r.job_order_id ? String(r.job_order_id) : null,
            orderId: r.order_id ? String(r.order_id) : null,
            customerName: r.customer_name ? String(r.customer_name) : null,
            customerPhone: r.customer_phone ? String(r.customer_phone) : null,
            customerEmail: r.customer_email ? String(r.customer_email) : null,
            service: r.service ? String(r.service) : null,
            attachments: Array.isArray(r.attachments)
              ? (r.attachments as Array<{ fileName?: string; url?: string }>).map((a) => ({
                  fileName: String(a.fileName ?? 'attachment'),
                  url: String(a.url ?? ''),
                }))
              : [],
            isRead: Boolean(r.is_read),
            createdAt: String(r.created_at ?? ''),
          };
        });
        const unreadCount = notifications.filter((n) => !n.isRead).length;
        return res.json({ data: { notifications, unreadCount } });
      }

      case 'markNotificationRead': {
        const id = String(payload.id ?? '');
        const { error } = await supabase
          .from('admin_notifications')
          .update({ is_read: true, read_at: new Date().toISOString() })
          .eq('id', id);
        if (error) return res.status(400).json({ error: error.message });
        return res.json({ data: true });
      }

      case 'markAllNotificationsRead': {
        const { error } = await supabase
          .from('admin_notifications')
          .update({ is_read: true, read_at: new Date().toISOString() })
          .eq('is_read', false);
        if (error) return res.status(400).json({ error: error.message });
        return res.json({ data: true });
      }

      default:
        return res.status(400).json({ error: `Unknown admin action: ${action}` });
    }
  })
);
