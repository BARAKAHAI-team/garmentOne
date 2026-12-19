import { NextResponse } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { isAdminEmail, isAdminPhone } from '@/lib/admin';

function getSafeNextPath(raw: string | null): string {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//')) {
    return '/';
  }
  return raw;
}

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');
  const next = getSafeNextPath(searchParams.get('next'));

  if (code) {
    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      const target =
        (isAdminEmail(data.user?.email) || isAdminPhone(data.user?.phone)) &&
        (next === '/' || next === '')
          ? '/admin'
          : next;
      return NextResponse.redirect(`${origin}${target}`);
    }
  }

  const separator = next.includes('?') ? '&' : '?';
  return NextResponse.redirect(`${origin}${next}${separator}authError=google`);
}
