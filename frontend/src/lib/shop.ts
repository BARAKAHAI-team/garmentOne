import { api } from './api';
import { supabase } from './supabase'; // ⚠ Check path/name

export interface BagLine {
  variantId: string;
  productId: string;
  title: string;
  slug: string;
  label: string;
  size: string | null;
  color: string | null;
  unitPaise: number;
  quantity: number;
  stock: number;
  available: boolean;
  issue: string | null;
  lineTotalPaise: number;
}
export interface Bag {
  lines: BagLine[];
  subtotalPaise: number;
  discountPaise: number;
  taxPaise: number;
  shippingPaise: number;
  totalPaise: number;
  valid: boolean;
}
export interface CheckoutPayload {
  customer: { name: string; email: string; phone: string };
  address: { line1: string; line2?: string; city: string; state: string; pincode: string };
}
export interface OrderStatus {
  orderNo: string;
  status: 'pending' | 'paid' | 'failed';
  totalPaise: number;
  customerName: string;
  customerEmail: string;
  createdAt: string;
}

export const formatINR = (paise: number) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(paise / 100);

export async function getToken() {
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token;
}
async function authed<T>(path: string, init: RequestInit = {}) {
  const token = await getToken();
  if (!token) throw new Error('LOGIN_REQUIRED');
  return api<T>(path, { ...init, token });
}
const json = (body: unknown) => JSON.stringify(body);

export const fetchBag = () => authed<Bag>('/api/bag');
export const addToBag = (variantId: string, quantity = 1) =>
  authed<Bag>('/api/bag/items', { method: 'POST', body: json({ variantId, quantity }) });
export const updateBagItem = (variantId: string, quantity: number) =>
  authed<Bag>('/api/bag/items/' + variantId, { method: 'PATCH', body: json({ quantity }) });
export const removeBagItem = (variantId: string) =>
  authed<Bag>('/api/bag/items/' + variantId, { method: 'DELETE' });

export const createCheckout = (payload: CheckoutPayload) =>
  authed<{ orderNo: string; razorpayOrderId: string; amountPaise: number; keyId: string }>(
    '/api/checkout/create-order',
    { method: 'POST', body: json(payload) },
  );
export const verifyPayment = (body: {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}) => authed<{ orderNo: string; status: string }>('/api/checkout/verify', { method: 'POST', body: json(body) });
export const fetchOrderStatus = (orderNo: string) => authed<OrderStatus>('/api/checkout/orders/' + orderNo);

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open(): void; on(e: string, cb: (r: any) => void): void };
  }
}
export function loadRazorpay(): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined') return resolve(false);
    if (window.Razorpay) return resolve(true);
    const s = document.createElement('script');
    s.src = 'https://checkout.razorpay.com/v1/checkout.js';
    s.onload = () => resolve(true);
    s.onerror = () => resolve(false);
    document.body.appendChild(s);
  });
}