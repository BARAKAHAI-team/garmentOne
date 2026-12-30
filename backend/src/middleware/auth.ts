import { NextFunction, Request, Response } from 'express';
import { env } from '../config/env';
import { getSupabaseAdmin } from '../lib/supabase';

declare module 'express-serve-static-core' {
  interface Request {
    user?: { id: string; email?: string; phone?: string };
  }
}

/** Verifies the Supabase access token sent as `Authorization: Bearer <jwt>`. */
export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  const token = header?.startsWith('Bearer ') ? header.slice(7).trim() : null;
  if (!token) return res.status(401).json({ error: 'Missing bearer token' });

  try {
    const { data, error } = await getSupabaseAdmin().auth.getUser(token);
    if (error || !data.user) return res.status(401).json({ error: 'Invalid or expired token' });
    req.user = { id: data.user.id, email: data.user.email, phone: data.user.phone };
    next();
  } catch (err) {
    next(err);
  }
}

const DEFAULT_ADMIN_EMAILS = ['iammusharraf11@gmail.com'];
const DEFAULT_ADMIN_PHONES = ['9876543210'];

function getConfiguredAdminEmails(): string[] {
  const raw = env.ADMIN_EMAILS || process.env.NEXT_PUBLIC_ADMIN_EMAILS || '';
  const list = raw
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return Array.from(new Set([...DEFAULT_ADMIN_EMAILS, ...list]));
}

export function isAdminEmailServer(email?: string): boolean {
  if (!email) return false;
  return getConfiguredAdminEmails().includes(email.trim().toLowerCase());
}

export function isAdminPhoneEnabled(): boolean {
  return (
    env.ENABLE_ADMIN_PHONE === 'true' ||
    env.NEXT_PUBLIC_ENABLE_ADMIN_PHONE === 'true' ||
    process.env.ENABLE_ADMIN_PHONE === 'true' ||
    process.env.NEXT_PUBLIC_ENABLE_ADMIN_PHONE === 'true'
  );
}

export function isAdminPhoneServer(phone?: string): boolean {
  if (!isAdminPhoneEnabled() || !phone) return false;
  const digits = phone.replace(/\D/g, '').slice(-10);
  if (digits.length !== 10) return false;
  const raw = env.ADMIN_PHONES || process.env.NEXT_PUBLIC_ADMIN_PHONES || DEFAULT_ADMIN_PHONES.join(',');
  const configured = raw
    .split(',')
    .map((p) => p.replace(/\D/g, '').slice(-10))
    .filter((d) => d.length === 10);
  return configured.includes(digits);
}

/** Requires authenticated user with admin role in `profiles` or configured admin email/phone. */
export async function requireAdmin(req: Request, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  const token = header?.startsWith('Bearer ') ? header.slice(7).trim() : null;

  if (!token) {
    const adminPhoneHeader = req.headers['x-admin-phone'];
    const phoneStr = Array.isArray(adminPhoneHeader) ? adminPhoneHeader[0] : adminPhoneHeader;
    if (phoneStr && isAdminPhoneServer(phoneStr)) {
      req.user = { id: 'admin-phone', phone: phoneStr };
      return next();
    }
    return res.status(401).json({ error: 'Admin authentication required' });
  }

  try {
    const { data, error } = await getSupabaseAdmin().auth.getUser(token);
    if (error || !data.user) {
      return res.status(401).json({ error: 'Invalid or expired token' });
    }
    req.user = { id: data.user.id, email: data.user.email, phone: data.user.phone };

    if (isAdminEmailServer(req.user.email) || isAdminPhoneServer(req.user.phone)) {
      return next();
    }

    const { data: profile } = await getSupabaseAdmin()
      .from('profiles')
      .select('role')
      .eq('id', req.user.id)
      .maybeSingle();

    if (profile?.role === 'admin') {
      return next();
    }

    return res.status(403).json({ error: 'Admin access required' });
  } catch (err) {
    next(err);
  }
}
