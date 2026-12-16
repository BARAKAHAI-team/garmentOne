import { randomUUID } from 'node:crypto';
import { extname } from 'node:path';
import { v2 as cloudinary } from 'cloudinary';
import sharp from 'sharp';
import { env } from '../config/env';
import { HttpError } from '../utils/http';
import { writeJournal } from './journal.service';

export interface ImageStore {
  upload(bytes: Buffer, publicId: string): Promise<string>;
  remove(publicId: string): Promise<void>;
}

function cloud() {
  const {
    CLOUDINARY_CLOUD_NAME: cloud_name,
    CLOUDINARY_API_KEY: api_key,
    CLOUDINARY_API_SECRET: api_secret,
  } = env;
  if (!cloud_name || !api_key || !api_secret)
    throw new HttpError(503, 'Configure Cloudinary on the API server to manage images.');
  cloudinary.config({ cloud_name, api_key, api_secret, secure: true });
  return cloudinary.uploader;
}

export const cloudStorage: ImageStore = {
  upload(bytes, publicId) {
    const uploader = cloud();
    return new Promise((resolve, reject) => {
      const stream = uploader.upload_stream(
        { resource_type: 'image', public_id: publicId, overwrite: false, format: 'webp', timeout: 45000 },
        (error, result) => {
          if (error || !result?.secure_url)
            return reject(new HttpError(502, 'Cloudinary upload failed. Please retry.'));
          resolve(result.secure_url);
        },
      );
      stream.on('error', () => reject(new HttpError(502, 'Image upload interrupted.')));
      stream.end(bytes);
    });
  },
  async remove(publicId) {
    const uploader = cloud();
    try {
      const { result } = await uploader.destroy(publicId, { resource_type: 'image', invalidate: true });
      if (result !== 'ok' && result !== 'not found') throw new Error('Removal failed');
    } catch {
      throw new HttpError(502, 'Cloudinary removal failed. Retry the deletion from Media.');
    }
  },
};

async function decode(file: Express.Multer.File) {
  const allowed: Record<string, string> = { '.png': 'png', '.jpg': 'jpeg', '.jpeg': 'jpeg', '.webp': 'webp' };
  const format = allowed[extname(file.originalname).toLowerCase()];
  if (!format || file.mimetype !== 'image/' + format)
    throw new HttpError(400, 'Choose a JPG, PNG or WebP image.');
  try {
    const source = sharp(file.buffer, { limitInputPixels: 32000000, failOn: 'error' });
    const meta = await source.metadata();
    if (meta.format !== format || (meta.pages ?? 1) > 1) throw new Error('Unexpected format');
    // Decode and re-encode to strip metadata and reject corrupt or disguised files.
    return await source
      .rotate()
      .resize(2400, 2400, { fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 88 })
      .toBuffer({ resolveWithObject: true });
  } catch {
    throw new HttpError(400, 'Choose a valid still image of up to 32 megapixels.');
  }
}

export async function uploadImage(store: ImageStore, actor: string, file?: Express.Multer.File) {
  if (!file) throw new HttpError(400, 'Select an image first.');
  const { data, info } = await decode(file);
  const public_id = 'garments-one/journal/' + randomUUID();
  const url = await store.upload(data, public_id);
  const image = { public_id, url, width: info.width, height: info.height };
  try {
    const { id } = await writeJournal(actor, 'media.save', image);
    return { id, url, width: image.width, height: image.height, uses: 0, deleting: false };
  } catch (error) {
    await store.remove(public_id).catch(() => console.error('Media cleanup required', public_id));
    throw error;
  }
}

export async function deleteImage(store: ImageStore, actor: string, id: string) {
  const { public_id } = await writeJournal<{ public_id: string }>(actor, 'media.reserve', { id });
  await store.remove(public_id);
  return writeJournal(actor, 'media.delete', { id });
}
