import { getProfile } from '../services/journal.service';
import { NextFunction, Request, Response } from 'express';
import { getSupabaseAdmin } from '../lib/supabase';

declare module 'express-serve-static-core' {
  interface Request {
    user?: { id: string; email?: string };
  }
}

/** Verifies the Supabase access token sent as `Authorization: Bearer <jwt>`. */
export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  const token = header?.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'Missing bearer token' });

  try {
    const { data, error } = await getSupabaseAdmin().auth.getUser(token);
    if (error || !data.user) return res.status(401).json({ error: 'Invalid or expired token' });
    req.user = { id: data.user.id, email: data.user.email };
    next();
  } catch (err) {
    next(err);
  }
}

export async function requireProfile(req: Request, res: Response, next: NextFunction) {
  res.locals.profile = await getProfile(req.user!.id);
  next();
}
export function requireAdmin(_req: Request, res: Response, next: NextFunction) {
  if (res.locals.profile.role !== 'admin')
    return res.status(403).json({ error: 'Administrator access required.' });
  next();
}
