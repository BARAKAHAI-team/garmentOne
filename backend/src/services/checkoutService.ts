import crypto from 'crypto';
import { getSupabaseAdmin } from '../lib/supabase';
import { enrichUserProfileIfMissing } from './phoneAuthService';
import {
  captureRazorpayPayment,
  createRazorpayOrder,
  fetchRazorpayPayment,
  getRazorpayCredentials,
  RazorpayApiError,
  RazorpayConfigError,
  verifyCheckoutSignature,
} from '../lib/razorpay';

const FLAT_SHIPPING_INR = 80;
const FREE_SHIPPING_ABOVE_INR = 1500;

export function calculateShippingInr(physicalSubtotal: number): number {
  if (physicalSubtotal <= 0) return 0;
  if (physicalSubtotal >= FREE_SHIPPING_ABOVE_INR) return 0;
  return FLAT_SHIPPING_INR;
}

export class HttpError extends Error {
  constructor(
    public readonly status: number,
    message: string
  ) {
    super(message);
    this.name = 'HttpError';
  }
}

export interface ShippingAddressInput {
  id?: string;
  fullName: string;
  phone: string;
  line1: string;
  line2?: string;
  city: string;
  state: string;
  pinCode: string;
  isDefault?: boolean;
}

export interface CreateCheckoutInput {
  contact: {
    name: string;
    phone: string;
    email: string;
  };
  shippingAddress?: ShippingAddressInput;
}

interface VerifiedOrderItem {
  item_type: 'digital' | 'physical' | 'print_addon';
  pattern_id: string | null;
  product_id: string | null;
  variant_id: string | null;
  title: string;
  slug: string;
  variant_label: string | null;
  formats: string[] | null;
  unit_price_inr: number;
  quantity: number;
}

function validateCheckoutInput(input: CreateCheckoutInput) {
  const c = input?.contact;
  if (!c?.name?.trim() || c.name.trim().length < 2) {
    throw new HttpError(400, 'Enter your full name.');
  }
  if (!/^\S+@\S+\.\S+$/.test(c.email?.trim() ?? '')) {
    throw new HttpError(400, 'Enter a valid email address.');
  }
  if (!c?.phone?.trim() || c.phone.replace(/\D/g, '').length < 10) {
    throw new HttpError(400, 'Enter a valid mobile number.');
  }
}

export async function createCheckout(userId: string, input: CreateCheckoutInput) {
  validateCheckoutInput(input);

  let keyId: string;
  try {
    keyId = getRazorpayCredentials().keyId;
  } catch (err) {
    if (err instanceof RazorpayConfigError) {
      throw new HttpError(503, err.message);
    }
    throw err;
  }

  const db = getSupabaseAdmin();

  const { data: bagRows, error: bagErr } = await db
    .from('bag_items')
    .select(
      'id, item_type, quantity, pattern_id, product_id, variant_id, patterns(id, slug, title, formats, price_inr, has_print_option, print_price_inr, status), products(id, slug, name, price_inr, is_active, size_chart), product_variants(id, size, color, stock)'
    )
    .eq('user_id', userId)
    .order('created_at', { ascending: true });

  if (bagErr) {
    throw new HttpError(500, 'Could not load your shopping bag.');
  }
  if (!bagRows || bagRows.length === 0) {
    throw new HttpError(400, 'Your bag is empty.');
  }

  const verifiedItems: VerifiedOrderItem[] = [];
  for (const row of bagRows as Array<Record<string, unknown>>) {
    const itemType = row.item_type as 'digital' | 'physical' | 'print_addon';
    const quantity = Math.max(1, Number(row.quantity ?? 1));

    if (itemType === 'digital' && !row.pattern_id && row.product_id) {
      const prodRaw = Array.isArray(row.products) ? row.products[0] : row.products;
      const prod = prodRaw as {
        id: string;
        slug: string;
        name: string;
        is_active: boolean;
        size_chart?: {
          printFile?: { url?: string; priceInr?: number; fileName?: string } | null;
        } | null;
      } | null;

      const printFile = prod?.size_chart?.printFile;
      if (!prod || !prod.is_active || !printFile?.url) {
        throw new HttpError(409, 'One of the printable artwork files is unavailable.');
      }

      const printPrice = Math.max(0, Number(printFile.priceInr ?? 0));
      verifiedItems.push({
        item_type: 'digital',
        pattern_id: null,
        product_id: prod.id,
        variant_id: null,
        title: `${prod.name} — Print File`,
        slug: prod.slug,
        variant_label: 'Digital print artwork',
        formats: null,
        unit_price_inr: printPrice,
        quantity: 1,
      });
    } else if (itemType === 'digital' || itemType === 'print_addon') {
      const patRaw = Array.isArray(row.patterns) ? row.patterns[0] : row.patterns;
      const pat = patRaw as {
        id: string;
        slug: string;
        title: string;
        formats?: string[];
        price_inr: number;
        has_print_option?: boolean;
        print_price_inr?: number | null;
        status?: string;
      } | null;

      if (!pat || pat.status !== 'approved') {
        throw new HttpError(409, 'One of the pattern items is unavailable.');
      }

      const isPrint = itemType === 'print_addon';
      if (isPrint && (!pat.has_print_option || !pat.print_price_inr)) {
        throw new HttpError(409, `Print copy unavailable for ${pat.title}.`);
      }

      const unitPrice = isPrint ? Number(pat.print_price_inr ?? 0) : Number(pat.price_inr ?? 0);
      verifiedItems.push({
        item_type: itemType,
        pattern_id: pat.id,
        product_id: null,
        variant_id: null,
        title: isPrint ? `${pat.title} — Brown Sheet Print` : pat.title,
        slug: pat.slug,
        variant_label: isPrint ? 'Printed copy on brown sheet' : null,
        formats: !isPrint && Array.isArray(pat.formats) ? pat.formats : null,
        unit_price_inr: unitPrice,
        quantity: itemType === 'digital' ? 1 : quantity,
      });
    } else {
      const prodRaw = Array.isArray(row.products) ? row.products[0] : row.products;
      const varRaw = Array.isArray(row.product_variants)
        ? row.product_variants[0]
        : row.product_variants;
      const prod = prodRaw as {
        id: string;
        slug: string;
        name: string;
        price_inr: number;
        is_active: boolean;
      } | null;
      const variant = varRaw as {
        id: string;
        size: string;
        color: string;
        stock: number;
      } | null;

      if (!prod || !prod.is_active || !variant) {
        throw new HttpError(409, 'A garment item in your bag is unavailable.');
      }
      if (variant.stock < quantity) {
        throw new HttpError(
          409,
          variant.stock > 0
            ? `Only ${variant.stock} left for ${prod.name} (${variant.size}).`
            : `${prod.name} (${variant.size}) is out of stock.`
        );
      }

      verifiedItems.push({
        item_type: 'physical',
        pattern_id: null,
        product_id: prod.id,
        variant_id: variant.id,
        title: prod.name,
        slug: prod.slug,
        variant_label: `Size ${variant.size}, ${variant.color}`,
        formats: null,
        unit_price_inr: Number(prod.price_inr),
        quantity,
      });
    }
  }

  const subtotalInr = verifiedItems.reduce((sum, i) => sum + i.unit_price_inr * i.quantity, 0);
  const physicalSubtotalInr = verifiedItems
    .filter((i) => i.item_type === 'physical' || i.item_type === 'print_addon')
    .reduce((sum, i) => sum + i.unit_price_inr * i.quantity, 0);
  const shippingInr = calculateShippingInr(physicalSubtotalInr);
  const totalInr = subtotalInr + shippingInr;
  const hasPhysical = physicalSubtotalInr > 0;

  if (hasPhysical) {
    const a = input.shippingAddress;
    if (!a?.fullName?.trim() || !a.line1?.trim() || !a.city?.trim() || !a.state?.trim()) {
      throw new HttpError(400, 'Complete your delivery address.');
    }
    if (!/^\d{6}$/.test(a.pinCode ?? '')) {
      throw new HttpError(400, 'Enter a valid 6-digit PIN code.');
    }
  }

  const year = new Date().getFullYear();
  const suffix = crypto.randomInt(100000, 999999);
  const orderNumber = `GO-${year}-${suffix}`;
  const status = 'Placed';

  const { data: insertedOrder, error: orderErr } = await db
    .from('orders')
    .insert({
      order_number: orderNumber,
      user_id: userId,
      status,
      payment_status: totalInr === 0 ? 'paid' : 'pending',
      subtotal_inr: subtotalInr,
      shipping_inr: shippingInr,
      total_inr: totalInr,
      payment_method: 'Razorpay',
      contact_name: input.contact.name.trim(),
      contact_phone: input.contact.phone.trim(),
      contact_email: input.contact.email.trim(),
      shipping_address: hasPhysical ? (input.shippingAddress ?? null) : null,
    })
    .select('id, order_number')
    .single();

  if (orderErr || !insertedOrder) {
    throw new HttpError(500, orderErr?.message ?? 'Could not create order.');
  }

  // Progressively fill any missing name/email/phone on the user's unified profile
  void enrichUserProfileIfMissing({
    userId,
    name: input.contact.name,
    email: input.contact.email,
    phone: input.contact.phone,
  });

  const { error: itemsErr } = await db.from('order_items').insert(
    verifiedItems.map((item) => ({
      order_id: insertedOrder.id,
      ...item,
    }))
  );
  if (itemsErr) {
    await db.from('orders').delete().eq('id', insertedOrder.id);
    throw new HttpError(500, 'Could not save order items.');
  }

  if (totalInr === 0) {
    await finalizeOrderById(String(insertedOrder.id), `free_${suffix}`, null);
    return {
      orderId: String(insertedOrder.id),
      orderNumber: String(insertedOrder.order_number),
      razorpayOrderId: null,
      amountPaise: 0,
      keyId,
    };
  }

  let rzpOrder: { id: string; amount: number; currency: string };
  try {
    rzpOrder = await createRazorpayOrder({
      amountPaise: totalInr * 100,
      receipt: orderNumber,
      notes: {
        orderId: String(insertedOrder.id),
        orderNumber: String(insertedOrder.order_number),
        userId,
      },
    });
  } catch (err) {
    await db.from('orders').delete().eq('id', insertedOrder.id);
    console.error('[checkoutService/createCheckout]', err);
    throw new HttpError(502, 'Payment gateway is unavailable. Please try again.');
  }

  await db
    .from('orders')
    .update({ razorpay_order_id: rzpOrder.id })
    .eq('id', insertedOrder.id);

  return {
    orderId: String(insertedOrder.id),
    orderNumber: String(insertedOrder.order_number),
    razorpayOrderId: rzpOrder.id,
    amountPaise: totalInr * 100,
    keyId,
  };
}

export async function finalizeOrderById(
  orderId: string,
  paymentId: string,
  signature: string | null
): Promise<string> {
  const db = getSupabaseAdmin();
  const { data: order, error: fetchErr } = await db
    .from('orders')
    .select('id, order_number, user_id, payment_status, order_items(*)')
    .eq('id', orderId)
    .maybeSingle();

  if (fetchErr || !order) {
    throw new HttpError(404, 'Order not found.');
  }

  if (order.payment_status === 'paid') {
    return String(order.order_number);
  }

  await db
    .from('orders')
    .update({
      payment_status: 'paid',
      razorpay_payment_id: paymentId,
      razorpay_signature: signature,
    })
    .eq('id', order.id);

  const items = (order.order_items ?? []) as Array<{
    item_type: string;
    pattern_id: string | null;
    variant_id: string | null;
    quantity: number;
  }>;

  for (const item of items) {
    if (item.item_type === 'digital' && item.pattern_id) {
      await db.from('entitlements').upsert(
        {
          user_id: order.user_id,
          pattern_id: item.pattern_id,
          order_id: order.id,
          source: 'purchased',
          max_downloads: 5,
        },
        { onConflict: 'user_id,pattern_id', ignoreDuplicates: true }
      );
    }
    if (item.item_type === 'physical' && item.variant_id) {
      const { data: v } = await db
        .from('product_variants')
        .select('stock')
        .eq('id', item.variant_id)
        .maybeSingle();
      if (v) {
        const nextStock = Math.max(0, Number(v.stock ?? 0) - Number(item.quantity ?? 1));
        await db
          .from('product_variants')
          .update({ stock: nextStock })
          .eq('id', item.variant_id);
      }
    }
  }

  await db.from('bag_items').delete().eq('user_id', order.user_id);

  return String(order.order_number);
}

export async function finalizeOrderByRazorpayOrderId(
  razorpayOrderId: string,
  paymentId: string,
  signature: string | null
): Promise<string> {
  const db = getSupabaseAdmin();
  const { data: order } = await db
    .from('orders')
    .select('id')
    .eq('razorpay_order_id', razorpayOrderId)
    .maybeSingle();
  if (!order) {
    throw new HttpError(404, 'Order not found.');
  }
  return finalizeOrderById(String(order.id), paymentId, signature);
}

export async function verifyPayment(
  userId: string,
  body: {
    razorpay_order_id?: string;
    razorpay_payment_id?: string;
    razorpay_signature?: string;
  }
) {
  const { razorpay_order_id: oid, razorpay_payment_id: pid, razorpay_signature: sig } = body ?? {};
  if (!oid || !pid || !sig) {
    throw new HttpError(400, 'Missing payment details.');
  }
  if (!verifyCheckoutSignature(oid, pid, sig)) {
    throw new HttpError(400, 'Payment signature verification failed.');
  }

  const db = getSupabaseAdmin();
  const { data: order } = await db
    .from('orders')
    .select('id, order_number, user_id, total_inr, payment_status')
    .eq('razorpay_order_id', oid)
    .maybeSingle();

  if (!order || order.user_id !== userId) {
    throw new HttpError(404, 'Order not found.');
  }

  let payment: { id: string; order_id: string; amount: number; status: string };
  try {
    payment = await fetchRazorpayPayment(pid);
  } catch (err) {
    if (err instanceof RazorpayApiError && (err.status === 400 || err.status === 404)) {
      throw new HttpError(400, 'Razorpay payment ID was not found.');
    }
    console.error('[checkoutService/verifyPayment]', err);
    throw new HttpError(502, 'Could not verify payment with Razorpay.');
  }
  if (payment.order_id !== oid) {
    throw new HttpError(400, 'Payment does not match this order.');
  }
  const expectedPaise = Number(order.total_inr) * 100;
  if (Number(payment.amount) !== expectedPaise) {
    throw new HttpError(400, 'Payment amount mismatch.');
  }

  let status = payment.status;
  if (status === 'authorized') {
    try {
      const captured = await captureRazorpayPayment(pid, expectedPaise);
      status = captured.status;
    } catch (err) {
      console.error('[checkoutService/capturePayment]', err);
      throw new HttpError(502, 'Could not capture authorized payment.');
    }
  }

  if (status === 'captured') {
    const orderNumber = await finalizeOrderById(String(order.id), pid, sig);
    return { orderNumber, status: 'paid' };
  }

  return { orderNumber: String(order.order_number), status: 'pending' };
}

export async function getOrderStatus(userId: string, orderNumber: string) {
  const { data } = await getSupabaseAdmin()
    .from('orders')
    .select('id, order_number, payment_status, status, total_inr, contact_name, contact_email, created_at, user_id')
    .eq('order_number', orderNumber)
    .maybeSingle();

  if (!data || data.user_id !== userId) {
    throw new HttpError(404, 'Order not found.');
  }

  return {
    id: String(data.id),
    orderNumber: String(data.order_number),
    paymentStatus: String(data.payment_status),
    status: String(data.status),
    totalInr: Number(data.total_inr),
    contactName: String(data.contact_name),
    contactEmail: String(data.contact_email),
    createdAt: String(data.created_at),
  };
}
