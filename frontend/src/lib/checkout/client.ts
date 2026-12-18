import { publicEnv } from '@/lib/env';
import { createClient } from '@/lib/supabase/client';
import type { Address } from '@/types';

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
      existing.addEventListener('load', () => resolve(Boolean(window.Razorpay)), { once: true });
      existing.addEventListener('error', () => resolve(false), { once: true });
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(Boolean(window.Razorpay));
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

async function getAccessToken(): Promise<string> {
  const { data } = await createClient().auth.getSession();
  const token = data.session?.access_token;
  if (!token) {
    throw new Error('Please sign in again before completing checkout.');
  }
  return token;
}

function getBackendApiBase(): string {
  const configured =
    publicEnv?.backendUrl ||
    process.env.NEXT_PUBLIC_BACKEND_URL ||
    'http://localhost:4000/api';
  return configured.replace(/\/+$/, '');
}

export async function createCheckoutOrderSession(payload: {
  contact: { name: string; phone: string; email: string };
  shippingAddress?: Address;
}): Promise<{
  orderId: string;
  orderNumber: string;
  razorpayOrderId: string | null;
  amountPaise: number;
  keyId: string;
}> {
  const token = await getAccessToken();
  const apiBase = getBackendApiBase();
  let res: Response;
  try {
    res = await fetch(`${apiBase}/checkout/create-order`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
  } catch {
    const missingProdBackend =
      typeof window !== 'undefined' &&
      !['localhost', '127.0.0.1'].includes(window.location.hostname) &&
      apiBase.includes('localhost');
    throw new Error(
      missingProdBackend
        ? 'Payment service URL is not configured for production (NEXT_PUBLIC_BACKEND_URL).'
        : 'Payment service is currently unavailable. Please try again shortly.'
    );
  }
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
  };
}

export async function verifyRazorpayPayment(payload: {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}): Promise<{ orderNumber: string; status: string }> {
  const token = await getAccessToken();
  const res = await fetch(`${getBackendApiBase()}/checkout/verify`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  const body = (await res.json().catch(() => ({}))) as {
    error?: string;
    orderNumber?: string;
    status?: string;
  };
  if (!res.ok || !body.orderNumber) {
    throw new Error(body.error ?? 'Payment verification failed.');
  }
  return { orderNumber: body.orderNumber, status: body.status ?? 'paid' };
}
