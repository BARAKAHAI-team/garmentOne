import crypto from 'node:crypto';
import { createClient, type User as SupabaseUser } from '@supabase/supabase-js';
import { env } from '../config/env';
import { log } from '../lib/logger';
import { getSupabaseAdmin } from '../lib/supabase';

export const SYNTHETIC_PHONE_EMAIL_DOMAIN = '@phone.garmentsone.local';
export const OTP_TTL_SECONDS = 300; // 5 minutes
export const VERIFIED_PHONE_TTL_SECONDS = 600; // 10 minutes

export class PhoneAuthError extends Error {
  constructor(
    public readonly status: number,
    message: string
  ) {
    super(message);
    this.name = 'PhoneAuthError';
  }
}

export function normalizeIndianPhone(raw?: string | null): string {
  if (!raw) return '';
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 10) return digits;
  if (digits.length === 12 && digits.startsWith('91')) return digits.slice(2);
  return digits.length > 10 ? digits.slice(-10) : '';
}

export function formatDisplayPhone(digits: string): string {
  return `+91 ${digits}`;
}

export function toE164IndianPhone(digits: string): string {
  return `+91${digits}`;
}

export function toSyntheticPhoneEmail(digits: string): string {
  return `91${digits}${SYNTHETIC_PHONE_EMAIL_DOMAIN}`;
}

export function isSyntheticPhoneEmail(email?: string | null): boolean {
  if (!email) return false;
  return email.trim().toLowerCase().endsWith(SYNTHETIC_PHONE_EMAIL_DOMAIN);
}

function getOtpSecret(): string {
  const secret = env.OTP_SECRET || env.SUPABASE_SERVICE_ROLE_KEY || '';
  if (!secret) {
    throw new PhoneAuthError(503, 'Authentication service is not configured.');
  }
  return secret;
}

function hashOtp(phone: string, otp: string, nonce: string): string {
  return crypto
    .createHash('sha256')
    .update(`${getOtpSecret()}:${phone}:${otp}:${nonce}`)
    .digest('hex');
}

function signPayload(payloadObj: Record<string, unknown>): string {
  const payloadB64 = Buffer.from(JSON.stringify(payloadObj), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getOtpSecret())
    .update(payloadB64)
    .digest('base64url');
  return `${payloadB64}.${sig}`;
}

function verifySignedPayload<T extends Record<string, unknown>>(token: string): T | null {
  const parts = String(token ?? '').split('.');
  if (parts.length !== 2) return null;
  const [payloadB64, sigB64] = parts;
  if (!payloadB64 || !sigB64) return null;

  const expectedSig = crypto
    .createHmac('sha256', getOtpSecret())
    .update(payloadB64)
    .digest('base64url');

  const sigBuf = Buffer.from(sigB64, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;

  try {
    return JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as T;
  } catch {
    return null;
  }
}

export function isMsg91Ready(): boolean {
  return (
    env.OTP_PROVIDER === 'msg91' &&
    Boolean(env.MSG91_AUTH_KEY && env.MSG91_TEMPLATE_ID)
  );
}

async function sendOtpViaMsg91(digits: string, otp: string): Promise<void> {
  const mobile = `91${digits}`;
  const params = new URLSearchParams({
    template_id: env.MSG91_TEMPLATE_ID,
    mobile,
    otp,
  });
  if (env.MSG91_SENDER_ID) {
    params.set('sender', env.MSG91_SENDER_ID);
  }

  const res = await fetch(`https://control.msg91.com/api/v5/otp?${params.toString()}`, {
    method: 'POST',
    headers: {
      authkey: env.MSG91_AUTH_KEY,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({}),
  });

  if (!res.ok) {
    const bodyText = await res.text().catch(() => '');
    console.error('[phoneAuthService] MSG91 send failed:', res.status, bodyText);
    throw new PhoneAuthError(502, 'Could not send SMS OTP right now. Please try again.');
  }
}

export async function createPhoneOtpChallenge(rawPhone: string): Promise<{
  phone: string;
  challengeToken: string;
  expiresInSeconds: number;
  provider: 'dev' | 'msg91';
  devOtp?: string;
}> {
  const digits = normalizeIndianPhone(rawPhone);
  if (!/^\d{10}$/.test(digits)) {
    throw new PhoneAuthError(400, 'Enter a valid 10-digit mobile number.');
  }

  const otp = String(crypto.randomInt(100000, 1000000));
  const nonce = crypto.randomBytes(12).toString('base64url');
  const expiresAt = Date.now() + OTP_TTL_SECONDS * 1000;
  const challengeToken = signPayload({
    kind: 'otp_challenge',
    phone: digits,
    otpHash: hashOtp(digits, otp, nonce),
    nonce,
    expiresAt,
  });

  if (isMsg91Ready()) {
    await sendOtpViaMsg91(digits, otp);
    log.auth(`Sent MSG91 SMS OTP to +91 ${digits}`);
    return {
      phone: digits,
      challengeToken,
      expiresInSeconds: OTP_TTL_SECONDS,
      provider: 'msg91',
    };
  }

  log.auth(`Issued dev testing OTP for +91 ${digits} (expires in ${OTP_TTL_SECONDS}s)`);
  return {
    phone: digits,
    challengeToken,
    expiresInSeconds: OTP_TTL_SECONDS,
    provider: 'dev',
    devOtp: otp,
  };
}

export function verifyPhoneOtpChallenge(params: {
  phone: string;
  otp: string;
  challengeToken: string;
}): string {
  const digits = normalizeIndianPhone(params.phone);
  if (!/^\d{10}$/.test(digits)) {
    throw new PhoneAuthError(400, 'Enter a valid 10-digit mobile number.');
  }
  const cleanOtp = String(params.otp ?? '').trim();
  if (!/^\d{6}$/.test(cleanOtp)) {
    throw new PhoneAuthError(400, 'Enter the 6-digit OTP code.');
  }

  const payload = verifySignedPayload<{
    kind: string;
    phone: string;
    otpHash: string;
    nonce: string;
    expiresAt: number;
  }>(params.challengeToken);

  if (!payload || payload.kind !== 'otp_challenge') {
    throw new PhoneAuthError(400, 'OTP session expired or invalid. Request a new code.');
  }
  if (payload.expiresAt < Date.now()) {
    throw new PhoneAuthError(400, 'OTP has expired. Please request a new code.');
  }
  if (payload.phone !== digits) {
    throw new PhoneAuthError(400, 'OTP does not match this mobile number.');
  }

  const candidateHash = hashOtp(digits, cleanOtp, payload.nonce);
  const a = Buffer.from(candidateHash, 'utf8');
  const b = Buffer.from(String(payload.otpHash ?? ''), 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    throw new PhoneAuthError(400, 'Incorrect OTP. Please try again.');
  }

  return digits;
}

export function createVerifiedPhoneToken(digits: string): string {
  return signPayload({
    kind: 'verified_phone',
    phone: digits,
    expiresAt: Date.now() + VERIFIED_PHONE_TTL_SECONDS * 1000,
  });
}

export function verifyVerifiedPhoneToken(token: string): string {
  const payload = verifySignedPayload<{
    kind: string;
    phone: string;
    expiresAt: number;
  }>(token);

  if (!payload || payload.kind !== 'verified_phone') {
    throw new PhoneAuthError(400, 'Verification expired. Please verify your mobile number again.');
  }
  if (payload.expiresAt < Date.now() || !/^\d{10}$/.test(payload.phone)) {
    throw new PhoneAuthError(400, 'Verification expired. Please verify your mobile number again.');
  }
  return payload.phone;
}

function getAuthSessionClient() {
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
    throw new PhoneAuthError(503, 'Supabase is not configured.');
  }
  const key = env.SUPABASE_ANON_KEY || env.SUPABASE_SERVICE_ROLE_KEY;
  return createClient(env.SUPABASE_URL, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export interface IssuedSupabaseSession {
  access_token: string;
  refresh_token: string;
  expires_at?: number;
  user: {
    id: string;
    name: string;
    email: string;
    phone: string;
    provider: 'phone';
    role: 'user' | 'seller' | 'admin';
  };
}

async function exchangeMagicLinkForSession(email: string): Promise<{
  access_token: string;
  refresh_token: string;
  expires_at?: number;
  sbUser: SupabaseUser;
}> {
  const admin = getSupabaseAdmin();
  const { data: linkData, error: linkErr } = await admin.auth.admin.generateLink({
    type: 'magiclink',
    email,
  });

  if (linkErr || !linkData?.properties?.hashed_token) {
    throw new PhoneAuthError(
      500,
      linkErr?.message || 'Could not create authentication session.'
    );
  }

  const sessionClient = getAuthSessionClient();
  const { data: verifyData, error: verifyErr } = await sessionClient.auth.verifyOtp({
    token_hash: linkData.properties.hashed_token,
    type: 'magiclink',
  });

  if (verifyErr || !verifyData.session || !verifyData.user) {
    throw new PhoneAuthError(
      500,
      verifyErr?.message || 'Could not exchange authentication session.'
    );
  }

  return {
    access_token: verifyData.session.access_token,
    refresh_token: verifyData.session.refresh_token,
    expires_at: verifyData.session.expires_at,
    sbUser: verifyData.user,
  };
}

async function upsertPhoneProfile(params: {
  userId: string;
  digits: string;
  name?: string;
  email?: string;
  isAdminPhone: boolean;
}): Promise<{ name: string; email: string; phone: string; role: 'user' | 'seller' | 'admin' }> {
  const admin = getSupabaseAdmin();
  const formattedPhone = formatDisplayPhone(params.digits);

  const { data: existing } = await admin
    .from('profiles')
    .select('full_name, email, phone, role')
    .eq('id', params.userId)
    .maybeSingle();

  const existingRole =
    existing?.role === 'admin' || existing?.role === 'seller' || existing?.role === 'user'
      ? (existing.role as 'user' | 'seller' | 'admin')
      : 'user';

  const role: 'user' | 'seller' | 'admin' = params.isAdminPhone ? 'admin' : existingRole;
  const finalName =
    params.name?.trim() ||
    (typeof existing?.full_name === 'string' && existing.full_name.trim()) ||
    (params.isAdminPhone ? 'Admin' : 'Member');
  const existingRealEmail =
    typeof existing?.email === 'string' && !isSyntheticPhoneEmail(existing.email)
      ? existing.email.trim()
      : '';
  const finalEmail =
    params.email !== undefined && !isSyntheticPhoneEmail(params.email)
      ? params.email.trim()
      : existingRealEmail;

  const { error } = await admin.from('profiles').upsert(
    {
      id: params.userId,
      full_name: finalName,
      email: finalEmail,
      phone: formattedPhone,
      auth_provider: 'phone',
      role,
    },
    { onConflict: 'id' }
  );

  if (error) {
    console.error('[phoneAuthService] Failed to upsert profile:', error.message);
  }

  return { name: finalName, email: finalEmail, phone: formattedPhone, role };
}

/**
 * Checks if a Supabase Auth user already exists for this phone number.
 * If found, syncs role/profile and returns a real Supabase session.
 * Returns `null` when this is a brand-new phone number.
 */
export async function trySignInExistingPhoneUser(
  digits: string,
  isAdminPhone: boolean
): Promise<IssuedSupabaseSession | null> {
  const admin = getSupabaseAdmin();
  const formattedPhone = formatDisplayPhone(digits);
  const e164Phone = toE164IndianPhone(digits);

  // IMPORTANT: Never call generateLink() to check existence — Supabase auto-creates a user on magiclink!
  const { data: existingProfile } = await admin
    .from('profiles')
    .select('id, full_name, email, phone, role')
    .eq('auth_provider', 'phone')
    .in('phone', [formattedPhone, digits, e164Phone, `91${digits}`])
    .limit(1)
    .maybeSingle();

  if (!existingProfile?.id) {
    return null;
  }

  const { data: userLookup, error: userErr } = await admin.auth.admin.getUserById(
    String(existingProfile.id)
  );
  if (userErr || !userLookup?.user?.email) {
    return null;
  }

  const profile = await upsertPhoneProfile({
    userId: userLookup.user.id,
    digits,
    isAdminPhone,
  });

  const session = await exchangeMagicLinkForSession(userLookup.user.email);

  return {
    access_token: session.access_token,
    refresh_token: session.refresh_token,
    expires_at: session.expires_at,
    user: {
      id: session.sbUser.id,
      name: profile.name,
      email: profile.email,
      phone: profile.phone,
      provider: 'phone',
      role: profile.role,
    },
  };
}

/**
 * Creates a brand-new Supabase Auth user for a verified phone number
 * (using a unique synthetic auth email so it never collides with Google accounts),
 * stores real contact name/email in `public.profiles`, and returns a real Supabase session.
 */
export async function createPhoneUserAndSession(params: {
  digits: string;
  name: string;
  email: string;
  isAdminPhone: boolean;
}): Promise<IssuedSupabaseSession> {
  const existingSession = await trySignInExistingPhoneUser(params.digits, params.isAdminPhone);
  if (existingSession) {
    return existingSession;
  }

  const admin = getSupabaseAdmin();
  const syntheticEmail = toSyntheticPhoneEmail(params.digits);
  const formattedPhone = formatDisplayPhone(params.digits);
  const e164Phone = toE164IndianPhone(params.digits);
  const cleanName = params.name.trim() || (params.isAdminPhone ? 'Admin' : 'Member');
  const cleanEmail = isSyntheticPhoneEmail(params.email) ? '' : params.email.trim();

  const { data: created, error: createErr } = await admin.auth.admin.createUser({
    email: syntheticEmail,
    email_confirm: true,
    phone: e164Phone,
    phone_confirm: true,
    user_metadata: {
      full_name: cleanName,
      phone: formattedPhone,
      contact_email: cleanEmail,
      auth_provider: 'phone',
      phone_verified: true,
    },
  });

  if (createErr || !created.user) {
    // If phone is already linked to a real Supabase phone user (rare edge case), handle cleanly
    if (createErr?.message && /phone.*already/i.test(createErr.message)) {
      const { data: createdFallback, error: fallbackErr } = await admin.auth.admin.createUser({
        email: syntheticEmail,
        email_confirm: true,
        user_metadata: {
          full_name: cleanName,
          phone: formattedPhone,
          contact_email: cleanEmail,
          auth_provider: 'phone',
          phone_verified: true,
        },
      });
      if (fallbackErr || !createdFallback.user) {
        throw new PhoneAuthError(400, fallbackErr?.message || createErr.message);
      }
      const profile = await upsertPhoneProfile({
        userId: createdFallback.user.id,
        digits: params.digits,
        name: cleanName,
        email: cleanEmail,
        isAdminPhone: params.isAdminPhone,
      });
      const session = await exchangeMagicLinkForSession(syntheticEmail);
      return {
        access_token: session.access_token,
        refresh_token: session.refresh_token,
        expires_at: session.expires_at,
        user: {
          id: session.sbUser.id,
          name: profile.name,
          email: profile.email,
          phone: profile.phone,
          provider: 'phone',
          role: profile.role,
        },
      };
    }
    throw new PhoneAuthError(400, createErr?.message || 'Could not create user account.');
  }

  const profile = await upsertPhoneProfile({
    userId: created.user.id,
    digits: params.digits,
    name: cleanName,
    email: cleanEmail,
    isAdminPhone: params.isAdminPhone,
  });

  const session = await exchangeMagicLinkForSession(syntheticEmail);
  log.auth(`Created Supabase phone user ${profile.phone} (role=${profile.role})`);

  return {
    access_token: session.access_token,
    refresh_token: session.refresh_token,
    expires_at: session.expires_at,
    user: {
      id: session.sbUser.id,
      name: profile.name,
      email: profile.email,
      phone: profile.phone,
      provider: 'phone',
      role: profile.role,
    },
  };
}

/**
 * Updates an already signed-in user's phone number after OTP verification
 * (e.g. a Google user verifying their mobile number at checkout).
 */
export async function linkVerifiedPhoneToUser(params: {
  userId: string;
  digits: string;
}): Promise<string> {
  const admin = getSupabaseAdmin();
  const formattedPhone = formatDisplayPhone(params.digits);

  const { error: profileErr } = await admin
    .from('profiles')
    .update({ phone: formattedPhone })
    .eq('id', params.userId);
  if (profileErr) {
    throw new PhoneAuthError(400, profileErr.message || 'Could not save verified phone number.');
  }

  const { data: userRes } = await admin.auth.admin.getUserById(params.userId);
  if (userRes?.user) {
    const meta = (userRes.user.user_metadata ?? {}) as Record<string, unknown>;
    await admin.auth.admin.updateUserById(params.userId, {
      user_metadata: {
        ...meta,
        phone: formattedPhone,
        phone_verified: true,
      },
    });
  }

  return formattedPhone;
}

/**
 * Progressively fills blank fields (`full_name`, `email`, `phone`) on a user's unified
 * `public.profiles` row when they submit a custom job or checkout order.
 * Never overwrites an already-populated real value or a Google account's email.
 */
export async function enrichUserProfileIfMissing(params: {
  userId: string;
  name?: string | null;
  email?: string | null;
  phone?: string | null;
}): Promise<void> {
  try {
    const admin = getSupabaseAdmin();
    const { data: existing } = await admin
      .from('profiles')
      .select('full_name, email, phone, auth_provider')
      .eq('id', params.userId)
      .maybeSingle();

    if (!existing) return;

    const patch: Record<string, string> = {};
    const curName = String(existing.full_name ?? '').trim();
    const curEmail = String(existing.email ?? '').trim();
    const curPhone = String(existing.phone ?? '').trim();
    const incomingName = String(params.name ?? '').trim();
    const incomingEmail = String(params.email ?? '').trim();
    const incomingPhone = String(params.phone ?? '').trim();

    if ((!curName || curName === 'Member' || curName === 'User') && incomingName.length >= 2) {
      patch.full_name = incomingName;
    }

    if (
      existing.auth_provider !== 'google' &&
      (!curEmail || isSyntheticPhoneEmail(curEmail)) &&
      /^\S+@\S+\.\S+$/.test(incomingEmail) &&
      !isSyntheticPhoneEmail(incomingEmail)
    ) {
      patch.email = incomingEmail;
    }

    if (!curPhone && incomingPhone.replace(/\D/g, '').length >= 10) {
      patch.phone = incomingPhone;
    }

    if (Object.keys(patch).length === 0) return;

    await admin.from('profiles').update(patch).eq('id', params.userId);
    log.auth(`Enriched profile for user=${params.userId} fields=[${Object.keys(patch).join(', ')}]`);
  } catch (err) {
    console.warn('[phoneAuthService] Profile enrichment skipped:', err);
  }
}
