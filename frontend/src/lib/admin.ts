import { publicEnv } from './env';

export const SYNTHETIC_PHONE_EMAIL_DOMAIN = '@phone.garmentsone.local';

export const ADMIN_EMAILS = (
  process.env.NEXT_PUBLIC_ADMIN_EMAILS ?? 'iammusharraf11@gmail.com'
)
  .split(',')
  .map((email) => email.trim().toLowerCase())
  .filter(Boolean);

export const ADMIN_PHONES = (
  process.env.NEXT_PUBLIC_ADMIN_PHONES ?? '9876543210'
)
  .split(',')
  .map((phone) => phone.replace(/\D/g, '').slice(-10))
  .filter((digits) => digits.length === 10);

export function isSyntheticPhoneEmail(email?: string | null): boolean {
  if (!email) return false;
  return email.trim().toLowerCase().endsWith(SYNTHETIC_PHONE_EMAIL_DOMAIN);
}

export function normalizeIndianPhone(phone?: string | null): string {
  if (!phone) return '';
  const digits = phone.replace(/\D/g, '');
  return digits.length >= 10 ? digits.slice(-10) : digits;
}

export function isAdminEmail(email?: string | null): boolean {
  if (!email || isSyntheticPhoneEmail(email)) return false;
  return ADMIN_EMAILS.includes(email.trim().toLowerCase());
}

export function isAdminPhone(phone?: string | null): boolean {
  if (!publicEnv.enableAdminPhone || !phone) return false;
  const normalized = normalizeIndianPhone(phone);
  return normalized.length === 10 && ADMIN_PHONES.includes(normalized);
}

export function isAdminIdentity(email?: string | null, phone?: string | null): boolean {
  return isAdminEmail(email) || isAdminPhone(phone);
}
