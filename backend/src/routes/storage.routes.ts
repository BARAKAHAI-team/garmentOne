import { NextFunction, Request, RequestHandler, Response, Router } from 'express';
import multer from 'multer';
import { requireAdmin } from '../middleware/auth';
import * as storageService from '../services/storageService';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 100 * 1024 * 1024 }, // 100 MB max for ZIP/CDR/AI/PDF/images
});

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

export const storageRouter = Router();

/**
 * POST /api/storage/public
 * Uploads public product/pattern/post images to Cloudinary, or `product-prints` to R2.
 */
storageRouter.post(
  '/public',
  requireAdmin,
  upload.single('file'),
  wrap(async (req, res) => {
    if (!req.file) {
      return res.status(400).json({ error: 'Missing file upload.' });
    }
    const folder = String(req.body?.folder ?? 'patterns') as storageService.PublicUploadFolder;
    const slug = String(req.body?.slug ?? 'item');
    if (!['patterns', 'products', 'posts', 'product-prints'].includes(folder)) {
      return res.status(400).json({ error: 'Invalid upload folder.' });
    }

    const result = await storageService.uploadPublicAsset({
      buffer: req.file.buffer,
      folder,
      slug,
      fileName: req.file.originalname,
      mimeType: req.file.mimetype,
    });

    return res.status(201).json({ data: result });
  })
);

/**
 * POST /api/storage/pattern-file
 * Uploads private CDR/AI/PDF/XLSX pattern file to Cloudflare R2 and records metadata in Supabase.
 */
storageRouter.post(
  '/pattern-file',
  requireAdmin,
  upload.single('file'),
  wrap(async (req, res) => {
    if (!req.file) {
      return res.status(400).json({ error: 'Missing file upload.' });
    }
    const patternId = String(req.body?.patternId ?? '');
    const format = String(req.body?.format ?? '') as storageService.PatternFormat;

    const record = await storageService.uploadPrivatePatternFile({
      patternId,
      format,
      buffer: req.file.buffer,
      fileName: req.file.originalname,
      mimeType: req.file.mimetype,
      sizeBytes: req.file.size,
    });

    return res.status(201).json({ data: record });
  })
);

/**
 * DELETE /api/storage/pattern-file/:id
 * Deletes a pattern file from Cloudflare R2 and Supabase `pattern_files`.
 */
storageRouter.delete(
  '/pattern-file/:id',
  requireAdmin,
  wrap(async (req, res) => {
    await storageService.deletePatternFile({
      fileId: String(req.params.id),
      storagePath: req.body?.storagePath ? String(req.body.storagePath) : undefined,
    });
    return res.json({ data: true });
  })
);

/**
 * GET /api/storage/signed-url?bucket=r2&path=...&fileName=...
 * Generates a 120s presigned download URL for private R2 (or legacy Supabase) files.
 */
storageRouter.get(
  '/signed-url',
  requireAdmin,
  wrap(async (req, res) => {
    const bucket = String(req.query.bucket ?? 'r2');
    const path = String(req.query.path ?? '');
    const fileName = req.query.fileName ? String(req.query.fileName) : undefined;

    const signedUrl = await storageService.createSignedDownloadUrl({
      storageBucket: bucket,
      storagePath: path,
      downloadFileName: fileName,
      expiresInSeconds: 120,
    });

    return res.json({ data: signedUrl });
  })
);
