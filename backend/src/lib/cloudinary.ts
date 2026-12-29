import { v2 as cloudinary, UploadApiResponse } from 'cloudinary';
import { env } from '../config/env';
import { formatBytesCompact, log } from './logger';

let configured = false;

export function isCloudinaryConfigured(): boolean {
  return Boolean(
    env.CLOUDINARY_CLOUD_NAME && env.CLOUDINARY_API_KEY && env.CLOUDINARY_API_SECRET
  );
}

function ensureCloudinaryConfigured() {
  if (!isCloudinaryConfigured()) {
    throw new Error(
      'Cloudinary is not configured: set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET in backend/.env'
    );
  }
  if (!configured) {
    cloudinary.config({
      cloud_name: env.CLOUDINARY_CLOUD_NAME,
      api_key: env.CLOUDINARY_API_KEY,
      api_secret: env.CLOUDINARY_API_SECRET,
      secure: true,
    });
    configured = true;
  }
}

export interface CloudinaryUploadResult {
  url: string;
  publicId: string;
  width?: number;
  height?: number;
  format?: string;
  bytes?: number;
}

export async function uploadImageToCloudinary(params: {
  buffer: Buffer;
  folder: 'patterns' | 'products' | 'posts' | 'general';
  slug?: string;
}): Promise<CloudinaryUploadResult> {
  ensureCloudinaryConfigured();

  const rootFolder = (env.CLOUDINARY_FOLDER || 'garments-one').replace(/^\/+|\/+$/g, '');
  const targetFolder = `${rootFolder}/${params.folder}`;
  const slugHint = (params.slug || 'asset')
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, '-')
    .replace(/^-+|-+$/g, '');
  const publicId = `${slugHint || 'asset'}-${Date.now()}`;
  const start = Date.now();
  log.cloudinary(`Uploading ${targetFolder}/${publicId} (${formatBytesCompact(params.buffer.length)})...`);

  const result = await new Promise<UploadApiResponse>((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: targetFolder,
        public_id: publicId,
        resource_type: 'image',
        overwrite: false,
      },
      (error, res) => {
        if (error || !res) {
          log.error('CLOUDINARY', `Upload failed for ${targetFolder}/${publicId}`, error);
          return reject(error ?? new Error('Cloudinary upload returned no result'));
        }
        resolve(res);
      }
    );
    stream.end(params.buffer);
  });

  log.cloudinary(
    `Uploaded -> ${result.secure_url} (${formatBytesCompact(result.bytes)}, ${Date.now() - start} ms)`
  );

  return {
    url: result.secure_url,
    publicId: result.public_id,
    width: result.width,
    height: result.height,
    format: result.format,
    bytes: result.bytes,
  };
}

export function signCloudinaryDirectUpload(params: {
  folder: 'patterns' | 'products' | 'posts' | 'general';
  slug?: string;
}): {
  cloudName: string;
  apiKey: string;
  timestamp: number;
  signature: string;
  folder: string;
  publicId: string;
  uploadUrl: string;
} {
  ensureCloudinaryConfigured();

  const rootFolder = (env.CLOUDINARY_FOLDER || 'garments-one').replace(/^\/+|\/+$/g, '');
  const targetFolder = `${rootFolder}/${params.folder}`;
  const slugHint = (params.slug || 'asset')
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, '-')
    .replace(/^-+|-+$/g, '');
  const publicId = `${slugHint || 'asset'}-${Date.now()}`;
  const timestamp = Math.floor(Date.now() / 1000);

  const signature = cloudinary.utils.api_sign_request(
    {
      folder: targetFolder,
      public_id: publicId,
      timestamp,
    },
    env.CLOUDINARY_API_SECRET
  );

  log.cloudinary(`Signed direct upload -> ${targetFolder}/${publicId}`);

  return {
    cloudName: env.CLOUDINARY_CLOUD_NAME,
    apiKey: env.CLOUDINARY_API_KEY,
    timestamp,
    signature,
    folder: targetFolder,
    publicId,
    uploadUrl: `https://api.cloudinary.com/v1_1/${env.CLOUDINARY_CLOUD_NAME}/image/upload`,
  };
}

export async function deleteFromCloudinary(publicId: string): Promise<void> {
  if (!publicId || !isCloudinaryConfigured()) return;
  ensureCloudinaryConfigured();
  await cloudinary.uploader.destroy(publicId, { resource_type: 'image' });
}

/**
 * Uploads a customer job attachment (PDF, image, XLSX, DOCX, etc.) to Cloudinary
 * using `resource_type: 'auto'` and returns its secure URL.
 */
export async function uploadJobAttachmentToCloudinary(params: {
  buffer: Buffer;
  userId: string;
  jobId: string;
  fileName: string;
}): Promise<CloudinaryUploadResult> {
  ensureCloudinaryConfigured();

  const rootFolder = (env.CLOUDINARY_FOLDER || 'garments-one').replace(/^\/+|\/+$/g, '');
  const targetFolder = `${rootFolder}/job-attachments/${params.userId}/${params.jobId}`;
  const baseName = params.fileName
    .replace(/\.[^.]+$/, '')
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, '-')
    .replace(/^-+|-+$/g, '');
  const publicId = `${baseName || 'attachment'}-${Date.now()}`;
  const start = Date.now();
  log.cloudinary(
    `Uploading job attachment ${params.fileName} (${formatBytesCompact(params.buffer.length)}) -> ${targetFolder}...`
  );

  const result = await new Promise<UploadApiResponse>((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: targetFolder,
        public_id: publicId,
        resource_type: 'auto',
        overwrite: false,
      },
      (error, res) => {
        if (error || !res) {
          log.error('CLOUDINARY', `Job attachment upload failed: ${params.fileName}`, error);
          return reject(error ?? new Error('Cloudinary upload returned no result'));
        }
        resolve(res);
      }
    );
    stream.end(params.buffer);
  });

  log.cloudinary(
    `Job attachment uploaded -> ${result.secure_url} (${Date.now() - start} ms)`
  );

  return {
    url: result.secure_url,
    publicId: result.public_id,
    width: result.width,
    height: result.height,
    format: result.format,
    bytes: result.bytes,
  };
}
