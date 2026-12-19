import { publicEnv } from '@/lib/env';
import { createClient } from '@/lib/supabase/client';
import type { Address, BagItem } from '@/types';

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => {
      open: () => void;
      on: (event: string, cb: (res: unknown) => void) => void;
    };
  }
}

export function loadRazorpayCheckoutScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined') return resolve(false);
    if (window.Razorpay) return resolve(true);

    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://checkout.razorpay.com/v1/checkout.js"]'
    );
    if (existing) {
      existing.remove();
    }

    let settled = false;
    const finish = (ok: boolean) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      resolve(ok);
    };

    const timer = window.setTimeout(() => finish(Boolean(window.Razorpay)), 12000);

    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => finish(Boolean(window.Razorpay));
    script.onerror = () => finish(false);
    document.body.appendChild(script);
  });
}

async function getOptionalAccessToken(): Promise<string | null> {
  try {
    const { data } = await createClient().auth.getSession();
    return data.session?.access_token ?? null;
  } catch {
    return null;
  }
}

export function getBackendApiBase(): string {
  const configured =
    publicEnv?.backendUrl ||
    process.env.NEXT_PUBLIC_BACKEND_URL ||
    '';
  const trimmed = configured.trim().replace(/\/+$/, '');
  if (!trimmed) return '';
  if (
    typeof window !== 'undefined' &&
    !['localhost', '127.0.0.1'].includes(window.location.hostname) &&
    /^https?:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/i.test(trimmed)
  ) {
    return '';
  }
  return trimmed;
}

export function isBackendCheckoutConfigured(): boolean {
  return Boolean(getBackendApiBase());
}

async function resolveCheckoutEndpoint(
  path: '/checkout/create-order' | '/checkout/verify'
): Promise<{ url: string; token: string | null; usesSupabaseDb: boolean }> {
  const token = await getOptionalAccessToken();
  const backendBase = getBackendApiBase();
  if (backendBase && token) {
    return {
      url: `${backendBase}${path}`,
      token,
      usesSupabaseDb: true,
    };
  }
  return {
    url: `/api${path}`,
    token,
    usesSupabaseDb: Boolean(token),
  };
}

async function fetchCheckoutWithFallback(
  path: '/checkout/create-order' | '/checkout/verify',
  bodyObj: Record<string, unknown>,
  signal?: AbortSignal
): Promise<{ res: Response; usesSupabaseDb: boolean }> {
  const target = await resolveCheckoutEndpoint(path);
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (target.token) {
    headers.Authorization = `Bearer ${target.token}`;
  }
  const init: RequestInit = {
    method: 'POST',
    headers,
    signal,
    body: JSON.stringify(bodyObj),
  };

  try {
    const res = await fetch(target.url, init);
    return { res, usesSupabaseDb: target.usesSupabaseDb };
  } catch (err) {
    // If external backend URL isn't running/reachable, retry on same-origin Next.js API route
    if (target.url !== `/api${path}` && !(err instanceof DOMException && err.name === 'AbortError')) {
      const res = await fetch(`/api${path}`, init);
      return { res, usesSupabaseDb: Boolean(target.token) };
    }
    throw err;
  }
}

export async function createCheckoutOrderSession(payload: {
  contact: { name: string; phone: string; email: string };
  shippingAddress?: Address;
  items?: BagItem[];
}): Promise<{
  orderId: string;
  orderNumber: string;
  razorpayOrderId: string | null;
  amountPaise: number;
  keyId: string;
  persistedInSupabase: boolean;
}> {
  let fetched: { res: Response; usesSupabaseDb: boolean };
  try {
    fetched = await fetchCheckoutWithFallback(
      '/checkout/create-order',
      {
        contact: payload.contact,
        shippingAddress: payload.shippingAddress,
        items: payload.items?.map((item) => ({
          itemId: item.itemId,
          type: item.type,
          quantity: item.quantity,
          price: item.price,
        })),
      },
      typeof AbortSignal !== 'undefined' && 'timeout' in AbortSignal
        ? AbortSignal.timeout(15000)
        : undefined
    );
  } catch {
    throw new Error('Payment service is currently unavailable. Please try again shortly.');
  }

  const { res, usesSupabaseDb } = fetched;
  const body = (await res.json().catch(() => ({}))) as {
    error?: string;
    orderId?: string;
    orderNumber?: string;
    razorpayOrderId?: string | null;
    amountPaise?: number;
    keyId?: string;
  };
  if (!res.ok || !body.orderNumber) {
    throw new Error(body.error ?? 'Could not create Razorpay order.');
  }
  return {
    orderId: body.orderId ?? '',
    orderNumber: body.orderNumber,
    razorpayOrderId: body.razorpayOrderId ?? null,
    amountPaise: Number(body.amountPaise ?? 0),
    keyId: body.keyId ?? '',
    persistedInSupabase: usesSupabaseDb && !String(body.orderId ?? '').startsWith('preview_'),
  };
}

export async function verifyRazorpayPayment(payload: {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
  orderNumber?: string;
}): Promise<{ orderNumber: string; status: string }> {
  const { res } = await fetchCheckoutWithFallback('/checkout/verify', payload);
  const body = (await res.json().catch(() => ({}))) as {
    error?: string;
    orderNumber?: string;
    status?: string;
  };
  if (!res.ok) {
    throw new Error(body.error ?? 'Payment verification failed.');
  }
  return {
    orderNumber: body.orderNumber ?? payload.orderNumber ?? '',
    status: body.status ?? 'paid',
  };
}
