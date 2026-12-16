import { NextFunction, Request, Response } from 'express';
import { MulterError } from 'multer';
import { ZodError } from 'zod';
import { HttpError } from '../utils/http';

export function notFound(_req: Request, res: Response) {
  res.status(404).json({ error: 'Not found' });
}

export function errorHandler(
  err: Error & { status?: number },
  _req: Request,
  res: Response,
  // Express identifies error handlers by their four arguments.
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  _next: NextFunction,
) {
  if (err instanceof HttpError) return res.status(err.status).json({ error: err.message });
  if (err instanceof ZodError) {
    const issue = err.issues[0];
    return res.status(400).json({ error: [issue.path.join('.'), issue.message].filter(Boolean).join(' – ') });
  }
  if (err instanceof MulterError || err.status === 413)
    return res.status(413).json({ error: 'Upload one image up to 6 MB, or shorten the article.' });
  if (err.status === 400) return res.status(400).json({ error: 'Malformed request.' });
  console.error('Unexpected server error', err.name, err.message);
  return res.status(500).json({ error: 'Unable to complete this request.' });
}
