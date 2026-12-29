import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { env } from '../config/env';
import { formatBytesCompact, log } from './logger';

let r2Client: S3Client | null = null;

export function getR2Endpoint(): string {
  if (env.R2_ENDPOINT) return env.R2_ENDPOINT.replace(/\/+$/, '');
  if (env.R2_ACCOUNT_ID) return `https://${env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`;
  return '';
}

export function isR2Configured(): boolean {
  return Boolean(
    getR2Endpoint() &&
      env.R2_ACCESS_KEY_ID &&
      env.R2_SECRET_ACCESS_KEY &&
      env.R2_BUCKET_NAME
  );
}

export function getR2Client(): S3Client {
  const endpoint = getR2Endpoint();
  if (!endpoint || !env.R2_ACCESS_KEY_ID || !env.R2_SECRET_ACCESS_KEY || !env.R2_BUCKET_NAME) {
    throw new Error(
      'Cloudflare R2 is not configured: set R2_ACCOUNT_ID (or R2_ENDPOINT), R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, and R2_BUCKET_NAME in backend/.env'
    );
  }
  if (!r2Client) {
    r2Client = new S3Client({
      region: 'auto',
      endpoint,
      credentials: {
        accessKeyId: env.R2_ACCESS_KEY_ID,
        secretAccessKey: env.R2_SECRET_ACCESS_KEY,
      },
      requestChecksumCalculation: 'WHEN_REQUIRED',
      responseChecksumValidation: 'WHEN_REQUIRED',
    });
  }
  return r2Client;
}

export function sanitizeStorageFileName(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, '-').toLowerCase();
}

export function buildR2PatternKey(patternId: string, format: string, fileName: string): string {
  const safeName = sanitizeStorageFileName(fileName || `pattern.${format.toLowerCase()}`);
  return `pattern-files/${patternId}/${format.toLowerCase()}/${Date.now()}-${safeName}`;
}

export function buildR2JobAttachmentKey(userId: string, jobId: string, fileName: string): string {
  const safeName = sanitizeStorageFileName(fileName || 'attachment');
  return `job-attachments/${userId}/${jobId}/${Date.now()}-${safeName}`;
}

export function buildR2ProductPrintKey(slug: string, fileName: string): string {
  const safeName = sanitizeStorageFileName(fileName || 'print-artwork');
  return `product-prints/${slug || 'item'}-${Date.now()}-${safeName}`;
}

export async function uploadToR2(params: {
  key: string;
  body: Buffer | Uint8Array;
  contentType?: string;
  metadata?: Record<string, string>;
}): Promise<{ bucket: string; key: string }> {
  const client = getR2Client();
  const bucket = env.R2_BUCKET_NAME;
  const start = Date.now();
  log.r2(
    `Uploading ${params.key} (${formatBytesCompact(params.body.length)}, ${params.contentType || 'application/octet-stream'}) to bucket "${bucket}"...`
  );

  await client.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: params.key,
      Body: params.body,
      ContentType: params.contentType || 'application/octet-stream',
      Metadata: params.metadata,
    })
  );

  log.r2(`Uploaded -> ${params.key} (${Date.now() - start} ms)`);
  return { bucket, key: params.key };
}

export async function getR2SignedUploadUrl(params: {
  key: string;
  contentType?: string;
  expiresInSeconds?: number;
}): Promise<{ uploadUrl: string; contentType: string; expiresInSeconds: number }> {
  const client = getR2Client();
  const contentType = params.contentType || 'application/octet-stream';
  const expiresInSeconds = params.expiresInSeconds ?? 300;
  const command = new PutObjectCommand({
    Bucket: env.R2_BUCKET_NAME,
    Key: params.key,
    ContentType: contentType,
  });
  const uploadUrl = await getSignedUrl(client, command, {
    expiresIn: expiresInSeconds,
  });
  log.r2(`Presigned PUT URL issued for ${params.key} (expires in ${expiresInSeconds}s)`);
  return { uploadUrl, contentType, expiresInSeconds };
}

export async function headR2Object(key: string): Promise<{ sizeBytes: number; contentType?: string } | null> {
  try {
    const client = getR2Client();
    const res = await client.send(
      new HeadObjectCommand({
        Bucket: env.R2_BUCKET_NAME,
        Key: key,
      })
    );
    return {
      sizeBytes: Number(res.ContentLength ?? 0),
      contentType: res.ContentType,
    };
  } catch {
    return null;
  }
}

export async function getR2SignedDownloadUrl(params: {
  key: string;
  expiresInSeconds?: number;
  downloadFileName?: string;
}): Promise<string> {
  const client = getR2Client();
  const safeDispositionName = params.downloadFileName
    ? params.downloadFileName.replace(/["\r\n]/g, '')
    : undefined;

  const command = new GetObjectCommand({
    Bucket: env.R2_BUCKET_NAME,
    Key: params.key,
    ...(safeDispositionName
      ? { ResponseContentDisposition: `attachment; filename="${safeDispositionName}"` }
      : {}),
  });

  return getSignedUrl(client, command, {
    expiresIn: params.expiresInSeconds ?? 120,
  });
}

export async function getR2ObjectStream(key: string) {
  log.r2(`Streaming private object -> ${key}`);
  const client = getR2Client();
  return client.send(
    new GetObjectCommand({
      Bucket: env.R2_BUCKET_NAME,
      Key: key,
    })
  );
}

export async function deleteFromR2(key: string): Promise<void> {
  if (!key || !isR2Configured()) return;
  log.r2(`Deleting object -> ${key}`);
  const client = getR2Client();
  await client.send(
    new DeleteObjectCommand({
      Bucket: env.R2_BUCKET_NAME,
      Key: key,
    })
  );
  log.r2(`Deleted -> ${key}`);
}
