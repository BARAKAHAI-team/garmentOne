import { NextResponse } from 'next/server';
import { isSupabaseConfigured } from '@/lib/supabase/client';
import { createServerSupabaseClient } from '@/lib/supabase/server';

function getSafeNextPath(raw: string | null): string {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//')) {
    return '/';
  }
  return raw;
}

function redirectWithAuthError(origin: string, next: string, message?: string) {
  const separator = next.includes('?') ? '&' : '?';
  const params = new URLSearchParams({ authError: 'google' });
  if (message) {
    params.set('authErrorMsg', message.slice(0, 160));
  }
  return NextResponse.redirect(`${origin}${next}${separator}${params.toString()}`);
}

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');
  const oauthError = searchParams.get('error_description') || searchParams.get('error');
  const next = getSafeNextPath(searchParams.get('next'));

  if (oauthError) {
    return redirectWithAuthError(origin, next, oauthError);
  }

  if (!isSupabaseConfigured()) {
    return redirectWithAuthError(origin, next, 'Authentication service is not configured.');
  }

  if (code) {
    try {
      const supabase = await createServerSupabaseClient();
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      if (!error) {
        return NextResponse.redirect(`${origin}${next}`);
      }
      return redirectWithAuthError(origin, next, error.message);
    } catch {
      return redirectWithAuthError(origin, next, 'Google sign-in could not be completed.');
    }
  }

  return redirectWithAuthError(origin, next, 'Missing sign-in code from Google.');
}
