/** Pure helpers that translate Shadowfax events into Garments One statuses. */
export type FulfilmentStatus = 'Placed' | 'Packed' | 'Shipped' | 'Delivered' | 'Cancelled';

const PACKED = ['new', 'assigned_for_pickup', 'assigned_for_seller_pickup'];
const SHIPPED = [
  'picked',
  'recd_at_fwd_hub',
  'assigned_for_delivery',
  'ofd',
  'cid',
  'nc',
  'na',
  'on_hold',
  'reopen_ndr',
];
const RANK: Record<FulfilmentStatus, number> = {
  Placed: 0,
  Packed: 1,
  Shipped: 2,
  Delivered: 3,
  Cancelled: 4,
};

/** Returns the new order status, or null if it must not change. Never moves backwards. */
export function nextOrderStatus(current: FulfilmentStatus, event: string): FulfilmentStatus | null {
  const code = event.toLowerCase();
  const target: FulfilmentStatus | null =
    code === 'delivered'
      ? 'Delivered'
      : SHIPPED.includes(code)
        ? 'Shipped'
        : PACKED.includes(code)
          ? 'Packed'
          : null;
  if (!target || current === 'Cancelled' || RANK[target] <= RANK[current]) return null;
  return target;
}

/** Shadowfax sends some timestamps without a zone; those are IST. */
export function parseEventTime(value: string | undefined): string {
  const raw = (value ?? '').trim().replace(' ', 'T');
  const zoned = /(Z|[+-]\d{2}:?\d{2})$/i.test(raw) ? raw : `${raw}+05:30`;
  const date = new Date(zoned);
  return Number.isNaN(date.getTime()) ? new Date().toISOString() : date.toISOString();
}

/** True when the serviceability response lists the required tier for this pincode. */
export function hasTier(response: unknown, pincode: string, tier: string): boolean {
  const list = Array.isArray(response)
    ? response
    : ((response as { results?: unknown[] } | null)?.results ?? []);
  return (list as Array<{ code?: number | string; services?: string[] }>).some(
    (row) =>
      String(row.code) === pincode &&
      (row.services ?? []).some((s) => s.toLowerCase() === tier.toLowerCase())
  );
}