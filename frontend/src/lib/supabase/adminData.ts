import { createClient, isSupabaseConfigured } from './client';
import {
  mapJobOrderRow,
  mapOrderRow,
  mapPatternFileRow,
  mapPatternRow,
  mapPostRow,
  mapProductRow,
} from './mappers';
import type {
  GarmentIllustrationType,
  JobOrder,
  JobOrderStatus,
  Order,
  OrderStatus,
  Pattern,
  PatternCategorySlug,
  PatternFileRecord,
  PatternFormat,
  Post,
  PostCategory,
  Product,
  ProductCategorySlug,
  SizeChart,
} from '@/types';

function sanitizeFileName(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, '-').toLowerCase();
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

// -----------------------------------------------------------------------------
// Storage uploads
// -----------------------------------------------------------------------------

export async function uploadPublicAsset(
  file: File,
  folder: 'patterns' | 'products' | 'posts',
  slug: string
): Promise<string> {
  const supabase = createClient();
  const safeName = sanitizeFileName(file.name);
  const path = `${folder}/${slug || 'item'}-${Date.now()}-${safeName}`;

  const { error } = await supabase.storage.from('public-assets').upload(path, file, {
    cacheControl: '3600',
    upsert: true,
  });

  if (error) {
    throw new Error(`Image upload failed: ${error.message}`);
  }

  const { data } = supabase.storage.from('public-assets').getPublicUrl(path);
  return data.publicUrl;
}

export async function uploadPrivatePatternFile(
  patternId: string,
  format: PatternFormat,
  file: File
): Promise<PatternFileRecord> {
  const supabase = createClient();
  const safeName = sanitizeFileName(file.name);
  const storagePath = `${patternId}/${format.toLowerCase()}/${Date.now()}-${safeName}`;

  const { error: uploadError } = await supabase.storage
    .from('pattern-files')
    .upload(storagePath, file, { upsert: true });

  if (uploadError) {
    throw new Error(`Pattern file upload failed: ${uploadError.message}`);
  }

  const { data, error: dbError } = await supabase
    .from('pattern_files')
    .upsert(
      {
        pattern_id: patternId,
        format,
        file_name: file.name,
        storage_bucket: 'pattern-files',
        storage_path: storagePath,
        size_bytes: file.size,
      },
      { onConflict: 'pattern_id,format' }
    )
    .select()
    .single();

  if (dbError || !data) {
    throw new Error(dbError?.message ?? 'Could not save pattern file metadata');
  }

  return mapPatternFileRow(data as Record<string, unknown>);
}

export async function getPatternFiles(patternId: string): Promise<PatternFileRecord[]> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from('pattern_files')
    .select('*')
    .eq('pattern_id', patternId)
    .order('format');

  if (error) throw new Error(error.message);
  return (data ?? []).map((row) => mapPatternFileRow(row as Record<string, unknown>));
}

export async function deletePatternFile(fileId: string, storagePath: string): Promise<void> {
  const supabase = createClient();
  await supabase.storage.from('pattern-files').remove([storagePath]);
  const { error } = await supabase.from('pattern_files').delete().eq('id', fileId);
  if (error) throw new Error(error.message);
}

export async function getAdminSignedUrl(
  bucket: 'pattern-files' | 'job-attachments',
  path: string
): Promise<string> {
  const supabase = createClient();
  const { data, error } = await supabase.storage.from(bucket).createSignedUrl(path, 120);
  if (error || !data?.signedUrl) {
    throw new Error(error?.message ?? 'Could not create signed download URL');
  }
  return data.signedUrl;
}

// -----------------------------------------------------------------------------
// Dashboard stats & starter catalog import
// -----------------------------------------------------------------------------

export interface AdminDashboardStats {
  patternsCount: number;
  productsCount: number;
  postsCount: number;
  ordersCount: number;
  jobsCount: number;
  recentOrders: Order[];
  recentJobs: JobOrder[];
  schemaReady: boolean;
  schemaError?: string;
}

export async function getAdminDashboardStats(): Promise<AdminDashboardStats> {
  if (!isSupabaseConfigured()) {
    return {
      patternsCount: 0,
      productsCount: 0,
      postsCount: 0,
      ordersCount: 0,
      jobsCount: 0,
      recentOrders: [],
      recentJobs: [],
      schemaReady: false,
      schemaError: 'Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY.',
    };
  }

  const supabase = createClient();
  const [patternsRes, productsRes, postsRes, ordersRes, jobsRes] = await Promise.all([
    supabase.from('patterns').select('id', { count: 'exact', head: true }),
    supabase.from('products').select('id', { count: 'exact', head: true }),
    supabase.from('posts').select('id', { count: 'exact', head: true }),
    supabase
      .from('orders')
      .select('*, order_items(*), shipments(*)', { count: 'exact' })
      .order('created_at', { ascending: false })
      .limit(5),
    supabase
      .from('job_orders')
      .select('*, job_attachments(*)', { count: 'exact' })
      .order('created_at', { ascending: false })
      .limit(5),
  ]);

  const firstError = patternsRes.error || productsRes.error || postsRes.error;
  if (firstError) {
    return {
      patternsCount: 0,
      productsCount: 0,
      postsCount: 0,
      ordersCount: 0,
      jobsCount: 0,
      recentOrders: [],
      recentJobs: [],
      schemaReady: false,
      schemaError: `${firstError.code ? `[${firstError.code}] ` : ''}${firstError.message}`,
    };
  }

  return {
    patternsCount: patternsRes.count ?? 0,
    productsCount: productsRes.count ?? 0,
    postsCount: postsRes.count ?? 0,
    ordersCount: ordersRes.count ?? 0,
    jobsCount: jobsRes.count ?? 0,
    recentOrders: (ordersRes.data ?? []).map((r) => mapOrderRow(r as Record<string, unknown>)),
    recentJobs: (jobsRes.data ?? []).map((r) => mapJobOrderRow(r as Record<string, unknown>)),
    schemaReady: true,
  };
}

// -----------------------------------------------------------------------------
// Admin CRUD: Patterns
// -----------------------------------------------------------------------------

export interface AdminPatternRow extends Pattern {
  status: 'pending' | 'approved' | 'rejected';
}

export interface SavePatternInput {
  id?: string;
  slug: string;
  title: string;
  category: PatternCategorySlug;
  shortDescription: string;
  description: string;
  formats: PatternFormat[];
  isFree: boolean;
  price: number;
  hasPrintOption: boolean;
  printPrice?: number;
  includedItems: string[];
  sizesCovered: string;
  seamAllowanceNote: string;
  licenseTerms: string;
  illustration: GarmentIllustrationType;
  imageUrl: string | null;
  featured: boolean;
  status: 'pending' | 'approved' | 'rejected';
}

export async function adminGetPatterns(): Promise<AdminPatternRow[]> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from('patterns')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) throw new Error(error.message);
  return (data ?? []).map((row) => ({
    ...mapPatternRow(row as Record<string, unknown>),
    status: (row.status as AdminPatternRow['status']) ?? 'approved',
  }));
}

export async function adminSavePattern(input: SavePatternInput): Promise<AdminPatternRow> {
  const supabase = createClient();
  const payload = {
    slug: input.slug,
    title: input.title,
    category_slug: input.category,
    short_description: input.shortDescription,
    description: input.description,
    formats: input.formats,
    is_free: input.isFree,
    price_inr: input.isFree ? 0 : input.price,
    has_print_option: !input.isFree && input.hasPrintOption,
    print_price_inr: !input.isFree && input.hasPrintOption ? (input.printPrice ?? null) : null,
    included_items: input.includedItems,
    sizes_covered: input.sizesCovered,
    seam_allowance_note: input.seamAllowanceNote,
    license_terms: input.licenseTerms,
    illustration: input.illustration,
    image_url: input.imageUrl,
    gallery_urls: input.imageUrl ? [input.imageUrl] : [],
    featured: input.featured,
    status: input.status,
  };

  const query = input.id
    ? supabase.from('patterns').update(payload).eq('id', input.id)
    : supabase.from('patterns').insert(payload);

  const { data, error } = await query.select().single();
  if (error || !data) throw new Error(error?.message ?? 'Could not save pattern');

  return {
    ...mapPatternRow(data as Record<string, unknown>),
    status: (data.status as AdminPatternRow['status']) ?? 'approved',
  };
}

export async function adminDeletePattern(id: string): Promise<void> {
  const supabase = createClient();
  const { error } = await supabase.from('patterns').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

// -----------------------------------------------------------------------------
// Admin CRUD: Products & Variants
// -----------------------------------------------------------------------------

export interface AdminProductRow extends Product {
  isActive: boolean;
}

export interface SaveProductInput {
  id?: string;
  slug: string;
  name: string;
  category: ProductCategorySlug;
  categoryLabel: string;
  shortDescription: string;
  description: string;
  fabricDetails: string;
  fitDetails: string;
  careInstructions: string;
  price: number;
  illustration: GarmentIllustrationType;
  imageUrl: string | null;
  sizeChart: SizeChart;
  featured: boolean;
  isActive: boolean;
  variants: Array<{
    id?: string;
    size: string;
    color: string;
    colorHex: string;
    stock: number;
    sku?: string;
  }>;
}

export async function adminGetProducts(): Promise<AdminProductRow[]> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from('products')
    .select('*, product_variants(*)')
    .order('created_at', { ascending: false });

  if (error) throw new Error(error.message);
  return (data ?? []).map((row) => ({
    ...mapProductRow(row as Record<string, unknown>),
    isActive: Boolean(row.is_active),
  }));
}

export async function adminSaveProduct(input: SaveProductInput): Promise<AdminProductRow> {
  const supabase = createClient();
  const payload = {
    slug: input.slug,
    name: input.name,
    category: input.category,
    category_label: input.categoryLabel,
    short_description: input.shortDescription,
    description: input.description,
    fabric_details: input.fabricDetails,
    fit_details: input.fitDetails,
    care_instructions: input.careInstructions,
    price_inr: input.price,
    illustration: input.illustration,
    image_url: input.imageUrl,
    gallery_urls: input.imageUrl ? [input.imageUrl] : [],
    size_chart: input.sizeChart,
    featured: input.featured,
    is_active: input.isActive,
  };

  const query = input.id
    ? supabase.from('products').update(payload).eq('id', input.id)
    : supabase.from('products').insert(payload);

  const { data: savedProd, error: prodErr } = await query.select().single();
  if (prodErr || !savedProd) throw new Error(prodErr?.message ?? 'Could not save product');

  // Replace variants for this product cleanly
  const { error: delVarErr } = await supabase
    .from('product_variants')
    .delete()
    .eq('product_id', savedProd.id);
  if (delVarErr) throw new Error(delVarErr.message);

  if (input.variants.length > 0) {
    const { error: insVarErr } = await supabase.from('product_variants').insert(
      input.variants.map((v) => ({
        product_id: savedProd.id,
        size: v.size.trim(),
        color: v.color.trim(),
        color_token: v.colorHex,
        stock: Math.max(0, v.stock),
        sku: v.sku?.trim() || null,
      }))
    );
    if (insVarErr) throw new Error(insVarErr.message);
  }

  const { data: full, error: fullErr } = await supabase
    .from('products')
    .select('*, product_variants(*)')
    .eq('id', savedProd.id)
    .single();
  if (fullErr || !full) throw new Error(fullErr?.message ?? 'Could not reload product');

  return {
    ...mapProductRow(full as Record<string, unknown>),
    isActive: Boolean(full.is_active),
  };
}

export async function adminDeleteProduct(id: string): Promise<void> {
  const supabase = createClient();
  const { error } = await supabase.from('products').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

// -----------------------------------------------------------------------------
// Admin CRUD: Journal / News / Blogs
// -----------------------------------------------------------------------------

export interface AdminPostRow extends Post {
  published: boolean;
}

export interface SavePostInput {
  id?: string;
  slug: string;
  title: string;
  excerpt: string;
  category: PostCategory;
  author: string;
  readTimeMinutes: number;
  illustration: GarmentIllustrationType;
  imageUrl: string | null;
  featured: boolean;
  published: boolean;
  publishedAt: string;
  body: Post['body'];
}

export async function adminGetPosts(): Promise<AdminPostRow[]> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from('posts')
    .select('*')
    .order('published_at', { ascending: false });

  if (error) throw new Error(error.message);
  return (data ?? []).map((row) => ({
    ...mapPostRow(row as Record<string, unknown>),
    published: Boolean(row.published),
  }));
}

export async function adminSavePost(input: SavePostInput): Promise<AdminPostRow> {
  const supabase = createClient();
  const payload = {
    slug: input.slug,
    title: input.title,
    excerpt: input.excerpt,
    category: input.category,
    author: input.author,
    read_time_minutes: input.readTimeMinutes,
    illustration: input.illustration,
    image_url: input.imageUrl,
    body: input.body,
    featured: input.featured,
    published: input.published,
    published_at: new Date(input.publishedAt || Date.now()).toISOString(),
  };

  const query = input.id
    ? supabase.from('posts').update(payload).eq('id', input.id)
    : supabase.from('posts').insert(payload);

  const { data, error } = await query.select().single();
  if (error || !data) throw new Error(error?.message ?? 'Could not save article');

  return {
    ...mapPostRow(data as Record<string, unknown>),
    published: Boolean(data.published),
  };
}

export async function adminDeletePost(id: string): Promise<void> {
  const supabase = createClient();
  const { error } = await supabase.from('posts').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

// -----------------------------------------------------------------------------
// Admin Orders & Custom Job Orders
// -----------------------------------------------------------------------------

export async function adminGetOrders(): Promise<Order[]> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from('orders')
    .select('*, order_items(*), shipments(*)')
    .order('created_at', { ascending: false });

  if (error) throw new Error(error.message);
  return (data ?? []).map((row) => mapOrderRow(row as Record<string, unknown>));
}

export async function adminUpdateOrderStatus(
  orderId: string,
  status: OrderStatus,
  shipment?: { carrier: string; trackingNumber: string; trackingUrl?: string }
): Promise<void> {
  const supabase = createClient();
  const { error } = await supabase.from('orders').update({ status }).eq('id', orderId);
  if (error) throw new Error(error.message);

  if (shipment && shipment.trackingNumber.trim()) {
    const { error: shipErr } = await supabase.from('shipments').upsert(
      {
        order_id: orderId,
        carrier: shipment.carrier.trim() || 'Shadowfax',
        tracking_number: shipment.trackingNumber.trim(),
        tracking_url: shipment.trackingUrl?.trim() || null,
        shipped_at: status === 'Shipped' ? new Date().toISOString() : null,
        delivered_at: status === 'Delivered' ? new Date().toISOString() : null,
      },
      { onConflict: 'order_id' }
    );
    if (shipErr) throw new Error(shipErr.message);
  }
}

export interface AdminJobOrderRow extends JobOrder {
  quotedAmountInr?: number;
  attachmentPaths: Array<{ name: string; storagePath: string; sizeBytes: number }>;
}

export async function adminGetJobOrders(): Promise<AdminJobOrderRow[]> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from('job_orders')
    .select('*, job_attachments(*)')
    .order('created_at', { ascending: false });

  if (error) throw new Error(error.message);
  return (data ?? []).map((row) => {
    const r = row as Record<string, unknown>;
    const rawAttachments = Array.isArray(r.job_attachments)
      ? (r.job_attachments as Record<string, unknown>[])
      : [];
    return {
      ...mapJobOrderRow(r),
      quotedAmountInr: r.quoted_amount_inr != null ? Number(r.quoted_amount_inr) : undefined,
      attachmentPaths: rawAttachments.map((a) => ({
        name: String(a.file_name ?? ''),
        storagePath: String(a.storage_path ?? ''),
        sizeBytes: Number(a.size_bytes ?? 0),
      })),
    };
  });
}

export async function adminUpdateJobOrder(
  jobId: string,
  patch: { status: JobOrderStatus; quotedAmountInr?: number; notes?: string }
): Promise<void> {
  const supabase = createClient();
  const { error } = await supabase
    .from('job_orders')
    .update({
      status: patch.status,
      quoted_amount_inr: patch.quotedAmountInr ?? null,
      notes: patch.notes ?? null,
    })
    .eq('id', jobId);

  if (error) throw new Error(error.message);
}
