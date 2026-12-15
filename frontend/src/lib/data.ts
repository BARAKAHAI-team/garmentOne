import {
  SAMPLE_ADDRESSES,
  SAMPLE_ENTITLEMENTS,
  SAMPLE_JOB_ORDERS,
  SAMPLE_ORDERS,
} from '@/data/account';
import { JOURNAL_POSTS } from '@/data/journal';
import { PATTERN_CATEGORIES, PATTERNS } from '@/data/patterns';
import { PRODUCTS } from '@/data/products';
import type {
  Address,
  BagItem,
  Entitlement,
  JobAttachment,
  JobOrder,
  JobServiceType,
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
import { createClient, isSupabaseConfigured } from './supabase/client';
import {
  mapCategoryRow,
  mapJobOrderRow,
  mapPatternRow,
  mapPostRow,
  mapProductRow,
} from './supabase/mappers';

// Simulated latency for mock layer so loading skeletons and states are observable.
async function simulateLatency(ms = 220): Promise<void> {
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

function applyPatternFilters(source: Pattern[], filters: PatternFilters): Pattern[] {
  let list = [...source];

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

function applyProductFilters(source: Product[], filters: ProductFilters): Product[] {
  let list = [...source];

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

// ---------------------------------------------------------------------------
// Patterns
// ---------------------------------------------------------------------------

export async function getPatternCategories(): Promise<PatternCategory[]> {
  if (typeof window !== 'undefined' && isSupabaseConfigured()) {
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from('pattern_categories')
        .select('*')
        .order('sort_order', { ascending: true });
      if (!error && data && data.length > 0) {
        return data.map((row) => mapCategoryRow(row as Record<string, unknown>));
      }
    } catch {
      // Fallback to static categories
    }
  }
  await simulateLatency(140);
  return PATTERN_CATEGORIES;
}

export async function getPatterns(filters: PatternFilters = {}): Promise<Pattern[]> {
  if (typeof window !== 'undefined' && isSupabaseConfigured()) {
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from('patterns')
        .select('*')
        .eq('status', 'approved')
        .order('created_at', { ascending: false });

      if (!error && data && data.length > 0) {
        const mapped = data.map((row) => mapPatternRow(row as Record<string, unknown>));
        return applyPatternFilters(mapped, filters);
      }
    } catch {
      // Fallback to mock patterns
    }
  }

  await simulateLatency(220);
  return applyPatternFilters(PATTERNS, filters);
}

export async function getPattern(
  slug: string,
  category?: PatternCategorySlug
): Promise<Pattern | null> {
  if (typeof window !== 'undefined' && isSupabaseConfigured()) {
    try {
      const supabase = createClient();
      let query = supabase
        .from('patterns')
        .select('*')
        .eq('slug', slug)
        .eq('status', 'approved');
      if (category) query = query.eq('category_slug', category);

      const { data, error } = await query.maybeSingle();
      if (!error && data) {
        return mapPatternRow(data as Record<string, unknown>);
      }
    } catch {
      // Fallback to mock
    }
  }

  await simulateLatency(200);
  return (
    PATTERNS.find((p) => p.slug === slug && (!category || p.category === category)) ?? null
  );
}

export async function getRelatedPatterns(pattern: Pattern, limit = 3): Promise<Pattern[]> {
  const all = await getPatterns();
  const sameCategory = all.filter(
    (p) => p.id !== pattern.id && p.slug !== pattern.slug && p.category === pattern.category
  );
  const others = all.filter(
    (p) => p.id !== pattern.id && p.slug !== pattern.slug && p.category !== pattern.category
  );
  return [...sameCategory, ...others].slice(0, limit);
}

// TODO(integration): Replace with Express endpoint POST /api/downloads/claim (signed URL from R2/Storage)
export async function claimFreePatternDownload(
  pattern: Pattern
): Promise<{ fileName: string; entitlement: Entitlement }> {
  await simulateLatency(260);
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

export async function getProducts(filters: ProductFilters = {}): Promise<Product[]> {
  if (typeof window !== 'undefined' && isSupabaseConfigured()) {
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from('products')
        .select('*, product_variants(*)')
        .eq('is_active', true)
        .order('created_at', { ascending: false });

      if (!error && data && data.length > 0) {
        const mapped = data.map((row) => mapProductRow(row as Record<string, unknown>));
        return applyProductFilters(mapped, filters);
      }
    } catch {
      // Fallback to mock
    }
  }

  await simulateLatency(220);
  return applyProductFilters(PRODUCTS, filters);
}

export async function getProduct(slug: string): Promise<Product | null> {
  if (typeof window !== 'undefined' && isSupabaseConfigured()) {
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from('products')
        .select('*, product_variants(*)')
        .eq('slug', slug)
        .eq('is_active', true)
        .maybeSingle();

      if (!error && data) {
        return mapProductRow(data as Record<string, unknown>);
      }
    } catch {
      // Fallback to mock
    }
  }

  await simulateLatency(200);
  return PRODUCTS.find((p) => p.slug === slug) ?? null;
}

// ---------------------------------------------------------------------------
// Journal
// ---------------------------------------------------------------------------

export async function getPosts(category?: PostCategory | 'all'): Promise<Post[]> {
  if (typeof window !== 'undefined' && isSupabaseConfigured()) {
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from('posts')
        .select('*')
        .eq('published', true)
        .order('published_at', { ascending: false });

      if (!error && data && data.length > 0) {
        const mapped = data.map((row) => mapPostRow(row as Record<string, unknown>));
        if (!category || category === 'all') return mapped;
        return mapped.filter((p) => p.category === category);
      }
    } catch {
      // Fallback to mock
    }
  }

  await simulateLatency(200);
  if (!category || category === 'all') return JOURNAL_POSTS;
  return JOURNAL_POSTS.filter((p) => p.category === category);
}

export async function getPost(slug: string): Promise<Post | null> {
  if (typeof window !== 'undefined' && isSupabaseConfigured()) {
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from('posts')
        .select('*')
        .eq('slug', slug)
        .eq('published', true)
        .maybeSingle();

      if (!error && data) {
        return mapPostRow(data as Record<string, unknown>);
      }
    } catch {
      // Fallback to mock
    }
  }

  await simulateLatency(200);
  return JOURNAL_POSTS.find((p) => p.slug === slug) ?? null;
}

// ---------------------------------------------------------------------------
// Account: Orders, Entitlements, Addresses, Job Orders
// ---------------------------------------------------------------------------

// TODO(integration): Replace with GET /api/me/orders
export async function getMyOrders(): Promise<Order[]> {
  await simulateLatency(240);
  return readStorage<Order[]>(STORAGE_KEYS.orders, SAMPLE_ORDERS);
}

// TODO(integration): Replace with GET /api/me/orders/:id
export async function getMyOrder(orderIdOrNumber: string): Promise<Order | null> {
  await simulateLatency(200);
  const orders = readStorage<Order[]>(STORAGE_KEYS.orders, SAMPLE_ORDERS);
  return (
    orders.find((o) => o.id === orderIdOrNumber || o.orderNumber === orderIdOrNumber) ?? null
  );
}

// TODO(integration): Replace with GET /api/me/downloads
export async function getMyEntitlements(): Promise<Entitlement[]> {
  await simulateLatency(220);
  return readStorage<Entitlement[]>(STORAGE_KEYS.entitlements, SAMPLE_ENTITLEMENTS);
}

// TODO(integration): Replace with POST /api/me/downloads/:id/url (signed R2 URL)
export async function triggerEntitlementDownload(entitlementId: string): Promise<Entitlement | null> {
  await simulateLatency(250);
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

export async function getMyAddresses(): Promise<Address[]> {
  if (typeof window !== 'undefined' && isSupabaseConfigured()) {
    try {
      const supabase = createClient();
      const { data: userRes } = await supabase.auth.getUser();
      if (userRes.user) {
        const { data, error } = await supabase
          .from('addresses')
          .select('*')
          .eq('user_id', userRes.user.id)
          .order('is_default', { ascending: false });
        if (!error && data) {
          return data.map((row) => ({
            id: String(row.id),
            fullName: String(row.full_name),
            phone: String(row.phone),
            line1: String(row.line1),
            line2: (row.line2 as string | undefined) ?? undefined,
            city: String(row.city),
            state: String(row.state),
            pinCode: String(row.pin_code),
            isDefault: Boolean(row.is_default),
          }));
        }
      }
    } catch {
      // Fallback
    }
  }

  await simulateLatency(200);
  return readStorage<Address[]>(STORAGE_KEYS.addresses, SAMPLE_ADDRESSES);
}

export async function saveAddress(
  input: Omit<Address, 'id'> & { id?: string }
): Promise<Address[]> {
  if (typeof window !== 'undefined' && isSupabaseConfigured()) {
    try {
      const supabase = createClient();
      const { data: userRes } = await supabase.auth.getUser();
      if (userRes.user) {
        const payload = {
          user_id: userRes.user.id,
          full_name: input.fullName,
          phone: input.phone,
          line1: input.line1,
          line2: input.line2 ?? null,
          city: input.city,
          state: input.state,
          pin_code: input.pinCode,
          is_default: Boolean(input.isDefault),
        };
        const { error } = input.id
          ? await supabase.from('addresses').update(payload).eq('id', input.id)
          : await supabase.from('addresses').insert(payload);
        if (!error) {
          return getMyAddresses();
        }
      }
    } catch {
      // Fallback
    }
  }

  await simulateLatency(220);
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

export async function deleteAddress(id: string): Promise<Address[]> {
  if (typeof window !== 'undefined' && isSupabaseConfigured()) {
    try {
      const supabase = createClient();
      const { data: userRes } = await supabase.auth.getUser();
      if (userRes.user) {
        const { error } = await supabase.from('addresses').delete().eq('id', id);
        if (!error) return getMyAddresses();
      }
    } catch {
      // Fallback
    }
  }

  await simulateLatency(200);
  const existing = readStorage<Address[]>(STORAGE_KEYS.addresses, SAMPLE_ADDRESSES);
  const next = existing.filter((a) => a.id !== id);
  if (next.length > 0 && !next.some((a) => a.isDefault)) {
    next[0] = { ...next[0], isDefault: true };
  }
  writeStorage(STORAGE_KEYS.addresses, next);
  return next;
}

export async function setDefaultAddress(id: string): Promise<Address[]> {
  if (typeof window !== 'undefined' && isSupabaseConfigured()) {
    try {
      const supabase = createClient();
      const { data: userRes } = await supabase.auth.getUser();
      if (userRes.user) {
        const { error } = await supabase
          .from('addresses')
          .update({ is_default: true })
          .eq('id', id);
        if (!error) return getMyAddresses();
      }
    } catch {
      // Fallback
    }
  }

  await simulateLatency(200);
  const existing = readStorage<Address[]>(STORAGE_KEYS.addresses, SAMPLE_ADDRESSES);
  const next = existing.map((a) => ({ ...a, isDefault: a.id === id }));
  writeStorage(STORAGE_KEYS.addresses, next);
  return next;
}

export async function getMyJobOrders(): Promise<JobOrder[]> {
  if (typeof window !== 'undefined' && isSupabaseConfigured()) {
    try {
      const supabase = createClient();
      const { data: userRes } = await supabase.auth.getUser();
      if (userRes.user) {
        const { data, error } = await supabase
          .from('job_orders')
          .select('*, job_attachments(*)')
          .eq('user_id', userRes.user.id)
          .order('created_at', { ascending: false });
        if (!error && data) {
          return data.map((row) => mapJobOrderRow(row as Record<string, unknown>));
        }
      }
    } catch {
      // Fallback
    }
  }

  await simulateLatency(220);
  return readStorage<JobOrder[]>(STORAGE_KEYS.jobs, SAMPLE_JOB_ORDERS);
}

export async function getMyJobOrder(idOrNumber: string): Promise<JobOrder | null> {
  if (typeof window !== 'undefined' && isSupabaseConfigured()) {
    try {
      const supabase = createClient();
      const { data: userRes } = await supabase.auth.getUser();
      if (userRes.user) {
        const { data, error } = await supabase
          .from('job_orders')
          .select('*, job_attachments(*)')
          .eq('user_id', userRes.user.id);
        if (!error && data) {
          const found = data
            .map((r) => mapJobOrderRow(r as Record<string, unknown>))
            .find((j) => j.id === idOrNumber || j.jobNumber === idOrNumber);
          if (found) return found;
        }
      }
    } catch {
      // Fallback
    }
  }

  await simulateLatency(200);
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

export async function submitJobOrder(input: CreateJobOrderInput): Promise<JobOrder> {
  const year = new Date().getFullYear();
  const suffix = Math.floor(100000 + Math.random() * 900000);
  const jobNumber = `GO-${year}-${suffix}`;

  if (typeof window !== 'undefined' && isSupabaseConfigured()) {
    try {
      const supabase = createClient();
      const { data: userRes } = await supabase.auth.getUser();
      if (userRes.user) {
        const { data: created, error } = await supabase
          .from('job_orders')
          .insert({
            job_number: jobNumber,
            user_id: userRes.user.id,
            name: input.name,
            phone: input.phone,
            email: input.email,
            service: input.service,
            description: input.description,
            status: 'Submitted',
            notes: 'Enquiry logged. Our technical team will contact you within 1 business day.',
          })
          .select('*, job_attachments(*)')
          .single();

        if (!error && created) {
          if (input.attachments.length > 0) {
            await supabase.from('job_attachments').insert(
              input.attachments.map((att) => ({
                job_order_id: created.id,
                file_name: att.name,
                mime_type: att.mimeType,
                size_bytes: Math.max(1, att.sizeBytes),
                storage_path: `${userRes.user!.id}/${created.id}/${att.name}`,
              }))
            );
          }
          return mapJobOrderRow(created as Record<string, unknown>);
        }
      }
    } catch {
      // Fallback to local mock storage
    }
  }

  await simulateLatency(300);
  const job: JobOrder = {
    id: `job-${Date.now()}`,
    jobNumber,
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
  await simulateLatency(360);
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
