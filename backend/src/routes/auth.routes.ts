import { NextFunction, Request, RequestHandler, Response, Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { getSupabaseAdmin } from '../lib/supabase';
import { isAdminPhoneServer } from '../middleware/auth';
import {
  createPhoneOtpChallenge,
  createPhoneUserAndSession,
  linkVerifiedPhoneToUser,
  PhoneAuthError,
  trySignInExistingPhoneUser,
  verifyPhoneOtpChallenge,
  verifyVerifiedPhoneToken,
} from '../services/phoneAuthService';

const wrap =
  (fn: (req: Request, res: Response) => Promise<unknown>): RequestHandler =>
  (req: Request, res: Response, next: NextFunction) => {
    fn(req, res).catch((err) => {
      if (err instanceof PhoneAuthError) {
        return res.status(err.status).json({ error: err.message });
      }
      return next(err);
    });
  };

const otpLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many OTP requests. Please wait a minute and try again.' },
});

export const authRouter = Router();

/**
 * POST /api/auth/phone/send-otp
 * Generates a 6-digit OTP challenge (sent via MSG91 when configured, or returned as `devOtp` in testing mode).
 */
authRouter.post(
  '/phone/send-otp',
  otpLimiter,
  wrap(async (req, res) => {
    const phone = String(req.body?.phone ?? '');
    const challenge = await createPhoneOtpChallenge(phone);
    return res.json({ ok: true, ...challenge });
  })
);

/**
 * POST /api/auth/phone/verify-otp
 * Verifies the OTP challenge and either:
 * - Links the verified phone to an existing Bearer-authenticated user (e.g. Google user at checkout)
 * - Signs in an existing phone user with a real Supabase session (`{ access_token, refresh_token }`)
 * - Creates & signs in a configured admin phone immediately
 * - Returns `mode: 'needs_profile'` with a short-lived `verifiedToken` for brand-new users
 */
authRouter.post(
  '/phone/verify-otp',
  otpLimiter,
  wrap(async (req, res) => {
    const digits = verifyPhoneOtpChallenge({
      phone: String(req.body?.phone ?? ''),
      otp: String(req.body?.otp ?? ''),
      challengeToken: String(req.body?.challengeToken ?? ''),
    });

    const linkOnly = Boolean(req.body?.linkOnly);
    const authHeader = req.headers.authorization;
    const bearer = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;

    if (linkOnly && bearer) {
      const { data, error } = await getSupabaseAdmin().auth.getUser(bearer);
      if (error || !data.user) {
        return res.status(401).json({ error: 'Please sign in again to verify your mobile number.' });
      }
      const phone = await linkVerifiedPhoneToUser({ userId: data.user.id, digits });
      return res.json({ ok: true, mode: 'linked', phone });
    }

    const adminPhone = isAdminPhoneServer(digits);
    const existingSession = await trySignInExistingPhoneUser(digits, adminPhone);
    if (existingSession) {
      return res.json({
        ok: true,
        mode: 'signed_in',
        session: {
          access_token: existingSession.access_token,
          refresh_token: existingSession.refresh_token,
          expires_at: existingSession.expires_at,
        },
        user: existingSession.user,
      });
    }

    const session = await createPhoneUserAndSession({
      digits,
      name: adminPhone ? 'Admin' : 'Member',
      email: '',
      isAdminPhone: adminPhone,
    });
    return res.json({
      ok: true,
      mode: 'signed_in',
      session: {
        access_token: session.access_token,
        refresh_token: session.refresh_token,
        expires_at: session.expires_at,
      },
      user: session.user,
    });
  })
);

/**
 * POST /api/auth/phone/complete-profile
 * Completes signup for a newly verified phone number, creating a real Supabase Auth user + profile + session.
 */
authRouter.post(
  '/phone/complete-profile',
  otpLimiter,
  wrap(async (req, res) => {
    const digits = verifyVerifiedPhoneToken(String(req.body?.verifiedToken ?? ''));
    const name = String(req.body?.name ?? '').trim();
    const email = String(req.body?.email ?? '').trim();

    if (name.length < 2) {
      return res.status(400).json({ error: 'Enter your full name.' });
    }
    if (!/^\S+@\S+\.\S+$/.test(email)) {
      return res.status(400).json({ error: 'Enter a valid email address.' });
    }

    const adminPhone = isAdminPhoneServer(digits);
    const session = await createPhoneUserAndSession({
      digits,
      name,
      email,
      isAdminPhone: adminPhone,
    });

    return res.json({
      ok: true,
      mode: 'signed_in',
      session: {
        access_token: session.access_token,
        refresh_token: session.refresh_token,
        expires_at: session.expires_at,
      },
      user: session.user,
    });
  })
);
