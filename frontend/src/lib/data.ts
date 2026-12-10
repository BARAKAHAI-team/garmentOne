import {
  SAMPLE_ADDRESSES,
  SAMPLE_ENTITLEMENTS,
  SAMPLE_JOB_ORDERS,
  SAMPLE_ORDERS,
} from '@/data/account';
import { JOURNAL_POSTS, MARKET_RATES } from '@/data/journal';
import { PATTERN_CATEGORIES, PATTERNS } from '@/data/patterns';
import { PRODUCTS } from '@/data/products';
import type {
  Address,
  BagItem,
  Entitlement,
  JobAttachment,
  JobOrder,
  JobServiceType,
  MarketRate,
  Order,
  OrderItem,
  Pattern,
  PatternCategory,
  PatternCategorySlug,
  PatternFilters,
  Post,
  PostCategory,
  Product,
  ProductFilters,
  User,
} from '@/types';
import { calculateShipping } from './config';

// Simulated latency for mock layer so loading skeletons and states are observable.
async function simulateLatency(ms = 240): Promise<void> {
  if (typeof window === 'undefined') return;
  await new Promise((resolve) => setTimeout(resolve, ms));
}

const STORAGE_KEYS = {
  orders: 'g1_mock_orders_v1',
  entitlements: 'g1_mock_entitlements_v1',
  addresses: 'g1_mock_addresses_v1',
  jobs: 'g1_mock_jobs_v1',
} as const;

function readStorage<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeStorage<T>(key: string, value: T): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota issues in mock mode
  }
}

// ---------------------------------------------------------------------------
// Patterns
// ---------------------------------------------------------------------------

// TODO(integration): Replace with GET /api/patterns/categories
export async function getPatternCategories(): Promise<PatternCategory[]> {
  await simulateLatency(180);
  return PATTERN_CATEGORIES;
}

// TODO(integration): Replace with GET /api/patterns?...
export async function getPatterns(filters: PatternFilters = {}): Promise<Pattern[]> {
  await simulateLatency(250);
  let list = [...PATTERNS];

  if (filters.category && filters.category !== 'all') {
    list = list.filter((p) => p.category === filters.category);
  }
  if (filters.type === 'free') {
    list = list.filter((p) => p.isFree);
  } else if (filters.type === 'paid') {
    list = list.filter((p) => !p.isFree);
  }
  if (filters.format && filters.format !== 'all') {
    const fmt = filters.format;
    list = list.filter((p) => p.formats.includes(fmt));
  }

  switch (filters.sort) {
    case 'price-asc':
      list.sort((a, b) => a.price - b.price);
      break;
    case 'price-desc':
      list.sort((a, b) => b.price - a.price);
      break;
    case 'title-asc':
      list.sort((a, b) => a.title.localeCompare(b.title));
      break;
    default:
      list.sort((a, b) => Number(Boolean(b.featured)) - Number(Boolean(a.featured)));
  }

  return list;
}

// TODO(integration): Replace with GET /api/patterns/:slug
export async function getPattern(
  slug: string,
  category?: PatternCategorySlug
): Promise<Pattern | null> {
  await simulateLatency(220);
  return (
    PATTERNS.find((p) => p.slug === slug && (!category || p.category === category)) ?? null
  );
}

// TODO(integration): Replace with GET /api/patterns/:slug/related
export async function getRelatedPatterns(pattern: Pattern, limit = 3): Promise<Pattern[]> {
  await simulateLatency(200);
  const sameCategory = PATTERNS.filter(
    (p) => p.id !== pattern.id && p.category === pattern.category
  );
  const others = PATTERNS.filter((p) => p.id !== pattern.id && p.category !== pattern.category);
  return [...sameCategory, ...others].slice(0, limit);
}

// TODO(integration): Replace with POST /api/downloads/claim (signed URL from R2)
export async function claimFreePatternDownload(
  pattern: Pattern
): Promise<{ fileName: string; entitlement: Entitlement }> {
  await simulateLatency(300);
  const existing = readStorage<Entitlement[]>(STORAGE_KEYS.entitlements, SAMPLE_ENTITLEMENTS);
  const match = existing.find((e) => e.patternId === pattern.id);
  let updatedEntitlement: Entitlement;

  if (match) {
    updatedEntitlement = {
      ...match,
      downloadsUsed: Math.min(match.maxDownloads, match.downloadsUsed + 1),
    };
    writeStorage(
      STORAGE_KEYS.entitlements,
      existing.map((e) => (e.id === match.id ? updatedEntitlement : e))
    );
  } else {
    updatedEntitlement = {
      id: `ent-${Date.now()}`,
      patternId: pattern.id,
      patternSlug: pattern.slug,
      category: pattern.category,
      title: pattern.title,
      formats: pattern.formats,
      downloadsUsed: 1,
      maxDownloads: 5,
      acquiredAt: new Date().toISOString().slice(0, 10),
      source: 'free',
    };
    writeStorage(STORAGE_KEYS.entitlements, [updatedEntitlement, ...existing]);
  }

  return {
    fileName: `${pattern.slug}.${pattern.formats[0]?.toLowerCase() ?? 'pdf'}`,
    entitlement: updatedEntitlement,
  };
}

// ---------------------------------------------------------------------------
// Shop / Products
// ---------------------------------------------------------------------------

// TODO(integration): Replace with GET /api/products?...
export async function getProducts(filters: ProductFilters = {}): Promise<Product[]> {
  await simulateLatency(250);
  let list = [...PRODUCTS];

  if (filters.category && filters.category !== 'all') {
    list = list.filter((p) => p.category === filters.category);
  }
  if (filters.size && filters.size !== 'all') {
    list = list.filter((p) => p.variants.some((v) => v.size === filters.size && v.stock > 0));
  }
  if (filters.color && filters.color !== 'all') {
    list = list.filter((p) =>
      p.variants.some((v) => v.color.toLowerCase() === filters.color?.toLowerCase() && v.stock > 0)
    );
  }
  if (filters.priceRange && filters.priceRange !== 'all') {
    if (filters.priceRange === 'under-800') list = list.filter((p) => p.price < 800);
    if (filters.priceRange === '800-1200')
      list = list.filter((p) => p.price >= 800 && p.price <= 1200);
    if (filters.priceRange === 'over-1200') list = list.filter((p) => p.price > 1200);
  }

  switch (filters.sort) {
    case 'price-asc':
      list.sort((a, b) => a.price - b.price);
      break;
    case 'price-desc':
      list.sort((a, b) => b.price - a.price);
      break;
    case 'name-asc':
      list.sort((a, b) => a.name.localeCompare(b.name));
      break;
    default:
      list.sort((a, b) => Number(Boolean(b.featured)) - Number(Boolean(a.featured)));
  }

  return list;
}

// TODO(integration): Replace with GET /api/products/:slug
export async function getProduct(slug: string): Promise<Product | null> {
  await simulateLatency(220);
  return PRODUCTS.find((p) => p.slug === slug) ?? null;
}

// ---------------------------------------------------------------------------
// Journal & Market Rates
// ---------------------------------------------------------------------------

// TODO(integration): Replace with GET /api/posts
export async function getPosts(category?: PostCategory | 'all'): Promise<Post[]> {
  await simulateLatency(220);
  if (!category || category === 'all') return JOURNAL_POSTS;
  return JOURNAL_POSTS.filter((p) => p.category === category);
}

// TODO(integration): Replace with GET /api/posts/:slug
export async function getPost(slug: string): Promise<Post | null> {
  await simulateLatency(220);
  return JOURNAL_POSTS.find((p) => p.slug === slug) ?? null;
}

// TODO(integration): Replace with GET /api/market-rates
export async function getMarketRates(): Promise<MarketRate[]> {
  await simulateLatency(200);
  return MARKET_RATES;
}

// ---------------------------------------------------------------------------
// Account: Orders, Entitlements, Addresses, Job Orders
// ---------------------------------------------------------------------------

// TODO(integration): Replace with GET /api/me/orders
export async function getMyOrders(): Promise<Order[]> {
  await simulateLatency(260);
  return readStorage<Order[]>(STORAGE_KEYS.orders, SAMPLE_ORDERS);
}

// TODO(integration): Replace with GET /api/me/orders/:id
export async function getMyOrder(orderIdOrNumber: string): Promise<Order | null> {
  await simulateLatency(220);
  const orders = readStorage<Order[]>(STORAGE_KEYS.orders, SAMPLE_ORDERS);
  return (
    orders.find((o) => o.id === orderIdOrNumber || o.orderNumber === orderIdOrNumber) ?? null
  );
}

// TODO(integration): Replace with GET /api/me/downloads
export async function getMyEntitlements(): Promise<Entitlement[]> {
  await simulateLatency(240);
  return readStorage<Entitlement[]>(STORAGE_KEYS.entitlements, SAMPLE_ENTITLEMENTS);
}

// TODO(integration): Replace with POST /api/me/downloads/:id/url (signed R2 URL)
export async function triggerEntitlementDownload(entitlementId: string): Promise<Entitlement | null> {
  await simulateLatency(280);
  const list = readStorage<Entitlement[]>(STORAGE_KEYS.entitlements, SAMPLE_ENTITLEMENTS);
  const target = list.find((e) => e.id === entitlementId);
  if (!target || target.downloadsUsed >= target.maxDownloads) return null;

  const updated: Entitlement = {
    ...target,
    downloadsUsed: target.downloadsUsed + 1,
  };
  writeStorage(
    STORAGE_KEYS.entitlements,
    list.map((e) => (e.id === entitlementId ? updated : e))
  );
  return updated;
}

// TODO(integration): Replace with GET /api/me/addresses
export async function getMyAddresses(): Promise<Address[]> {
  await simulateLatency(220);
  return readStorage<Address[]>(STORAGE_KEYS.addresses, SAMPLE_ADDRESSES);
}

// TODO(integration): Replace with POST / PUT /api/me/addresses
export async function saveAddress(
  input: Omit<Address, 'id'> & { id?: string }
): Promise<Address[]> {
  await simulateLatency(240);
  const existing = readStorage<Address[]>(STORAGE_KEYS.addresses, SAMPLE_ADDRESSES);
  let next: Address[];

  if (input.id) {
    next = existing.map((a) => (a.id === input.id ? { ...a, ...input, id: a.id } : a));
  } else {
    const created: Address = {
      ...input,
      id: `addr-${Date.now()}`,
    };
    next = [created, ...existing];
  }

  if (input.isDefault) {
    const activeId = input.id ?? next[0]?.id;
    next = next.map((a) => ({ ...a, isDefault: a.id === activeId }));
  }

  writeStorage(STORAGE_KEYS.addresses, next);
  return next;
}

// TODO(integration): Replace with DELETE /api/me/addresses/:id
export async function deleteAddress(id: string): Promise<Address[]> {
  await simulateLatency(200);
  const existing = readStorage<Address[]>(STORAGE_KEYS.addresses, SAMPLE_ADDRESSES);
  const next = existing.filter((a) => a.id !== id);
  if (next.length > 0 && !next.some((a) => a.isDefault)) {
    next[0] = { ...next[0], isDefault: true };
  }
  writeStorage(STORAGE_KEYS.addresses, next);
  return next;
}

// TODO(integration): Replace with PATCH /api/me/addresses/:id/default
export async function setDefaultAddress(id: string): Promise<Address[]> {
  await simulateLatency(200);
  const existing = readStorage<Address[]>(STORAGE_KEYS.addresses, SAMPLE_ADDRESSES);
  const next = existing.map((a) => ({ ...a, isDefault: a.id === id }));
  writeStorage(STORAGE_KEYS.addresses, next);
  return next;
}

// TODO(integration): Replace with GET /api/me/jobs
export async function getMyJobOrders(): Promise<JobOrder[]> {
  await simulateLatency(240);
  return readStorage<JobOrder[]>(STORAGE_KEYS.jobs, SAMPLE_JOB_ORDERS);
}

// TODO(integration): Replace with GET /api/me/jobs/:id
export async function getMyJobOrder(idOrNumber: string): Promise<JobOrder | null> {
  await simulateLatency(220);
  const jobs = readStorage<JobOrder[]>(STORAGE_KEYS.jobs, SAMPLE_JOB_ORDERS);
  return jobs.find((j) => j.id === idOrNumber || j.jobNumber === idOrNumber) ?? null;
}

export interface CreateJobOrderInput {
  name: string;
  phone: string;
  email: string;
  service: JobServiceType;
  description: string;
  attachments: JobAttachment[];
}

// TODO(integration): Replace with POST /api/jobs + signed R2 upload URLs
export async function submitJobOrder(input: CreateJobOrderInput): Promise<JobOrder> {
  await simulateLatency(350);
  const year = new Date().getFullYear();
  const suffix = Math.floor(100000 + Math.random() * 900000);
  const job: JobOrder = {
    id: `job-${Date.now()}`,
    jobNumber: `GO-${year}-${suffix}`,
    createdAt: new Date().toISOString().slice(0, 10),
    name: input.name,
    phone: input.phone,
    email: input.email,
    service: input.service,
    description: input.description,
    attachments: input.attachments,
    status: 'Submitted',
    notes: 'Enquiry logged. Our technical team will contact you within 1 business day.',
  };
  const existing = readStorage<JobOrder[]>(STORAGE_KEYS.jobs, SAMPLE_JOB_ORDERS);
  writeStorage(STORAGE_KEYS.jobs, [job, ...existing]);
  return job;
}

// ---------------------------------------------------------------------------
// Checkout / Razorpay Stub
// ---------------------------------------------------------------------------

export interface CreateCheckoutOrderInput {
  user: User;
  contact: { name: string; phone: string; email: string };
  items: BagItem[];
  shippingAddress?: Address;
}

// TODO(integration): Real Razorpay Checkout + backend order verification will be wired here.
export async function createMockOrder(input: CreateCheckoutOrderInput): Promise<Order> {
  await simulateLatency(400);
  const subtotal = input.items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const physicalSubtotal = input.items
    .filter((item) => item.type === 'physical' || item.type === 'print_addon')
    .reduce((sum, item) => sum + item.price * item.quantity, 0);
  const shipping = calculateShipping(physicalSubtotal);
  const total = subtotal + shipping;

  const year = new Date().getFullYear();
  const suffix = Math.floor(100000 + Math.random() * 900000);
  const orderNumber = `GO-${year}-${suffix}`;

  const orderItems: OrderItem[] = input.items.map((item) => ({
    id: `oi-${item.id}-${Date.now()}`,
    itemId: item.itemId,
    slug: item.slug,
    title: item.title,
    type: item.type,
    price: item.price,
    quantity: item.quantity,
    variantLabel: item.variantLabel,
    formats: item.formats,
  }));

  const hasPhysical = physicalSubtotal > 0;
  const order: Order = {
    id: `ord-${Date.now()}`,
    orderNumber,
    createdAt: new Date().toISOString().slice(0, 10),
    status: hasPhysical ? 'Placed' : 'Delivered',
    subtotal,
    shipping,
    total,
    paymentMethod: 'Razorpay (Mock)',
    paymentId: `pay_mock_${suffix}`,
    items: orderItems,
    shippingAddress: hasPhysical ? input.shippingAddress : undefined,
  };

  const existingOrders = readStorage<Order[]>(STORAGE_KEYS.orders, SAMPLE_ORDERS);
  writeStorage(STORAGE_KEYS.orders, [order, ...existingOrders]);

  // Grant download entitlements for digital items in the order
  const digitalItems = input.items.filter((i) => i.type === 'digital');
  if (digitalItems.length > 0) {
    const existingEntitlements = readStorage<Entitlement[]>(
      STORAGE_KEYS.entitlements,
      SAMPLE_ENTITLEMENTS
    );
    const newEntitlements: Entitlement[] = [];
    for (const d of digitalItems) {
      const already = existingEntitlements.some((e) => e.patternId === d.itemId);
      if (!already) {
        newEntitlements.push({
          id: `ent-${Date.now()}-${d.itemId}`,
          patternId: d.itemId,
          patternSlug: d.slug,
          category: d.category ?? 'mens',
          title: d.title,
          formats: d.formats ?? ['PDF'],
          downloadsUsed: 0,
          maxDownloads: 5,
          acquiredAt: order.createdAt,
          source: 'purchased',
        });
      }
    }
    if (newEntitlements.length > 0) {
      writeStorage(STORAGE_KEYS.entitlements, [...newEntitlements, ...existingEntitlements]);
    }
  }

  return order;
}
