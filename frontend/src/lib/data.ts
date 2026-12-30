import type {
  Address,
  BagItem,
  Entitlement,
  JobAttachment,
  JobOrder,
  JobServiceType,
  Order,
  OrderStatus,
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
import { getBackendApiBase } from './checkout/client';
import { calculateShipping } from './config';
import { createClient, isSupabaseConfigured } from './supabase/client';
import {
  mapCategoryRow,
  mapEntitlementRow,
  mapJobOrderRow,
  mapOrderRow,
  mapPatternRow,
  mapPostRow,
  mapProductRow,
} from './supabase/mappers';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isUuid(value: string | undefined): value is string {
  return Boolean(value && UUID_REGEX.test(value));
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

async function getSignedPatternFileUrl(
  patternId: string
): Promise<{ fileName?: string; downloadUrl?: string }> {
  if (typeof window === 'undefined' || !isSupabaseConfigured()) return {};
  const supabase = createClient();
  const { data: fileRow } = await supabase
    .from('pattern_files')
    .select('file_name, storage_bucket, storage_path')
    .eq('pattern_id', patternId)
    .limit(1)
    .maybeSingle();

  if (!fileRow?.storage_path) return {};
  const { data: signed } = await supabase.storage
    .from(String(fileRow.storage_bucket ?? 'pattern-files'))
    .createSignedUrl(String(fileRow.storage_path), 120);

  return {
    fileName: String(fileRow.file_name ?? ''),
    downloadUrl: signed?.signedUrl,
  };
}

// ---------------------------------------------------------------------------
// Patterns
// ---------------------------------------------------------------------------

export async function getPatternCategories(): Promise<PatternCategory[]> {
  if (typeof window === 'undefined' || !isSupabaseConfigured()) return [];

  const supabase = createClient();
  const { data, error } = await supabase
    .from('pattern_categories')
    .select('*')
    .order('sort_order', { ascending: true });

  if (error || !data) return [];
  return data.map((row) => mapCategoryRow(row as Record<string, unknown>));
}

export async function getPatterns(filters: PatternFilters = {}): Promise<Pattern[]> {
  if (typeof window === 'undefined' || !isSupabaseConfigured()) return [];

  const supabase = createClient();
  const { data, error } = await supabase
    .from('patterns')
    .select('*')
    .eq('status', 'approved')
    .order('created_at', { ascending: false });

  if (error || !data) return [];
  return applyPatternFilters(
    data.map((r) => mapPatternRow(r as Record<string, unknown>)),
    filters
  );
}

export async function getPattern(
  slug: string,
  category?: PatternCategorySlug
): Promise<Pattern | null> {
  if (typeof window === 'undefined' || !isSupabaseConfigured()) return null;

  const supabase = createClient();
  let query = supabase
    .from('patterns')
    .select('*')
    .eq('slug', slug)
    .eq('status', 'approved');
  if (category) query = query.eq('category_slug', category);

  const { data, error } = await query.maybeSingle();
  if (error || !data) return null;
  return mapPatternRow(data as Record<string, unknown>);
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

export interface DownloadableFileLink {
  id: string;
  fileName: string;
  format: string;
  sizeBytes: number;
  downloadUrl: string;
  expiresInSeconds: number;
}

export async function claimFreePatternDownload(
  pattern: Pattern
): Promise<{
  fileName: string;
  entitlement: Entitlement;
  downloadUrl?: string;
  files?: DownloadableFileLink[];
}> {
  if (!isSupabaseConfigured()) {
    throw new Error('Supabase is not configured.');
  }

  const supabase = createClient();
  const { data: sessionData } = await supabase.auth.getSession();
  const accessToken = sessionData.session?.access_token;
  const backendBase = getBackendApiBase();
  if (backendBase && accessToken) {
    try {
      const res = await fetch(`${backendBase}/downloads/free/${encodeURIComponent(pattern.id)}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({ format: pattern.formats[0] ?? 'PDF' }),
      });
      if (res.ok) {
        return (await res.json()) as {
          fileName: string;
          entitlement: Entitlement;
          downloadUrl?: string;
        };
      }
      if (res.status >= 400 && res.status < 500) {
        const errBody = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(errBody.error ?? 'Could not claim pattern download.');
      }
    } catch (err) {
      if (err instanceof Error && !/fetch/i.test(err.message)) {
        throw err;
      }
    }
  }

  const { data: authData } = await supabase.auth.getUser();
  const user = authData.user;
  if (!user) {
    throw new Error('Sign in required to download patterns.');
  }

  const { data: existing } = await supabase
    .from('entitlements')
    .select('*, patterns(slug, category_slug, title, formats)')
    .eq('user_id', user.id)
    .eq('pattern_id', pattern.id)
    .maybeSingle();

  let savedRow: Record<string, unknown> | null = existing as Record<string, unknown> | null;

  if (savedRow) {
    const used = Number(savedRow.downloads_used ?? 0);
    const max = Number(savedRow.max_downloads ?? 5);
    const nextUsed = Math.min(max, used + 1);
    const { data: updated, error } = await supabase
      .from('entitlements')
      .update({ downloads_used: nextUsed })
      .eq('id', String(savedRow.id))
      .select('*, patterns(slug, category_slug, title, formats)')
      .single();
    if (error || !updated) throw new Error(error?.message ?? 'Could not update download count.');
    savedRow = updated as Record<string, unknown>;
  } else {
    const { data: inserted, error } = await supabase
      .from('entitlements')
      .insert({
        user_id: user.id,
        pattern_id: pattern.id,
        source: 'free',
        downloads_used: 1,
        max_downloads: 5,
      })
      .select('*, patterns(slug, category_slug, title, formats)')
      .single();
    if (error || !inserted) throw new Error(error?.message ?? 'Could not record pattern download.');
    savedRow = inserted as Record<string, unknown>;
  }

  const entitlement = mapEntitlementRow(savedRow);
  await supabase.from('download_logs').insert({
    entitlement_id: entitlement.id,
    user_id: user.id,
    format: pattern.formats[0] ?? 'PDF',
  });

  const signed = await getSignedPatternFileUrl(pattern.id);
  return {
    fileName: signed.fileName || `${pattern.slug}.${pattern.formats[0]?.toLowerCase() ?? 'pdf'}`,
    entitlement,
    downloadUrl: signed.downloadUrl,
  };
}

// ---------------------------------------------------------------------------
// Shop / Products
// ---------------------------------------------------------------------------

export async function getProducts(filters: ProductFilters = {}): Promise<Product[]> {
  if (typeof window === 'undefined' || !isSupabaseConfigured()) return [];

  const supabase = createClient();
  const { data, error } = await supabase
    .from('products')
    .select('*, product_variants(*)')
    .eq('is_active', true)
    .order('created_at', { ascending: false });

  if (error || !data) return [];
  return applyProductFilters(
    data.map((r) => mapProductRow(r as Record<string, unknown>)),
    filters
  );
}

export async function getProduct(slug: string): Promise<Product | null> {
  if (typeof window === 'undefined' || !isSupabaseConfigured()) return null;

  const supabase = createClient();
  const { data, error } = await supabase
    .from('products')
    .select('*, product_variants(*)')
    .eq('slug', slug)
    .eq('is_active', true)
    .maybeSingle();

  if (error || !data) return null;
  return mapProductRow(data as Record<string, unknown>);
}

// ---------------------------------------------------------------------------
// Journal
// ---------------------------------------------------------------------------

export async function getPosts(category?: PostCategory | 'all'): Promise<Post[]> {
  if (typeof window === 'undefined' || !isSupabaseConfigured()) return [];

  const supabase = createClient();
  const { data, error } = await supabase
    .from('posts')
    .select('*')
    .eq('published', true)
    .order('published_at', { ascending: false });

  if (error || !data) return [];
  const mapped = data.map((r) => mapPostRow(r as Record<string, unknown>));
  if (!category || category === 'all') return mapped;
  return mapped.filter((p) => p.category === category);
}

export async function getPost(slug: string): Promise<Post | null> {
  if (typeof window === 'undefined' || !isSupabaseConfigured()) return null;

  const supabase = createClient();
  const { data, error } = await supabase
    .from('posts')
    .select('*')
    .eq('slug', slug)
    .eq('published', true)
    .maybeSingle();

  if (error || !data) return null;
  return mapPostRow(data as Record<string, unknown>);
}

// ---------------------------------------------------------------------------
// Account: Orders, Entitlements, Addresses, Job Orders
// ---------------------------------------------------------------------------

export function savePreviewOrder(
  input: CreateCheckoutOrderInput & {
    orderNumber?: string;
    paymentMethod?: string;
    paymentId?: string;
  }
): Order {
  const subtotal = input.items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const physicalSubtotal = input.items
    .filter((item) => item.type === 'physical' || item.type === 'print_addon')
    .reduce((sum, item) => sum + item.price * item.quantity, 0);
  const shipping = calculateShipping(physicalSubtotal);
  const total = subtotal + shipping;
  const year = new Date().getFullYear();
  const suffix = Math.floor(100000 + Math.random() * 900000);
  const order: Order = {
    id: `preview-${suffix}`,
    orderNumber: input.orderNumber ?? `GO-${year}-${suffix}`,
    createdAt: new Date().toISOString(),
    status: 'Placed',
    subtotal,
    shipping,
    total,
    paymentMethod: input.paymentMethod ?? 'Razorpay',
    paymentId: input.paymentId ?? `pay_preview_${suffix}`,
    shippingAddress: physicalSubtotal > 0 ? input.shippingAddress : undefined,
    items: input.items.map((item, idx) => ({
      id: `preview-item-${suffix}-${idx}`,
      type: item.type,
      itemId: item.itemId,
      title: item.title,
      slug: item.slug,
      variantLabel: item.variantLabel,
      formats: item.formats,
      price: item.price,
      quantity: item.quantity,
    })),
  };
  try {
    const key = 'g1_preview_orders_v1';
    const raw = window.localStorage.getItem(key);
    const prev = raw ? (JSON.parse(raw) as Order[]) : [];
    window.localStorage.setItem(key, JSON.stringify([order, ...prev].slice(0, 20)));
  } catch {
    // ignore storage quota errors
  }
  return order;
}

function getLocalPreviewOrders(): Order[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem('g1_preview_orders_v1');
    return raw ? (JSON.parse(raw) as Order[]) : [];
  } catch {
    return [];
  }
}

export async function getMyOrders(): Promise<Order[]> {
  const localOrders = getLocalPreviewOrders();
  if (typeof window === 'undefined' || !isSupabaseConfigured()) return localOrders;

  const supabase = createClient();
  const { data: authData } = await supabase.auth.getUser();
  if (!authData.user) return localOrders;

  const { data, error } = await supabase
    .from('orders')
    .select('*, order_items(*), shipments(*)')
    .eq('user_id', authData.user.id)
    .order('created_at', { ascending: false });

  if (error || !data) return localOrders;
  const dbOrders = data.map((row) => mapOrderRow(row as Record<string, unknown>));
  return dbOrders.length > 0 ? dbOrders : localOrders;
}

export async function getMyOrder(orderIdOrNumber: string): Promise<Order | null> {
  if (typeof window === 'undefined') return null;

  const orders = await getMyOrders();
  return (
    orders.find((o) => o.id === orderIdOrNumber || o.orderNumber === orderIdOrNumber) ?? null
  );
}

export async function getMyEntitlements(): Promise<Entitlement[]> {
  if (typeof window === 'undefined' || !isSupabaseConfigured()) return [];

  const supabase = createClient();
  const { data: authData } = await supabase.auth.getUser();
  if (!authData.user) return [];

  const { data, error } = await supabase
    .from('entitlements')
    .select('*, patterns(slug, category_slug, title, formats)')
    .eq('user_id', authData.user.id)
    .order('acquired_at', { ascending: false });

  if (error || !data) return [];
  return data.map((row) => mapEntitlementRow(row as Record<string, unknown>));
}

export async function triggerEntitlementDownload(
  entitlementId: string
): Promise<
  | (Entitlement & {
      fileName?: string;
      downloadUrl?: string;
      files?: DownloadableFileLink[];
    })
  | null
> {
  if (typeof window === 'undefined' || !isSupabaseConfigured()) return null;

  const supabase = createClient();
  const { data: sessionData } = await supabase.auth.getSession();
  const accessToken = sessionData.session?.access_token;
  const backendBase = getBackendApiBase();
  if (backendBase && accessToken) {
    try {
      const res = await fetch(
        `${backendBase}/downloads/entitlement/${encodeURIComponent(entitlementId)}`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${accessToken}`,
          },
        }
      );
      if (res.ok) {
        return (await res.json()) as Entitlement & {
          fileName?: string;
          downloadUrl?: string;
          files?: DownloadableFileLink[];
        };
      }
      if (res.status >= 400 && res.status < 500) {
        return null;
      }
    } catch {
      // Fall back to direct Supabase flow if backend is unreachable
    }
  }

  const { data: authData } = await supabase.auth.getUser();
  const user = authData.user;
  if (!user) return null;

  const { data: target, error: fetchErr } = await supabase
    .from('entitlements')
    .select('*, patterns(slug, category_slug, title, formats)')
    .eq('id', entitlementId)
    .eq('user_id', user.id)
    .maybeSingle();

  if (fetchErr || !target) return null;

  const used = Number(target.downloads_used ?? 0);
  const max = Number(target.max_downloads ?? 5);
  if (used >= max) return null;

  const { data: updated, error: updErr } = await supabase
    .from('entitlements')
    .update({ downloads_used: used + 1 })
    .eq('id', entitlementId)
    .eq('user_id', user.id)
    .select('*, patterns(slug, category_slug, title, formats)')
    .single();

  if (updErr || !updated) return null;

  const mapped = mapEntitlementRow(updated as Record<string, unknown>);
  await supabase.from('download_logs').insert({
    entitlement_id: mapped.id,
    user_id: user.id,
    format: mapped.formats[0] ?? 'PDF',
  });

  const signed = await getSignedPatternFileUrl(mapped.patternId);
  return {
    ...mapped,
    downloadUrl: signed.downloadUrl,
  };
}

export interface EmailDownloadLinkResponse {
  ok: boolean;
  sentTo: string;
  expiresInSeconds: number;
  fileCount: number;
  downloadsUsed?: number;
  maxDownloads?: number;
}

export async function requestDownloadLinkEmail(params: {
  entitlementId?: string;
  orderNumber?: string;
  slug?: string;
}): Promise<EmailDownloadLinkResponse> {
  const backendBase = getBackendApiBase();
  if (!backendBase || !isSupabaseConfigured()) {
    throw new Error('Email link service is not configured right now.');
  }

  const supabase = createClient();
  const { data: sessionData } = await supabase.auth.getSession();
  const accessToken = sessionData.session?.access_token;
  if (!accessToken) {
    throw new Error('Please sign in to email your download link.');
  }

  const res = await fetch(`${backendBase}/downloads/email-link`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify(params),
  });

  const data = (await res.json().catch(() => null)) as
    | (EmailDownloadLinkResponse & { error?: string })
    | null;

  if (!res.ok || !data?.ok) {
    throw new Error(data?.error ?? 'Could not email download link. Please try again.');
  }

  return data;
}

export async function getMyAddresses(): Promise<Address[]> {
  if (typeof window === 'undefined' || !isSupabaseConfigured()) return [];

  const supabase = createClient();
  const { data: authData } = await supabase.auth.getUser();
  if (!authData.user) return [];

  const { data, error } = await supabase
    .from('addresses')
    .select('*')
    .eq('user_id', authData.user.id)
    .order('is_default', { ascending: false });

  if (error || !data) return [];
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

export async function saveAddress(
  input: Omit<Address, 'id'> & { id?: string }
): Promise<Address[]> {
  if (!isSupabaseConfigured()) {
    throw new Error('Supabase is not configured.');
  }

  const supabase = createClient();
  const { data: authData } = await supabase.auth.getUser();
  if (!authData.user) {
    throw new Error('Sign in required to save an address.');
  }

  const payload = {
    user_id: authData.user.id,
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
    ? await supabase
        .from('addresses')
        .update(payload)
        .eq('id', input.id)
        .eq('user_id', authData.user.id)
    : await supabase.from('addresses').insert(payload);

  if (error) throw new Error(error.message);
  return getMyAddresses();
}

export async function deleteAddress(id: string): Promise<Address[]> {
  if (!isSupabaseConfigured()) return [];

  const supabase = createClient();
  const { data: authData } = await supabase.auth.getUser();
  if (!authData.user) return [];

  const { error } = await supabase
    .from('addresses')
    .delete()
    .eq('id', id)
    .eq('user_id', authData.user.id);

  if (error) throw new Error(error.message);
  return getMyAddresses();
}

export async function setDefaultAddress(id: string): Promise<Address[]> {
  if (!isSupabaseConfigured()) return [];

  const supabase = createClient();
  const { data: authData } = await supabase.auth.getUser();
  if (!authData.user) return [];

  const { error } = await supabase
    .from('addresses')
    .update({ is_default: true })
    .eq('id', id)
    .eq('user_id', authData.user.id);

  if (error) throw new Error(error.message);
  return getMyAddresses();
}

export async function getMyJobOrders(): Promise<JobOrder[]> {
  if (typeof window === 'undefined' || !isSupabaseConfigured()) return [];

  const supabase = createClient();
  const { data: authData } = await supabase.auth.getUser();
  if (!authData.user) return [];

  const { data, error } = await supabase
    .from('job_orders')
    .select('*, job_attachments(*)')
    .eq('user_id', authData.user.id)
    .order('created_at', { ascending: false });

  if (error || !data) return [];
  return data.map((row) => mapJobOrderRow(row as Record<string, unknown>));
}

export async function getMyJobOrder(idOrNumber: string): Promise<JobOrder | null> {
  const jobs = await getMyJobOrders();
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

export async function submitJobOrder(
  input: CreateJobOrderInput & { files?: File[] }
): Promise<JobOrder> {
  if (!isSupabaseConfigured()) {
    throw new Error('Supabase is not configured.');
  }

  const supabase = createClient();
  const { data: sessionData } = await supabase.auth.getSession();
  const accessToken = sessionData.session?.access_token;
  const backendBase = getBackendApiBase();
  if (backendBase && accessToken) {
    try {
      const formData = new FormData();
      formData.append('name', input.name);
      formData.append('phone', input.phone);
      formData.append('email', input.email);
      formData.append('service', input.service);
      formData.append('description', input.description);
      for (const file of input.files ?? []) {
        formData.append('files', file);
      }

      const res = await fetch(`${backendBase}/jobs`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
        body: formData,
      });
      if (res.ok) {
        const json = (await res.json()) as { data: JobOrder };
        return json.data;
      }
      if (res.status >= 400 && res.status < 500) {
        const errBody = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(errBody.error ?? 'Could not submit job order.');
      }
    } catch (err) {
      if (err instanceof Error && !/fetch/i.test(err.message)) {
        throw err;
      }
    }
  }

  const { data: authData } = await supabase.auth.getUser();
  const user = authData.user;
  if (!user) {
    throw new Error('Sign in required to submit a job order.');
  }

  const year = new Date().getFullYear();
  const suffix = Math.floor(100000 + Math.random() * 900000);
  const jobNumber = `GO-${year}-${suffix}`;

  const { data: created, error } = await supabase
    .from('job_orders')
    .insert({
      job_number: jobNumber,
      user_id: user.id,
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

  if (error || !created) {
    throw new Error(error?.message ?? 'Could not submit job order.');
  }

  if (input.attachments.length > 0) {
    const { error: attErr } = await supabase.from('job_attachments').insert(
      input.attachments.map((att) => ({
        job_order_id: created.id,
        file_name: att.name,
        mime_type: att.mimeType,
        size_bytes: Math.max(1, att.sizeBytes),
        storage_path: `${user.id}/${created.id}/${att.name}`,
      }))
    );
    if (attErr) throw new Error(attErr.message);

    const { data: refreshed } = await supabase
      .from('job_orders')
      .select('*, job_attachments(*)')
      .eq('id', created.id)
      .single();
    if (refreshed) return mapJobOrderRow(refreshed as Record<string, unknown>);
  }

  return mapJobOrderRow(created as Record<string, unknown>);
}

// ---------------------------------------------------------------------------
// Checkout / Orders
// ---------------------------------------------------------------------------

export interface CreateCheckoutOrderInput {
  user: User;
  contact: { name: string; phone: string; email: string };
  items: BagItem[];
  shippingAddress?: Address;
}

// TODO(integration): Wire Razorpay server verification via Express /api/checkout in production.
export async function createCheckoutOrder(input: CreateCheckoutOrderInput): Promise<Order> {
  if (!isSupabaseConfigured()) {
    throw new Error('Supabase is not configured.');
  }

  const supabase = createClient();
  const { data: authData } = await supabase.auth.getUser();
  const authUser = authData.user;
  if (!authUser) {
    throw new Error('Sign in required to place an order.');
  }

  const subtotal = input.items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const physicalSubtotal = input.items
    .filter((item) => item.type === 'physical' || item.type === 'print_addon')
    .reduce((sum, item) => sum + item.price * item.quantity, 0);
  const shipping = calculateShipping(physicalSubtotal);
  const total = subtotal + shipping;

  const year = new Date().getFullYear();
  const suffix = Math.floor(100000 + Math.random() * 900000);
  const orderNumber = `GO-${year}-${suffix}`;
  const hasPhysical = physicalSubtotal > 0;
  const status: OrderStatus = 'Placed';

  const { data: insertedOrder, error: orderErr } = await supabase
    .from('orders')
    .insert({
      order_number: orderNumber,
      user_id: authUser.id,
      status,
      payment_status: 'paid',
      subtotal_inr: subtotal,
      shipping_inr: shipping,
      total_inr: total,
      payment_method: 'Razorpay',
      razorpay_payment_id: `pay_${suffix}`,
      contact_name: input.contact.name,
      contact_phone: input.contact.phone,
      contact_email: input.contact.email,
      shipping_address: hasPhysical ? (input.shippingAddress ?? null) : null,
    })
    .select()
    .single();

  if (orderErr || !insertedOrder) {
    throw new Error(orderErr?.message ?? 'Could not create order.');
  }

  const itemPayloads = input.items.map((item) => ({
    order_id: insertedOrder.id,
    item_type: item.type,
    pattern_id: item.type !== 'physical' && isUuid(item.itemId) ? item.itemId : null,
    product_id: item.type === 'physical' && isUuid(item.itemId) ? item.itemId : null,
    variant_id: item.type === 'physical' && isUuid(item.variantId) ? item.variantId : null,
    title: item.title,
    slug: item.slug,
    variant_label: item.variantLabel ?? null,
    formats: item.formats ?? null,
    unit_price_inr: item.price,
    quantity: item.quantity,
  }));

  const { error: itemsErr } = await supabase.from('order_items').insert(itemPayloads);
  if (itemsErr) throw new Error(itemsErr.message);

  const digitalItems = input.items.filter((i) => i.type === 'digital' && isUuid(i.itemId));
  for (const d of digitalItems) {
    await supabase.from('entitlements').upsert(
      {
        user_id: authUser.id,
        pattern_id: d.itemId,
        order_id: insertedOrder.id,
        source: 'purchased',
        max_downloads: 5,
      },
      { onConflict: 'user_id,pattern_id', ignoreDuplicates: true }
    );
  }

  const { data: fullOrder } = await supabase
    .from('orders')
    .select('*, order_items(*), shipments(*)')
    .eq('id', insertedOrder.id)
    .single();

  return mapOrderRow((fullOrder ?? insertedOrder) as Record<string, unknown>);
}
