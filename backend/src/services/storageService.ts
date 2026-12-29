import crypto from 'node:crypto';
import {
  isCloudinaryConfigured,
  signCloudinaryDirectUpload,
  uploadImageToCloudinary,
  uploadJobAttachmentToCloudinary,
} from '../lib/cloudinary';
import {
  buildR2PatternKey,
  buildR2ProductPrintKey,
  deleteFromR2,
  getR2ObjectStream,
  getR2SignedDownloadUrl,
  getR2SignedUploadUrl,
  headR2Object,
  isR2Configured,
  uploadToR2,
} from '../lib/r2';
import { getSupabaseAdmin } from '../lib/supabase';

export type PublicUploadFolder = 'patterns' | 'products' | 'posts' | 'product-prints';
export type PatternFormat = string;

export const ONE_TIME_DOWNLOAD_TTL_SECONDS = 60;

export class StorageHttpError extends Error {
  constructor(
    public readonly status: number,
    message: string
  ) {
    super(message);
  }
}

export function deriveFileFormat(fileName: string, providedFormat?: string): string {
  const cleanedProvided = (providedFormat ?? '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
  if (cleanedProvided && cleanedProvided !== 'AUTO') {
    return cleanedProvided.slice(0, 16);
  }
  const match = fileName.trim().match(/\.([a-zA-Z0-9]{1,12})$/);
  if (match && match[1]) {
    return match[1].toUpperCase();
  }
  return 'FILE';
}

export function mapPatternFileRow(row: Record<string, unknown>) {
  return {
    id: String(row.id),
    patternId: String(row.pattern_id),
    format: String(row.format ?? 'FILE'),
    fileName: String(row.file_name),
    storageBucket: String(row.storage_bucket ?? 'r2'),
    storagePath: String(row.storage_path),
    sizeBytes: Number(row.size_bytes ?? 0),
    createdAt: String(row.created_at ?? new Date().toISOString()),
  };
}

async function syncPatternFormatsFromFiles(patternId: string): Promise<void> {
  try {
    const supabase = getSupabaseAdmin();
    const { data } = await supabase
      .from('pattern_files')
      .select('format')
      .eq('pattern_id', patternId);
    const uniqueFormats = Array.from(
      new Set((data ?? []).map((r) => String(r.format ?? '').toUpperCase()).filter(Boolean))
    );
    await supabase.from('patterns').update({ formats: uniqueFormats }).eq('id', patternId);
  } catch {
    // Best-effort sync; does not fail upload/delete
  }
}

/**
 * Uploads public media (patterns, products, posts) to Cloudinary.
 * Uploads private printable artwork (`product-prints`) to Cloudflare R2 and returns an `r2://` URI.
 */
export async function uploadPublicAsset(params: {
  buffer: Buffer;
  folder: PublicUploadFolder;
  slug: string;
  fileName: string;
  mimeType?: string;
}): Promise<{ url: string; provider: 'cloudinary' | 'r2'; publicId?: string; key?: string }> {
  if (params.folder === 'product-prints') {
    if (!isR2Configured()) {
      throw new StorageHttpError(
        503,
        'Cloudflare R2 is not configured for product print files.'
      );
    }
    const key = buildR2ProductPrintKey(params.slug, params.fileName);
    await uploadToR2({
      key,
      body: params.buffer,
      contentType: params.mimeType || 'application/octet-stream',
      metadata: { folder: 'product-prints', slug: params.slug },
    });
    return {
      url: `r2://${key}`,
      provider: 'r2',
      key,
    };
  }

  const uploaded = await uploadImageToCloudinary({
    buffer: params.buffer,
    folder: params.folder,
    slug: params.slug,
  });

  return {
    url: uploaded.url,
    provider: 'cloudinary',
    publicId: uploaded.publicId,
  };
}

/**
 * Uploads ANY private pattern file (ZIP, CDR, PDF, AI, DXF, XLSX, etc.) to Cloudflare R2
 * and stores its link/metadata in Supabase `pattern_files`.
 */
export async function uploadPrivatePatternFile(params: {
  patternId: string;
  format?: string;
  buffer: Buffer;
  fileName: string;
  mimeType?: string;
  sizeBytes: number;
}) {
  if (!params.patternId) {
    throw new StorageHttpError(400, 'Missing patternId.');
  }
  if (!isR2Configured()) {
    throw new StorageHttpError(
      503,
      'Cloudflare R2 is not configured. Set R2 credentials in backend/.env.'
    );
  }

  const resolvedFormat = deriveFileFormat(params.fileName, params.format);
  const key = buildR2PatternKey(params.patternId, resolvedFormat, params.fileName);

  await uploadToR2({
    key,
    body: params.buffer,
    contentType: params.mimeType || 'application/octet-stream',
    metadata: {
      patternId: params.patternId,
      format: resolvedFormat,
    },
  });

  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from('pattern_files')
    .insert({
      pattern_id: params.patternId,
      format: resolvedFormat,
      file_name: params.fileName,
      storage_bucket: 'r2',
      storage_path: key,
      size_bytes: Math.max(1, params.sizeBytes),
    })
    .select()
    .single();

  if (error || !data) {
    await deleteFromR2(key).catch(() => undefined);
    throw new StorageHttpError(400, error?.message ?? 'Could not save pattern file metadata');
  }

  await syncPatternFormatsFromFiles(params.patternId);
  return mapPatternFileRow(data as Record<string, unknown>);
}

export const MAX_DIRECT_UPLOAD_BYTES = 250 * 1024 * 1024; // 250 MB

/**
 * Generates signed params so the admin browser uploads public images DIRECTLY to Cloudinary,
 * bypassing Vercel's 4.5 MB serverless body limit without ever exposing CLOUDINARY_API_SECRET.
 */
export function signPublicCloudinaryUpload(params: {
  folder: 'patterns' | 'products' | 'posts' | 'general';
  slug: string;
}) {
  if (!isCloudinaryConfigured()) {
    throw new StorageHttpError(
      503,
      'Cloudinary is not configured. Set CLOUDINARY credentials in backend env.'
    );
  }
  return signCloudinaryDirectUpload(params);
}

/**
 * Issues a 5-minute presigned R2 PUT URL so the admin browser uploads large private files
 * (ZIP, CDR, PDF, AI, DXF, product prints up to 250 MB) DIRECTLY to Cloudflare R2.
 */
export async function presignR2DirectUpload(params: {
  target: 'pattern-file' | 'product-print';
  patternId?: string;
  slug?: string;
  fileName: string;
  mimeType?: string;
  sizeBytes?: number;
  format?: string;
}) {
  if (!isR2Configured()) {
    throw new StorageHttpError(
      503,
      'Cloudflare R2 is not configured. Set R2 credentials in backend env.'
    );
  }
  if (!params.fileName?.trim()) {
    throw new StorageHttpError(400, 'Missing fileName.');
  }
  if (typeof params.sizeBytes === 'number' && params.sizeBytes > MAX_DIRECT_UPLOAD_BYTES) {
    throw new StorageHttpError(413, 'File exceeds the 250 MB maximum upload limit.');
  }

  const contentType = params.mimeType?.trim() || 'application/octet-stream';

  if (params.target === 'product-print') {
    const key = buildR2ProductPrintKey(params.slug || 'item', params.fileName);
    const signed = await getR2SignedUploadUrl({
      key,
      contentType,
      expiresInSeconds: 300,
    });
    return {
      uploadUrl: signed.uploadUrl,
      storagePath: key,
      r2Uri: `r2://${key}`,
      fileName: params.fileName,
      format: deriveFileFormat(params.fileName, params.format),
      contentType: signed.contentType,
      expiresInSeconds: signed.expiresInSeconds,
    };
  }

  if (!params.patternId?.trim()) {
    throw new StorageHttpError(400, 'Missing patternId.');
  }
  const resolvedFormat = deriveFileFormat(params.fileName, params.format);
  const key = buildR2PatternKey(params.patternId, resolvedFormat, params.fileName);
  const signed = await getR2SignedUploadUrl({
    key,
    contentType,
    expiresInSeconds: 300,
  });

  return {
    uploadUrl: signed.uploadUrl,
    storagePath: key,
    fileName: params.fileName,
    format: resolvedFormat,
    contentType: signed.contentType,
    expiresInSeconds: signed.expiresInSeconds,
  };
}

/**
 * Verifies a directly uploaded pattern file exists in Cloudflare R2 and records it in Supabase `pattern_files`.
 */
export async function confirmPrivatePatternFile(params: {
  patternId: string;
  storagePath: string;
  fileName: string;
  format?: string;
  sizeBytes?: number;
}) {
  if (!params.patternId?.trim() || !params.storagePath?.trim() || !params.fileName?.trim()) {
    throw new StorageHttpError(400, 'Missing patternId, storagePath, or fileName.');
  }
  if (!params.storagePath.startsWith(`pattern-files/${params.patternId}/`)) {
    throw new StorageHttpError(400, 'Invalid storagePath for this pattern.');
  }

  const head = await headR2Object(params.storagePath);
  if (!head) {
    throw new StorageHttpError(
      400,
      'Uploaded file was not found in Cloudflare R2. Please retry the upload.'
    );
  }

  const resolvedFormat = deriveFileFormat(params.fileName, params.format);
  const sizeBytes = Math.max(1, head.sizeBytes || params.sizeBytes || 1);

  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from('pattern_files')
    .insert({
      pattern_id: params.patternId,
      format: resolvedFormat,
      file_name: params.fileName,
      storage_bucket: 'r2',
      storage_path: params.storagePath,
      size_bytes: sizeBytes,
    })
    .select()
    .single();

  if (error || !data) {
    throw new StorageHttpError(400, error?.message ?? 'Could not save pattern file metadata.');
  }

  await syncPatternFormatsFromFiles(params.patternId);
  return mapPatternFileRow(data as Record<string, unknown>);
}

/** Deletes a pattern file from R2 (or legacy Supabase Storage) and removes its Supabase row. */
export async function deletePatternFile(params: {
  fileId: string;
  storagePath?: string;
}) {
  const supabase = getSupabaseAdmin();
  const { data: existing } = await supabase
    .from('pattern_files')
    .select('id, pattern_id, storage_bucket, storage_path')
    .eq('id', params.fileId)
    .maybeSingle();

  const bucket = String(existing?.storage_bucket ?? 'r2');
  const path = String(existing?.storage_path ?? params.storagePath ?? '');
  const patternId = existing?.pattern_id ? String(existing.pattern_id) : null;

  if (path) {
    if (bucket === 'r2' || (bucket !== 'pattern-files' && isR2Configured())) {
      await deleteFromR2(path).catch(() => undefined);
    } else {
      await supabase.storage.from(bucket).remove([path]).catch(() => undefined);
    }
  }

  const { error } = await supabase.from('pattern_files').delete().eq('id', params.fileId);
  if (error) {
    throw new StorageHttpError(400, error.message);
  }
  if (patternId) {
    await syncPatternFormatsFromFiles(patternId);
  }
}

/** Uploads a customer job attachment to Cloudinary and returns its secure URL. */
export async function uploadJobAttachment(params: {
  userId: string;
  jobId: string;
  buffer: Buffer;
  fileName: string;
}): Promise<string> {
  if (!isCloudinaryConfigured()) {
    throw new StorageHttpError(
      503,
      'Cloudinary is not configured for job attachment uploads.'
    );
  }
  const uploaded = await uploadJobAttachmentToCloudinary({
    buffer: params.buffer,
    userId: params.userId,
    jobId: params.jobId,
    fileName: params.fileName,
  });
  return uploaded.url;
}

/**
 * Generates a short-lived signed download URL (default 120s).
 * Returns direct HTTPS URLs (e.g. Cloudinary) as-is, uses Cloudflare R2 for private keys,
 * and falls back to Supabase Storage for legacy rows.
 */
export async function createSignedDownloadUrl(params: {
  storageBucket?: string;
  storagePath: string;
  downloadFileName?: string;
  expiresInSeconds?: number;
}): Promise<string> {
  const path = params.storagePath.trim();
  if (!path) {
    throw new StorageHttpError(400, 'Missing storage path.');
  }

  if (path.startsWith('https://') || path.startsWith('http://')) {
    return path;
  }

  const expiresIn = params.expiresInSeconds ?? 120;
  const bucket = params.storageBucket ?? 'r2';

  const isR2Object =
    bucket === 'r2' ||
    path.startsWith('pattern-files/') ||
    path.startsWith('job-attachments/') ||
    path.startsWith('product-prints/');

  if (isR2Object && isR2Configured()) {
    return getR2SignedDownloadUrl({
      key: path,
      expiresInSeconds: expiresIn,
      downloadFileName: params.downloadFileName,
    });
  }

  const legacyBucket =
    bucket === 'r2'
      ? path.startsWith('job-attachments/')
        ? 'job-attachments'
        : 'pattern-files'
      : bucket;

  const { data, error } = await getSupabaseAdmin()
    .storage.from(legacyBucket)
    .createSignedUrl(path, expiresIn);

  if (error || !data?.signedUrl) {
    throw new StorageHttpError(400, error?.message ?? 'Could not create signed download URL');
  }

  return data.signedUrl;
}

/**
 * Issues a single-use, 60-second anti-share download token stored in `public.download_tokens`.
 * The raw R2 URL/key is never sent to the browser.
 */
export async function createOneTimeDownloadToken(params: {
  userId: string;
  entitlementId?: string | null;
  patternFileId?: string | null;
  storageBucket: string;
  storagePath: string;
  fileName: string;
  ttlSeconds?: number;
}): Promise<{ token: string; expiresInSeconds: number }> {
  const ttlSeconds = params.ttlSeconds ?? ONE_TIME_DOWNLOAD_TTL_SECONDS;
  const token = crypto.randomBytes(32).toString('base64url');
  const expiresAt = new Date(Date.now() + ttlSeconds * 1000).toISOString();

  const supabase = getSupabaseAdmin();
  const { error } = await supabase.from('download_tokens').insert({
    token,
    user_id: params.userId,
    entitlement_id: params.entitlementId ?? null,
    pattern_file_id: params.patternFileId ?? null,
    storage_bucket: params.storageBucket || 'r2',
    storage_path: params.storagePath,
    file_name: params.fileName,
    expires_at: expiresAt,
    used_at: null,
  });

  if (error) {
    throw new StorageHttpError(
      503,
      `Could not create one-time download link. Ensure supabase/migrations/20261229_patterns_r2_tokens.sql has been executed (${error.message}).`
    );
  }

  return { token, expiresInSeconds: ttlSeconds };
}

/**
 * Atomically marks a one-time download token as used.
 * Returns null if missing, already used, or expired.
 */
export async function consumeOneTimeDownloadToken(token: string) {
  if (!token || token.length < 16) return null;
  const supabase = getSupabaseAdmin();
  const nowIso = new Date().toISOString();

  const { data, error } = await supabase
    .from('download_tokens')
    .update({ used_at: nowIso })
    .eq('token', token)
    .is('used_at', null)
    .gt('expires_at', nowIso)
    .select('token, user_id, entitlement_id, pattern_file_id, storage_bucket, storage_path, file_name')
    .maybeSingle();

  if (error || !data) return null;
  return data;
}

export { getR2ObjectStream };
