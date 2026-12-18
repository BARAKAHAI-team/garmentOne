import crypto from 'crypto';
import { env } from '../config/env';

const RZP_API_BASE = 'https://api.razorpay.com/v1';

export class RazorpayConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'RazorpayConfigError';
  }
}

export function getRazorpayCredentials(): { keyId: string; keySecret: string } {
  const keyId = env.RAZORPAY_KEY_ID.trim();
  const keySecret = env.RAZORPAY_KEY_SECRET.trim();
  if (!keyId || !keySecret) {
    throw new RazorpayConfigError('Razorpay keys are not configured');
  }
  return { keyId, keySecret };
}

function authHeader(): string {
  const { keyId, keySecret } = getRazorpayCredentials();
  const encoded = Buffer.from(`${keyId}:${keySecret}`, 'utf8').toString('base64');
  return `Basic ${encoded}`;
}

export async function createRazorpayOrder(params: {
  amountPaise: number;
  receipt: string;
  notes?: Record<string, string>;
}): Promise<{ id: string; amount: number; currency: string; status: string }> {
  const res = await fetch(`${RZP_API_BASE}/orders`, {
    method: 'POST',
    headers: {
      Authorization: authHeader(),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      amount: params.amountPaise,
      currency: 'INR',
      receipt: params.receipt,
      notes: params.notes ?? {},
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Razorpay order creation failed (${res.status}): ${errText}`);
  }

  return (await res.json()) as { id: string; amount: number; currency: string; status: string };
}

export class RazorpayApiError extends Error {
  constructor(
    public readonly status: number,
    message: string
  ) {
    super(message);
    this.name = 'RazorpayApiError';
  }
}

export async function fetchRazorpayPayment(paymentId: string): Promise<{
  id: string;
  order_id: string;
  amount: number;
  status: string;
  method?: string;
}> {
  const res = await fetch(`${RZP_API_BASE}/payments/${encodeURIComponent(paymentId)}`, {
    headers: { Authorization: authHeader() },
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new RazorpayApiError(
      res.status,
      `Razorpay payment fetch failed (${res.status}): ${errText}`
    );
  }
  return (await res.json()) as {
    id: string;
    order_id: string;
    amount: number;
    status: string;
    method?: string;
  };
}

export async function captureRazorpayPayment(
  paymentId: string,
  amountPaise: number
): Promise<{ id: string; status: string; amount: number }> {
  const res = await fetch(
    `${RZP_API_BASE}/payments/${encodeURIComponent(paymentId)}/capture`,
    {
      method: 'POST',
      headers: {
        Authorization: authHeader(),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ amount: amountPaise, currency: 'INR' }),
    }
  );
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Razorpay payment capture failed (${res.status}): ${errText}`);
  }
  return (await res.json()) as { id: string; status: string; amount: number };
}

function safeEqual(a: string, b: string): boolean {
  const x = Buffer.from(a, 'utf8');
  const y = Buffer.from(b, 'utf8');
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

export function verifyCheckoutSignature(
  razorpayOrderId: string,
  razorpayPaymentId: string,
  signature: string
): boolean {
  const { keySecret } = getRazorpayCredentials();
  const expected = crypto
    .createHmac('sha256', keySecret)
    .update(`${razorpayOrderId}|${razorpayPaymentId}`)
    .digest('hex');
  return safeEqual(expected, signature ?? '');
}

export function verifyWebhookSignature(rawBody: Buffer, signature: string): boolean {
  const secret = env.RAZORPAY_WEBHOOK_SECRET.trim();
  if (!secret) return false;
  const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
  return safeEqual(expected, signature ?? '');
}
