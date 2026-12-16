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

const DEFAULT_ADMIN_EMAILS = ['iammusharraf11@gmail.com'];

/** Requires authenticated user with admin role in `profiles` or configured admin email. */
export async function requireAdmin(req: Request, res: Response, next: NextFunction) {
  await requireAuth(req, res, async (err?: unknown) => {
    if (err) return next(err);
    if (!req.user) return;
    try {
      const email = req.user.email?.trim().toLowerCase() ?? '';
      if (DEFAULT_ADMIN_EMAILS.includes(email)) {
        return next();
      }
      const { data } = await getSupabaseAdmin()
        .from('profiles')
        .select('role')
        .eq('id', req.user.id)
        .maybeSingle();
      if (data?.role === 'admin') {
        return next();
      }
      return res.status(403).json({ error: 'Admin access required' });
    } catch (adminErr) {
      next(adminErr);
    }
  });
}
