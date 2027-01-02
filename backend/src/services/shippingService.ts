import crypto from 'crypto';
import { shadowfaxConfig } from '../config/shadowfax';
import { shadowfax, ShadowfaxApiError } from '../lib/shadowfax';
import { getSupabaseAdmin } from '../lib/supabase';
import { FulfilmentStatus, hasTier, nextOrderStatus, parseEventTime } from './shippingStatus';

export class ShippingError extends Error {
  constructor(
    public readonly status: number,
    message: string
  ) {
    super(message);
  }
}

interface OrderRow {
  id: string;
  order_number: string;
  user_id: string;
  status: FulfilmentStatus;
  payment_status: string;
  payment_method: string | null;
  total_inr: number;
  shipping_address: {
    fullName?: string;
    phone?: string;
    line1?: string;
    line2?: string;
    city?: string;
    state?: string;
    pinCode?: string;
  } | null;
  order_items: Array<{
    id: string;
    item_type: string;
    title: string;
    variant_id: string | null;
    unit_price_inr: number;
    quantity: number;
  }>;
}

const CANCELLED_CODES = ['cancelled', 'cancelled_by_customer', 'cancel_requested'];
const inFlight = new Set<string>();

async function withLock<T>(key: string, fn: () => Promise<T>): Promise<T> {
  if (inFlight.has(key)) throw new ShippingError(409, 'This request is already in progress.');
  inFlight.add(key);
  try {
    return await fn();
  } finally {
    inFlight.delete(key);
  }
}

function check(error: { message: string } | null): void {
  if (error) throw new ShippingError(500, error.message);
}

async function getOrder(orderId: string): Promise<OrderRow> {
  const { data, error } = await getSupabaseAdmin()
    .from('orders')
    .select('*, order_items(*)')
    .eq('id', orderId)
    .maybeSingle();
  check(error);
  if (!data) throw new ShippingError(404, 'Order not found.');
  return data as unknown as OrderRow;
}

export async function getShipment(orderId: string) {
  const { data, error } = await getSupabaseAdmin()
    .from('shipments')
    .select('*')
    .eq('order_id', orderId)
    .maybeSingle();
  check(error);
  return data;
}

async function requireShipment(orderId: string) {
  const shipment = await getShipment(orderId);
  if (!shipment) throw new ShippingError(404, 'No shipment has been created for this order.');
  return shipment;
}

function customerAddress(order: OrderRow) {
  const a = order.shipping_address;
  const contact = (a?.phone ?? '').replace(/\D/g, '').slice(-10);
  if (!a?.fullName || !a.line1 || !a.city || !/^\d{6}$/.test(a.pinCode ?? '') || contact.length !== 10) {
    throw new ShippingError(400, 'The order has an incomplete delivery address or phone number.');
  }
  return {
    name: a.fullName,
    contact,
    address: [a.line1, a.line2].filter(Boolean).join(', '),
    city: a.city,
    state: a.state ?? '',
    pincode: a.pinCode as string,
  };
}

function physicalItems(order: OrderRow) {
  const items = order.order_items.filter((i) => i.item_type !== 'digital');
  if (items.length === 0) throw new ShippingError(400, 'This order has nothing to ship.');
  return items;
}

const deliveryTier = () => (shadowfaxConfig.isSurface() ? 'Surface' : 'Regular');

/** Pincode check for customer delivery. */
export async function checkServiceability(pincode: string) {
  if (!/^\d{6}$/.test(pincode)) throw new ShippingError(400, 'Enter a valid 6-digit PIN code.');
  const response = await shadowfax.serviceability('customer_delivery', pincode);
  return { pincode, serviceable: hasTier(response, pincode, deliveryTier()) };
}

export async function createShipment(orderId: string) {
  return withLock(`fwd:${orderId}`, async () => {
    const order = await getOrder(orderId);
    const existing = await getShipment(orderId);
    if (existing && !CANCELLED_CODES.includes(existing.sfx_status ?? '')) {
      throw new ShippingError(409, `Shipment already exists (AWB ${existing.tracking_number}).`);
    }
    if (order.status === 'Cancelled' || order.status === 'Delivered') {
      throw new ShippingError(409, `A ${order.status} order cannot be shipped.`);
    }

    const isCod = /^(cod|cash on delivery)$/i.test(order.payment_method ?? '');
    if (!isCod && order.payment_status !== 'paid') {
      throw new ShippingError(409, 'Prepaid order is not paid yet.');
    }
    if (order.total_inr >= 50000) {
      throw new ShippingError(400, 'Orders of Rs 50,000 or more need an e-way bill. Book manually.');
    }

    const items = physicalItems(order);
    const customer = customerAddress(order);
    if (!(await checkServiceability(customer.pincode)).serviceable) {
      throw new ShippingError(422, `Pincode ${customer.pincode} is not serviceable.`);
    }

    const pickupType = shadowfaxConfig.pickupType();
    const pickup = shadowfaxConfig.address('PICKUP');
    const returnTo = shadowfaxConfig.address('RETURN');
    const codAmount = isCod ? order.total_inr : 0;
    const quantity = items.reduce((sum, i) => sum + i.quantity, 0);

    const response = await shadowfax.createForwardOrder({
      order_details: {
        client_order_id: order.order_number,
        product_value: order.total_inr,
        payment_mode: isCod ? 'cod' : 'prepaid',
        cod_amount: codAmount,
        actual_weight: quantity * shadowfaxConfig.itemWeightGrams(),
        order_service: deliveryTier(),
      },
      customer_details: {
        name: customer.name,
        contact: customer.contact,
        address_line_1: customer.address,
        city: customer.city,
        state: customer.state,
        pincode: Number(customer.pincode),
      },
      pickup_details: { pickup_type: pickupType, ...pickup },
      return_details: {
        return_type: pickupType === 'warehouse' ? 'origin' : 'seller',
        ...returnTo,
      },
      product_details: items.map((i) => ({
        sku_name: i.quantity > 1 ? `${i.title} x ${i.quantity}` : i.title,
        sku_id: i.variant_id ?? i.id,
        price: i.unit_price_inr * i.quantity,
        category: 'Apparel',
      })),
    });

    // A repeated client_order_id returns the AWB that already exists.
    const awb = response.message === 'Success' ? response.data?.awb_number : response.AWB;
    if (!awb) {
      throw new ShippingError(
        422,
        `Shadowfax rejected the order: ${JSON.stringify(response.errors ?? response.message)}`
      );
    }

    const { data, error } = await getSupabaseAdmin()
      .from('shipments')
      .upsert(
        {
          order_id: order.id,
          carrier: 'Shadowfax',
          tracking_number: awb,
          tracking_url: shadowfaxConfig.trackingUrl(awb),
          estimated_delivery: response.data?.promised_delivery_date?.slice(0, 10) ?? null,
          payment_mode: isCod ? 'cod' : 'prepaid',
          cod_amount: codAmount,
          sfx_status: 'new',
          sfx_status_display: 'New',
          label_url: null,
          last_event_at: null,
          shipped_at: null,
          delivered_at: null,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'order_id' }
      )
      .select('*')
      .single();
    if (error) {
      console.error(`[shadowfax] AWB ${awb} created but not saved for ${order.order_number}`);
      throw new ShippingError(500, `AWB ${awb} was created but could not be saved: ${error.message}`);
    }
    return data;
  });
}

export async function generateLabel(orderId: string) {
  const shipment = await requireShipment(orderId);
  const response = await shadowfax.generateLabel(shipment.tracking_number);
  const url = response.data?.label_url;
  if (!url) throw new ShadowfaxApiError('Shadowfax did not return a label.');
  const { error } = await getSupabaseAdmin()
    .from('shipments')
    .update({ label_url: url })
    .eq('id', shipment.id);
  check(error);
  return { labelUrl: url };
}

export async function cancelShipment(orderId: string) {
  const shipment = await requireShipment(orderId);
  const response = await shadowfax.cancelForwardOrder(
    shipment.tracking_number,
    'Cancelled by Garments One admin'
  );
  if (response.responseCode !== 200) {
    throw new ShippingError(422, response.responseMsg ?? 'Shadowfax could not cancel the order.');
  }
  const { error } = await getSupabaseAdmin()
    .from('shipments')
    .update({ sfx_status: 'cancel_requested', sfx_status_display: response.responseMsg ?? null })
    .eq('id', shipment.id);
  check(error);
  return { message: response.responseMsg };
}

/** Applies one forward event. Safe to call repeatedly with the same event. */
async function applyForwardEvent(
  shipment: { id: string; order_id: string; last_event_at: string | null; shipped_at: string | null },
  event: string,
  display: string,
  time: string
) {
  const db = getSupabaseAdmin();
  const order = await getOrder(shipment.order_id);
  const status = nextOrderStatus(order.status, event);
  const isLatest = !shipment.last_event_at || Date.parse(time) >= Date.parse(shipment.last_event_at);
  const delivered = event === 'delivered';

  const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (isLatest) {
    Object.assign(patch, { sfx_status: event, sfx_status_display: display, last_event_at: time });
  }
  if (!shipment.shipped_at && (status === 'Shipped' || delivered)) patch.shipped_at = time;
  if (delivered) patch.delivered_at = time;
  check((await db.from('shipments').update(patch).eq('id', shipment.id)).error);

  const orderPatch: Record<string, unknown> = {};
  if (status) orderPatch.status = status;
  // Cash is collected on delivery.
  if (delivered && /^(cod|cash on delivery)$/i.test(order.payment_method ?? '')) {
    orderPatch.payment_status = 'paid';
  }
  if (Object.keys(orderPatch).length > 0) {
    check((await db.from('orders').update(orderPatch).eq('id', order.id)).error);
  }
}

/** Fallback for missed webhooks: pulls tracking and updates the order. */
export async function trackShipment(orderId: string) {
  const shipment = await requireShipment(orderId);
  const response = await shadowfax.trackForward(shipment.tracking_number);
  const events = [...(response.tracking_details ?? [])].sort(
    (a, b) => Date.parse(a.created ?? '') - Date.parse(b.created ?? '')
  );
  for (const e of events) {
    if (!e.status_id) continue;
    const current = await requireShipment(orderId);
    await applyForwardEvent(current, e.status_id, e.status ?? e.status_id, parseEventTime(e.created));
  }
  return { shipment: await requireShipment(orderId), events };
}

export async function getCustomerTracking(userId: string, orderId: string) {
  const order = await getOrder(orderId);
  if (order.user_id !== userId) throw new ShippingError(404, 'Order not found.');
  const shipment = await requireShipment(orderId);
  return {
    awb: shipment.tracking_number,
    status: shipment.sfx_status_display,
    trackingUrl: shipment.tracking_url,
    orderStatus: order.status,
  };
}

/** Reverse pickup: customer -> Garments One. */
export async function createReturn(orderId: string, reason: string) {
  return withLock(`rev:${orderId}`, async () => {
    const order = await getOrder(orderId);
    if (order.status !== 'Delivered') {
      throw new ShippingError(409, 'Only delivered orders can be returned.');
    }
    const db = getSupabaseAdmin();
    const existing = await db
      .from('return_shipments')
      .select('awb_number')
      .eq('order_id', orderId)
      .maybeSingle();
    check(existing.error);
    if (existing.data) {
      throw new ShippingError(409, `Return already booked (AWB ${existing.data.awb_number}).`);
    }

    const customer = customerAddress(order);
    const pickupOk = hasTier(
      await shadowfax.serviceability('customer_pickup', customer.pincode),
      customer.pincode,
      deliveryTier()
    );
    if (!pickupOk) throw new ShippingError(422, 'Return pickup is not available at this pincode.');

    const response = await shadowfax.createReversePickup({
      customer_details: {
        name: customer.name,
        contact: customer.contact,
        address: customer.address,
        city: customer.city,
        pincode: Number(customer.pincode),
      },
      return_details: {
        return_type: shadowfaxConfig.pickupType() === 'warehouse' ? 'origin' : 'seller',
        ...shadowfaxConfig.address('RETURN'),
        address: shadowfaxConfig.address('RETURN').address_line_1,
      },
      order_details: { client_order_id: `${order.order_number}-R` },
      sku_details: physicalItems(order).map((i) => ({
        sku_name: i.title,
        price: i.unit_price_inr * i.quantity,
        return_reason: reason,
      })),
    });

    const awb = response.data?.awb_number ?? response.AWB;
    if (!awb) {
      throw new ShippingError(
        422,
        `Shadowfax rejected the return: ${JSON.stringify(response.errors ?? response.message)}`
      );
    }
    const { data, error } = await db
      .from('return_shipments')
      .insert({ order_id: order.id, awb_number: awb, reason, sfx_status: 'new' })
      .select('*')
      .single();
    if (error) throw new ShippingError(500, `Return AWB ${awb} created but not saved.`);
    return data;
  });
}

export async function trackReturn(orderId: string) {
  const { data, error } = await getSupabaseAdmin()
    .from('return_shipments')
    .select('awb_number')
    .eq('order_id', orderId)
    .maybeSingle();
  check(error);
  if (!data) throw new ShippingError(404, 'No return booked for this order.');
  return shadowfax.trackReverse(data.awb_number);
}

export function isValidWebhookAuth(header: string): boolean {
  const secret = shadowfaxConfig.webhookSecret();
  if (!secret) return false;
  const expected = Buffer.from(`Token ${secret}`);
  const received = Buffer.from(header);
  return expected.length === received.length && crypto.timingSafeEqual(expected, received);
}

export async function handleWebhook(payload: Record<string, unknown>) {
  const awb = String(payload.awb_number ?? '');
  const event = String(payload.event ?? payload.status_id ?? '').toLowerCase();
  if (!awb || !event) throw new ShippingError(400, 'Missing awb_number or event.');

  const rawTime = String(payload.event_timestamp ?? payload.last_updated_iso ?? '');
  const time = parseEventTime(rawTime);
  const display = String(payload.status ?? event);
  const db = getSupabaseAdmin();

  const forward = await db.from('shipments').select('*').eq('tracking_number', awb).maybeSingle();
  check(forward.error);
  if (forward.data) {
    await applyForwardEvent(forward.data, event, display, time);
  } else {
    const ret = await db.from('return_shipments').select('*').eq('awb_number', awb).maybeSingle();
    check(ret.error);
    const last = ret.data?.last_event_at;
    if (ret.data && (!last || Date.parse(time) >= Date.parse(last))) {
      const { error } = await db
        .from('return_shipments')
        .update({
          sfx_status: event,
          sfx_status_display: display,
          last_event_at: time,
          updated_at: new Date().toISOString(),
        })
        .eq('id', ret.data.id);
      check(error);
    }
  }

  // Audit log; the unique key ignores repeated deliveries.
  const { error } = await db
    .from('shipment_events')
    .upsert(
      { awb_number: awb, event, event_timestamp: rawTime, payload },
      { onConflict: 'awb_number,event,event_timestamp', ignoreDuplicates: true }
    );
  check(error);
}