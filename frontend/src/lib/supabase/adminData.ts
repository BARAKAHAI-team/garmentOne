import { isAdminPhone } from '@/lib/admin';
import { publicEnv } from '@/lib/env';
import { createClient, isSupabaseConfigured } from './client';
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
  ProductPrintFile,
  SizeChart,
  User,
} from '@/types';

const AUTH_STORAGE_KEY = 'g1_mock_user_v1';

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

async function getAdminAuthHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = {};

  if (isSupabaseConfigured()) {
    try {
      const supabase = createClient();
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (session?.access_token) {
        headers.Authorization = `Bearer ${session.access_token}`;
        return headers;
      }
    } catch {
      // Fall through to phone-admin mock session check
    }
  }

  if (typeof window !== 'undefined' && publicEnv.enableAdminPhone) {
    try {
      const raw = window.localStorage.getItem(AUTH_STORAGE_KEY);
      if (raw) {
        const mockUser = JSON.parse(raw) as Partial<User>;
        if (mockUser.phone && isAdminPhone(mockUser.phone)) {
          headers['x-admin-phone'] = mockUser.phone;
        }
      }
    } catch {
      // Ignore storage parse error
    }
  }

  return headers;
}

async function callAdminApi<T>(action: string, payload?: Record<string, unknown>): Promise<T> {
  const authHeaders = await getAdminAuthHeaders();
  const res = await fetch('/api/admin/data', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...authHeaders,
    },
    body: JSON.stringify({ action, payload }),
  });

  const json = (await res.json().catch(() => null)) as { data?: T; error?: string } | null;
  if (!res.ok) {
    throw new Error(json?.error ?? `Admin request failed (${res.status})`);
  }
  return json?.data as T;
}

async function callAdminUploadApi<T>(formData: FormData): Promise<T> {
  const authHeaders = await getAdminAuthHeaders();
  const res = await fetch('/api/admin/data', {
    method: 'POST',
    headers: authHeaders,
    body: formData,
  });

  const json = (await res.json().catch(() => null)) as { data?: T; error?: string } | null;
  if (!res.ok) {
    throw new Error(json?.error ?? `Admin upload failed (${res.status})`);
  }
  return json?.data as T;
}

// -----------------------------------------------------------------------------
// Storage uploads
// -----------------------------------------------------------------------------

export async function uploadPublicAsset(
  file: File,
  folder: 'patterns' | 'products' | 'posts' | 'product-prints',
  slug: string
): Promise<string> {
  const formData = new FormData();
  formData.append('action', 'uploadPublicAsset');
  formData.append('folder', folder);
  formData.append('slug', slug);
  formData.append('file', file);
  return callAdminUploadApi<string>(formData);
}

export async function uploadPrivatePatternFile(
  patternId: string,
  format: PatternFormat,
  file: File
): Promise<PatternFileRecord> {
  const formData = new FormData();
  formData.append('action', 'uploadPrivatePatternFile');
  formData.append('patternId', patternId);
  formData.append('format', format);
  formData.append('file', file);
  return callAdminUploadApi<PatternFileRecord>(formData);
}

export async function getPatternFiles(patternId: string): Promise<PatternFileRecord[]> {
  return callAdminApi<PatternFileRecord[]>('getPatternFiles', { patternId });
}

export async function deletePatternFile(fileId: string, storagePath: string): Promise<void> {
  await callAdminApi<boolean>('deletePatternFile', { fileId, storagePath });
}

export async function getAdminSignedUrl(
  bucket: 'pattern-files' | 'job-attachments',
  path: string
): Promise<string> {
  return callAdminApi<string>('getAdminSignedUrl', { bucket, path });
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

  return callAdminApi<AdminDashboardStats>('getAdminDashboardStats');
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
  brownSheetPrice?: number;
  whiteSheetPrice?: number;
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
  return callAdminApi<AdminPatternRow[]>('adminGetPatterns');
}

export async function adminSavePattern(input: SavePatternInput): Promise<AdminPatternRow> {
  return callAdminApi<AdminPatternRow>('adminSavePattern', { ...input });
}

export async function adminDeletePattern(id: string): Promise<void> {
  await callAdminApi<boolean>('adminDeletePattern', { id });
}

export async function adminSetPatternFeatured(id: string, featured: boolean): Promise<void> {
  await callAdminApi<boolean>('adminSetPatternFeatured', { id, featured });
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
  printFile?: ProductPrintFile | null;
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
  return callAdminApi<AdminProductRow[]>('adminGetProducts');
}

export async function adminSaveProduct(input: SaveProductInput): Promise<AdminProductRow> {
  return callAdminApi<AdminProductRow>('adminSaveProduct', { ...input });
}

export async function adminDeleteProduct(id: string): Promise<void> {
  await callAdminApi<boolean>('adminDeleteProduct', { id });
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
  return callAdminApi<AdminPostRow[]>('adminGetPosts');
}

export async function adminSavePost(input: SavePostInput): Promise<AdminPostRow> {
  return callAdminApi<AdminPostRow>('adminSavePost', { ...input });
}

export async function adminDeletePost(id: string): Promise<void> {
  await callAdminApi<boolean>('adminDeletePost', { id });
}

// -----------------------------------------------------------------------------
// Admin Orders & Custom Job Orders
// -----------------------------------------------------------------------------

export async function adminGetOrders(): Promise<Order[]> {
  return callAdminApi<Order[]>('adminGetOrders');
}

export async function adminUpdateOrderStatus(
  orderId: string,
  status: OrderStatus,
  shipment?: { carrier: string; trackingNumber: string; trackingUrl?: string }
): Promise<void> {
  await callAdminApi<boolean>('adminUpdateOrderStatus', { orderId, status, shipment });
}

export interface AdminJobOrderRow extends JobOrder {
  quotedAmountInr?: number;
  attachmentPaths: Array<{ name: string; storagePath: string; sizeBytes: number }>;
}

export async function adminGetJobOrders(): Promise<AdminJobOrderRow[]> {
  return callAdminApi<AdminJobOrderRow[]>('adminGetJobOrders');
}

export async function adminUpdateJobOrder(
  jobId: string,
  patch: { status: JobOrderStatus; quotedAmountInr?: number; notes?: string }
): Promise<void> {
  await callAdminApi<boolean>('adminUpdateJobOrder', { jobId, patch });
}
