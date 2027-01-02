import { getBackendApiBase } from '@/lib/checkout/client';
import { createClient, isSupabaseConfigured } from '@/lib/supabase/client';

/** Calls the Express shipping API. The Shadowfax token never reaches the browser. */
export async function shippingRequest<T>(
  path: string,
  method: 'GET' | 'POST' = 'GET',
  body?: Record<string, unknown>
): Promise<T> {
  const base = getBackendApiBase();
  if (!base) throw new Error('Backend URL is not configured (NEXT_PUBLIC_BACKEND_URL).');

  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (isSupabaseConfigured()) {
    const { data } = await createClient().auth.getSession();
    if (data.session?.access_token) {
      headers.Authorization = `Bearer ${data.session.access_token}`;
    }
  }

  const res = await fetch(`${base}/shipping${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = (await res.json().catch(() => null)) as (T & { error?: string }) | null;
  if (!res.ok || !json) throw new Error(json?.error ?? `Shipping request failed (${res.status})`);
  return json;
}