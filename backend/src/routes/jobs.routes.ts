import { NextFunction, Request, RequestHandler, Response, Router } from 'express';
import multer from 'multer';
import { log } from '../lib/logger';
import { getSupabaseAdmin } from '../lib/supabase';
import { requireAuth } from '../middleware/auth';
import { mapJobOrderRow } from '../services/mappers';
import { notifyAdminNewJob } from '../services/notificationService';
import { enrichUserProfileIfMissing } from '../services/phoneAuthService';
import { StorageHttpError, uploadJobAttachment } from '../services/storageService';

const ALLOWED_SERVICES = [
  'Pattern making',
  'Garment design',
  'Fabric consumption',
  'Pattern grading',
  'Other',
] as const;

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10 MB per attachment
    files: 5,
  },
});

const handleUpload: RequestHandler = (req, res, next) => {
  upload.array('files', 5)(req, res, (err: unknown) => {
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({ error: 'Each attachment must be 10 MB or smaller.' });
      }
      if (err.code === 'LIMIT_FILE_COUNT') {
        return res.status(400).json({ error: 'Maximum 5 attachments allowed per job enquiry.' });
      }
      return res.status(400).json({ error: err.message });
    }
    if (err) return next(err);
    return next();
  });
};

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

export const jobsRouter = Router();

/**
 * POST /api/jobs
 * Creates a custom job order in Supabase, uploads any attached files to Cloudinary,
 * stores the Cloudinary URLs in `job_attachments`, and notifies admin immediately.
 */
jobsRouter.post(
  '/',
  requireAuth,
  handleUpload,
  wrap(async (req, res) => {
    const userId = req.user!.id;
    const body = req.body as Record<string, unknown>;

    const name = String(body.name ?? '').trim();
    const phone = String(body.phone ?? '').trim();
    const email = String(body.email ?? '').trim();
    const rawService = String(body.service ?? 'Pattern making').trim();
    const description = String(body.description ?? '').trim();

    if (!name || !phone || !email || !description) {
      return res.status(400).json({ error: 'Missing required job order fields.' });
    }
    if (description.length < 15) {
      return res.status(400).json({
        error: 'Provide at least 15 characters describing garment type, fabric and requirements.',
      });
    }
    if (!ALLOWED_SERVICES.includes(rawService as (typeof ALLOWED_SERVICES)[number])) {
      return res.status(400).json({ error: `Invalid service type: ${rawService}` });
    }
    const service = rawService;

    const year = new Date().getFullYear();
    const suffix = Math.floor(100000 + Math.random() * 900000);
    const jobNumber = `GO-${year}-${suffix}`;

    const supabase = getSupabaseAdmin();
    const { data: created, error } = await supabase
      .from('job_orders')
      .insert({
        job_number: jobNumber,
        user_id: userId,
        name,
        phone,
        email,
        service,
        description,
        status: 'Submitted',
        notes: 'Enquiry logged. Our technical team will contact you within 1 business day.',
      })
      .select('*, job_attachments(*)')
      .single();

    if (error || !created) {
      return res.status(400).json({ error: error?.message ?? 'Could not submit job order.' });
    }

    const files = Array.isArray(req.files) ? req.files : [];
    const uploadedAttachments: Array<{
      fileName: string;
      url: string;
      buffer: Buffer;
      mimeType: string;
      sizeBytes: number;
    }> = [];

    if (files.length > 0) {
      const uploadedRows: Array<{
        job_order_id: string;
        file_name: string;
        mime_type: string;
        size_bytes: number;
        storage_path: string;
      }> = [];

      for (const file of files) {
        const url = await uploadJobAttachment({
          userId,
          jobId: String(created.id),
          buffer: file.buffer,
          fileName: file.originalname,
        });
        uploadedAttachments.push({
          fileName: file.originalname,
          url,
          buffer: file.buffer,
          mimeType: file.mimetype || 'application/octet-stream',
          sizeBytes: Math.max(1, file.size),
        });
        uploadedRows.push({
          job_order_id: String(created.id),
          file_name: file.originalname,
          mime_type: file.mimetype || 'application/octet-stream',
          size_bytes: Math.max(1, file.size),
          storage_path: url,
        });
      }

      const { error: attErr } = await supabase.from('job_attachments').insert(uploadedRows);
      if (attErr) {
        return res.status(400).json({ error: attErr.message });
      }
    }

    // Progressively fill any missing name/email/phone on the user's unified profile
    void enrichUserProfileIfMissing({ userId, name, email, phone });

    // Fire-and-forget admin notification (Supabase admin_notifications + optional SMTP/Resend/webhook)
    log.jobs(
      `New job ${jobNumber} (${service}) from ${name} (${phone}) — ${files.length} file(s)`
    );
    void notifyAdminNewJob({
      jobId: String(created.id),
      jobNumber,
      name,
      phone,
      email,
      service,
      description,
      attachments: uploadedAttachments,
    }).catch((notifyErr) => {
      console.error('[jobs] Failed to notify admin:', notifyErr);
    });

    if (files.length > 0) {
      const { data: refreshed } = await supabase
        .from('job_orders')
        .select('*, job_attachments(*)')
        .eq('id', created.id)
        .single();
      if (refreshed) {
        return res.status(201).json({ data: mapJobOrderRow(refreshed as Record<string, unknown>) });
      }
    }

    return res.status(201).json({ data: mapJobOrderRow(created as Record<string, unknown>) });
  })
);
