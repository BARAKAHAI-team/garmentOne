import { getBackendApiBase } from '@/lib/checkout/client';
import { createClient, isSupabaseConfigured } from '@/lib/supabase/client';

export interface SendPhoneOtpResponse {
  ok: true;
  phone: string;
  challengeToken: string;
  expiresInSeconds: number;
  provider: 'dev' | 'msg91';
  devOtp?: string;
}

export type VerifyPhoneOtpResponse =
  | {
      ok: true;
      mode: 'linked';
      phone: string;
    }
  | {
      ok: true;
      mode: 'signed_in';
      session: {
        access_token: string;
        refresh_token: string;
        expires_at?: number;
      };
      user: {
        id: string;
        name: string;
        email: string;
        phone: string;
        provider: 'phone';
        role: 'user' | 'seller' | 'admin';
      };
    }
  | {
      ok: true;
      mode: 'needs_profile';
      verifiedToken: string;
      phone: string;
    };

function resolveAuthApiBase(): string {
  const backendBase = getBackendApiBase();
  if (!backendBase) {
    throw new Error('Authentication server URL is not configured.');
  }
  return backendBase;
}

async function postJson<T>(
  path: string,
  body: Record<string, unknown>,
  accessToken?: string | null
): Promise<T> {
  const base = resolveAuthApiBase();
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (accessToken) {
    headers.Authorization = `Bearer ${accessToken}`;
  }

  let res: Response;
  try {
    res = await fetch(`${base}${path}`, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error('Could not reach the authentication server. Please try again.');
  }

  const json = (await res.json().catch(() => null)) as (T & { error?: string }) | null;
  if (!res.ok || !json) {
    throw new Error(json?.error ?? `Request failed (${res.status}).`);
  }
  return json;
}

export function sendPhoneOtp(phone: string): Promise<SendPhoneOtpResponse> {
  return postJson<SendPhoneOtpResponse>('/auth/phone/send-otp', { phone });
}

export async function verifyPhoneOtp(params: {
  phone: string;
  otp: string;
  challengeToken: string;
  linkOnly?: boolean;
}): Promise<VerifyPhoneOtpResponse> {
  let token: string | null = null;
  if (params.linkOnly && isSupabaseConfigured()) {
    const { data } = await createClient().auth.getSession();
    token = data.session?.access_token ?? null;
  }
  return postJson<VerifyPhoneOtpResponse>(
    '/auth/phone/verify-otp',
    {
      phone: params.phone,
      otp: params.otp,
      challengeToken: params.challengeToken,
      linkOnly: Boolean(params.linkOnly),
    },
    token
  );
}

export function completePhoneProfile(params: {
  verifiedToken: string;
  name: string;
  email: string;
}): Promise<Extract<VerifyPhoneOtpResponse, { mode: 'signed_in' }>> {
  return postJson<Extract<VerifyPhoneOtpResponse, { mode: 'signed_in' }>>(
    '/auth/phone/complete-profile',
    params
  );
}

/**
 * Installs a real Supabase session returned by the backend phone OTP endpoints.
 * This ensures phone users have the exact same JWT, UUID, and SSR cookies as Google users.
 */
export async function applySupabaseSession(session: {
  access_token: string;
  refresh_token: string;
}): Promise<void> {
  if (!isSupabaseConfigured()) {
    throw new Error('Supabase is not configured on the frontend.');
  }
  const supabase = createClient();
  const { error } = await supabase.auth.setSession({
    access_token: session.access_token,
    refresh_token: session.refresh_token,
  });
  if (error) {
    throw new Error(error.message || 'Could not establish session.');
  }
}
