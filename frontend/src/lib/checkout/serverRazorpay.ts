import crypto from 'crypto';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { calculateShipping, DEFAULT_PHYSICAL_SHEET_PRICE_INR } from '@/lib/config';

const RZP_API_BASE = 'https://api.razorpay.com/v1';
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export class CheckoutHttpError extends Error {
  constructor(
    public readonly status: number,
    message: string
  ) {
    super(message);
    this.name = 'CheckoutHttpError';
  }
}

export function getRazorpayServerCredentials(): { keyId: string; keySecret: string } {
  const keyId = (process.env.RAZORPAY_KEY_ID ?? '').trim();
  const keySecret = (process.env.RAZORPAY_KEY_SECRET ?? '').trim();
  if (!keyId || !keySecret) {
    throw new CheckoutHttpError(
      503,
      'Razorpay keys are not configured on the server (RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET).'
    );
  }
  return { keyId, keySecret };
}

function rzpAuthHeader(): string {
  const { keyId, keySecret } = getRazorpayServerCredentials();
  return `Basic ${Buffer.from(`${keyId}:${keySecret}`, 'utf8').toString('base64')}`;
}

export async function createRazorpayOrder(params: {
  amountPaise: number;
  receipt: string;
  notes?: Record<string, string>;
}): Promise<{ id: string; amount: number; currency: string; status: string }> {
  const res = await fetch(`${RZP_API_BASE}/orders`, {
    method: 'POST',
    headers: {
      Authorization: rzpAuthHeader(),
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
    throw new CheckoutHttpError(502, `Razorpay order creation failed (${res.status}): ${errText}`);
  }

  return (await res.json()) as { id: string; amount: number; currency: string; status: string };
}

export function verifyRazorpaySignature(
  razorpayOrderId: string,
  razorpayPaymentId: string,
  signature: string
): boolean {
  const { keySecret } = getRazorpayServerCredentials();
  const expected = crypto
    .createHmac('sha256', keySecret)
    .update(`${razorpayOrderId}|${razorpayPaymentId}`)
    .digest('hex');
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(signature ?? '', 'utf8');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export function getOptionalSupabaseAdmin(): SupabaseClient | null {
  const url = (process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL ?? '').trim();
  const key = (process.env.SUPABASE_SERVICE_ROLE_KEY ?? '').trim();
  if (!url || !key) return null;
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export function getOptionalSupabasePublic(): SupabaseClient | null {
  const url = (process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL ?? '').trim();
  const key = (
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??
    ''
  ).trim();
  if (!url || !key) return null;
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export interface PreviewCheckoutLineInput {
  id?: string;
  itemId: string;
  type: 'digital' | 'physical' | 'print_addon';
  quantity: number;
  price?: number;
}

export function resolvePatternSheetPrice(
  pat: {
    print_price_inr?: number | null;
    seam_allowance_note?: string | null;
  },
  sheetType?: 'brown' | 'white'
): number {
  const base =
    pat.print_price_inr && Number(pat.print_price_inr) > 0
      ? Number(pat.print_price_inr)
      : DEFAULT_PHYSICAL_SHEET_PRICE_INR;
  const note = String(pat.seam_allowance_note ?? '');
  if (note.startsWith('sheet_prices:')) {
    try {
      const parsed = JSON.parse(note.slice('sheet_prices:'.length)) as {
        brown?: number;
        white?: number;
      };
      if (sheetType === 'white' && typeof parsed.white === 'number' && parsed.white > 0) {
        return parsed.white;
      }
      if (sheetType === 'brown' && typeof parsed.brown === 'number' && parsed.brown > 0) {
        return parsed.brown;
      }
    } catch {
      // Ignore malformed metadata
    }
  }
  return base;
}

export async function resolveAuthoritativePreviewTotals(
  items: PreviewCheckoutLineInput[]
): Promise<{ subtotalInr: number; shippingInr: number; totalInr: number }> {
  const sb = getOptionalSupabaseAdmin() ?? getOptionalSupabasePublic();
  let subtotalInr = 0;
  let physicalSubtotalInr = 0;

  for (const line of items) {
    const qty = line.type === 'digital' ? 1 : Math.max(1, Math.min(20, Number(line.quantity ?? 1)));
    let unitPrice = Math.max(0, Math.round(Number(line.price ?? 0)));

    if (sb && UUID_REGEX.test(line.itemId)) {
      if (line.id?.startsWith('digital_product:')) {
        const { data: prod } = await sb
          .from('products')
          .select('size_chart')
          .eq('id', line.itemId)
          .maybeSingle();
        const chart = prod?.size_chart as { printFile?: { priceInr?: number } | null } | null;
        if (chart?.printFile) {
          unitPrice = Math.max(0, Number(chart.printFile.priceInr ?? unitPrice));
        }
      } else if (line.type === 'digital' || line.type === 'print_addon') {
        const { data: pat } = await sb
          .from('patterns')
          .select('price_inr, print_price_inr, seam_allowance_note, is_free')
          .eq('id', line.itemId)
          .maybeSingle();
        if (pat) {
          const sheetType = line.id?.endsWith(':white')
            ? 'white'
            : line.id?.endsWith(':brown')
              ? 'brown'
              : undefined;
          unitPrice =
            line.type === 'print_addon'
              ? resolvePatternSheetPrice(pat, sheetType)
              : pat.is_free
                ? 0
                : Number(pat.price_inr ?? unitPrice);
        }
      } else {
        const { data: prod } = await sb
          .from('products')
          .select('price_inr')
          .eq('id', line.itemId)
          .maybeSingle();
        if (prod) {
          unitPrice = Number(prod.price_inr ?? unitPrice);
        }
      }
    }

    subtotalInr += unitPrice * qty;
    if (line.type === 'physical' || line.type === 'print_addon') {
      physicalSubtotalInr += unitPrice * qty;
    }
  }

  const shippingInr = calculateShipping(physicalSubtotalInr);
  return {
    subtotalInr,
    shippingInr,
    totalInr: subtotalInr + shippingInr,
  };
}
