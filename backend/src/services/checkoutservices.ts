import crypto from 'crypto';
import { getSupabaseAdmin } from '../lib/supabase';
import { getRazorpay } from '../lib/razorpay';

// ---- Business rules (confirm with project owner; BRD v1.0) ----
const TAX_PERCENT = 0; // prices assumed tax-inclusive
const SHIPPING_PAISE = 0; // free shipping
function discountFor(_subtotal: number): number {
  return 0; // hook for coupon / BRD discount rules
}

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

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

export async function getBag(userId: string): Promise<Bag> {
  const { data, error } = await getSupabaseAdmin()
    .from('cart_items')
    .select(
      'quantity, variant_id, product_variants(id, label, size, color, price_paise, stock, is_active, products(id, title, slug, price_paise, is_active))',
    )
    .eq('user_id', userId);
  if (error) throw new HttpError(500, 'Could not load your bag.');

  const lines: BagLine[] = (data ?? []).map((row: any) => {
    const v = Array.isArray(row.product_variants) ? row.product_variants[0] : row.product_variants;
    const p = Array.isArray(v?.products) ? v.products[0] : v?.products;
    const unit = v?.price_paise ?? p?.price_paise ?? 0;
    let issue: string | null = null;
    if (!v || !p || !v.is_active || !p.is_active) issue = 'No longer available';
    else if (v.stock <= 0) issue = 'Out of stock';
    else if (row.quantity > v.stock) issue = `Only ${v.stock} left`;
    return {
      variantId: row.variant_id,
      productId: p?.id ?? '',
      title: p?.title ?? 'Unavailable item',
      slug: p?.slug ?? '',
      label: v?.label ?? '',
      size: v?.size ?? null,
      color: v?.color ?? null,
      unitPaise: unit,
      quantity: row.quantity,
      stock: v?.stock ?? 0,
      available: !issue,
      issue,
      lineTotalPaise: unit * row.quantity,
    };
  });

  const subtotalPaise = lines.reduce((s, l) => s + l.lineTotalPaise, 0);
  const discountPaise = Math.min(discountFor(subtotalPaise), subtotalPaise);
  const taxPaise = Math.round(((subtotalPaise - discountPaise) * TAX_PERCENT) / 100);
  const shippingPaise = lines.length ? SHIPPING_PAISE : 0;
  const totalPaise = subtotalPaise - discountPaise + taxPaise + shippingPaise;
  return {
    lines,
    subtotalPaise,
    discountPaise,
    taxPaise,
    shippingPaise,
    totalPaise,
    valid: lines.length > 0 && lines.every((l) => l.available),
  };
}

async function variantStock(variantId: string) {
  const { data } = await getSupabaseAdmin()
    .from('product_variants')
    .select('stock, is_active')
    .eq('id', variantId)
    .maybeSingle();
  if (!data || !data.is_active) throw new HttpError(404, 'This item is not available.');
  return data.stock as number;
}

export async function addToBag(userId: string, variantId: string, qty: number) {
  if (!Number.isInteger(qty) || qty < 1) throw new HttpError(400, 'Invalid quantity.');
  const db = getSupabaseAdmin();
  const stock = await variantStock(variantId);
  const { data: existing } = await db
    .from('cart_items')
    .select('quantity')
    .eq('user_id', userId)
    .eq('variant_id', variantId)
    .maybeSingle();
  const next = (existing?.quantity ?? 0) + qty;
  if (next > stock) throw new HttpError(409, stock > 0 ? `Only ${stock} left in stock.` : 'Out of stock.');
  const { error } = await db
    .from('cart_items')
    .upsert({ user_id: userId, variant_id: variantId, quantity: next }, { onConflict: 'user_id,variant_id' });
  if (error) throw new HttpError(500, 'Could not add to bag.');
}

export async function setBagQuantity(userId: string, variantId: string, qty: number) {
  if (!Number.isInteger(qty) || qty < 1) throw new HttpError(400, 'Invalid quantity.');
  const stock = await variantStock(variantId);
  if (qty > stock) throw new HttpError(409, stock > 0 ? `Only ${stock} left in stock.` : 'Out of stock.');
  const { error } = await getSupabaseAdmin()
    .from('cart_items')
    .update({ quantity: qty })
    .eq('user_id', userId)
    .eq('variant_id', variantId);
  if (error) throw new HttpError(500, 'Could not update bag.');
}

export async function removeFromBag(userId: string, variantId: string) {
  const { error } = await getSupabaseAdmin()
    .from('cart_items')
    .delete()
    .eq('user_id', userId)
    .eq('variant_id', variantId);
  if (error) throw new HttpError(500, 'Could not remove item.');
}

export interface CheckoutInput {
  customer: { name: string; email: string; phone: string };
  address: { line1: string; line2?: string; city: string; state: string; pincode: string };
}

function validateCheckout(input: CheckoutInput) {
  const c = input?.customer, a = input?.address;
  if (!c?.name?.trim() || c.name.trim().length < 2) throw new HttpError(400, 'Enter your full name.');
  if (!/^\S+@\S+\.\S+$/.test(c.email ?? '')) throw new HttpError(400, 'Enter a valid email.');
  if (!/^[6-9]\d{9}$/.test((c.phone ?? '').replace(/\D/g, '').slice(-10)))
    throw new HttpError(400, 'Enter a valid 10-digit mobile number.');
  if (!a?.line1?.trim() || !a.city?.trim() || !a.state?.trim()) throw new HttpError(400, 'Complete your address.');
  if (!/^\d{6}$/.test(a.pincode ?? '')) throw new HttpError(400, 'Enter a valid 6-digit pincode.');
}

export async function createCheckout(userId: string, input: CheckoutInput) {
  validateCheckout(input);
  const bag = await getBag(userId); // totals are always recomputed here
  if (!bag.lines.length) throw new HttpError(400, 'Your bag is empty.');
  if (!bag.valid) throw new HttpError(409, 'Some items are unavailable. Review your bag.');

  const db = getSupabaseAdmin();
  const orderNo = 'GO-' + Date.now().toString(36).toUpperCase() + crypto.randomBytes(2).toString('hex').toUpperCase();

  const { data: order, error } = await db
    .from('orders')
    .insert({
      order_no: orderNo,
      user_id: userId,
      customer_name: input.customer.name.trim(),
      customer_email: input.customer.email.trim(),
      customer_phone: input.customer.phone.replace(/\D/g, '').slice(-10),
      shipping_address: input.address,
      subtotal_paise: bag.subtotalPaise,
      discount_paise: bag.discountPaise,
      tax_paise: bag.taxPaise,
      total_paise: bag.totalPaise,
      payment_status: 'pending',
    })
    .select('id')
    .single();
  if (error || !order) throw new HttpError(500, 'Could not create your order.');

  const { error: itemsErr } = await db.from('order_items').insert(
    bag.lines.map((l) => ({
      order_id: order.id,
      variant_id: l.variantId,
      title: l.title,
      variant_label: l.label,
      quantity: l.quantity,
      unit_price_paise: l.unitPaise,
      line_total_paise: l.lineTotalPaise,
    })),
  );
  if (itemsErr) {
    await db.from('orders').delete().eq('id', order.id);
    throw new HttpError(500, 'Could not save order items.');
  }

  let rzp;
  try {
    rzp = await getRazorpay().orders.create({
      amount: bag.totalPaise,
      currency: 'INR',
      receipt: orderNo,
      notes: { order_no: orderNo },
    });
  } catch {
    await db.from('orders').delete().eq('id', order.id);
    throw new HttpError(502, 'Payment gateway is unavailable. Please try again.');
  }
  await db.from('orders').update({ razorpay_order_id: rzp.id }).eq('id', order.id);

  return {
    orderNo,
    razorpayOrderId: rzp.id,
    amountPaise: bag.totalPaise,
    keyId: process.env.RAZORPAY_KEY_ID!,
  };
}

function safeEqual(a: string, b: string) {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

export function verifyCheckoutSignature(orderId: string, paymentId: string, signature: string) {
  const expected = crypto
    .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET!)
    .update(orderId + '|' + paymentId)
    .digest('hex');
  return safeEqual(expected, signature ?? '');
}

export function verifyWebhookSignature(rawBody: Buffer, signature: string) {
  const expected = crypto
    .createHmac('sha256', process.env.RAZORPAY_WEBHOOK_SECRET!)
    .update(rawBody)
    .digest('hex');
  return safeEqual(expected, signature ?? '');
}

export async function finalizeOrder(razorpayOrderId: string, paymentId: string, amountPaise: number) {
  const { data, error } = await getSupabaseAdmin().rpc('finalize_paid_order', {
    p_razorpay_order_id: razorpayOrderId,
    p_payment_id: paymentId,
    p_amount: amountPaise,
  });
  if (error) throw new HttpError(500, 'Could not confirm the order.');
  return data as string;
}

export async function verifyPayment(
  userId: string,
  body: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string },
) {
  const { razorpay_order_id: oid, razorpay_payment_id: pid, razorpay_signature: sig } = body ?? ({} as any);
  if (!oid || !pid || !sig) throw new HttpError(400, 'Missing payment details.');
  if (!verifyCheckoutSignature(oid, pid, sig)) throw new HttpError(400, 'Payment verification failed.');

  const db = getSupabaseAdmin();
  const { data: order } = await db
    .from('orders')
    .select('order_no, user_id, payment_status')
    .eq('razorpay_order_id', oid)
    .maybeSingle();
  if (!order || order.user_id !== userId) throw new HttpError(404, 'Order not found.');

  // Confirm with the gateway itself, never trust the browser
  const payment: any = await getRazorpay().payments.fetch(pid);
  if (payment.order_id !== oid) throw new HttpError(400, 'Payment does not match this order.');
  if (payment.status === 'captured') {
    await finalizeOrder(oid, pid, Number(payment.amount));
    return { orderNo: order.order_no, status: 'paid' };
  }
  return { orderNo: order.order_no, status: 'pending' }; // webhook will finalize
}

export async function getOrderStatus(userId: string, orderNo: string) {
  const { data } = await getSupabaseAdmin()
    .from('orders')
    .select('order_no, payment_status, total_paise, customer_name, customer_email, created_at, user_id')
    .eq('order_no', orderNo)
    .maybeSingle();
  if (!data || data.user_id !== userId) throw new HttpError(404, 'Order not found.');
  return {
    orderNo: data.order_no,
    status: data.payment_status,
    totalPaise: data.total_paise,
    customerName: data.customer_name,
    customerEmail: data.customer_email,
    createdAt: data.created_at,
  };
}