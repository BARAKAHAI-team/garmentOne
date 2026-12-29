import { isAdminPhone } from '@/lib/admin';
import { getBackendApiBase } from '@/lib/checkout/client';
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

async function fetchAdminWithFallback(init: RequestInit): Promise<Response> {
  const backendBase = getBackendApiBase();
  if (backendBase) {
    try {
      return await fetch(`${backendBase}/admin/data`, init);
    } catch {
      // Fall back to same-origin Next.js API route if backend is unreachable
    }
  }
  return fetch('/api/admin/data', init);
}

async function callAdminApi<T>(action: string, payload?: Record<string, unknown>): Promise<T> {
  const authHeaders = await getAdminAuthHeaders();
  const res = await fetchAdminWithFallback({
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
  const res = await fetchAdminWithFallback({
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
// Storage uploads (direct-to-Cloudinary / direct-to-R2 to bypass Vercel 4.5 MB limit)
// -----------------------------------------------------------------------------

const VERCEL_SAFE_FALLBACK_BYTES = 4 * 1024 * 1024; // 4 MB
const MAX_DIRECT_UPLOAD_BYTES = 250 * 1024 * 1024; // 250 MB

async function callStorageJson<T>(
  path: string,
  body: Record<string, unknown>
): Promise<T> {
  const backendBase = getBackendApiBase();
  if (!backendBase) {
    throw new Error('Backend URL is not configured for direct uploads.');
  }
  const authHeaders = await getAdminAuthHeaders();
  const res = await fetch(`${backendBase}${path}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...authHeaders,
    },
    body: JSON.stringify(body),
  });
  const json = (await res.json().catch(() => null)) as { data?: T; error?: string } | null;
  if (!res.ok) {
    throw new Error(json?.error ?? `Storage request failed (${res.status})`);
  }
  return json?.data as T;
}

export async function uploadPublicAsset(
  file: File,
  folder: 'patterns' | 'products' | 'posts' | 'product-prints',
  slug: string
): Promise<string> {
  if (file.size > MAX_DIRECT_UPLOAD_BYTES) {
    throw new Error('File exceeds the 250 MB upload limit.');
  }

  // Try direct upload first (bypasses Vercel serverless body size limit)
  try {
    if (folder === 'product-prints') {
      const presigned = await callStorageJson<{
        uploadUrl: string;
        r2Uri: string;
        contentType: string;
      }>('/storage/presign-r2', {
        target: 'product-print',
        slug,
        fileName: file.name,
        mimeType: file.type || 'application/octet-stream',
        sizeBytes: file.size,
      });

      const putRes = await fetch(presigned.uploadUrl, {
        method: 'PUT',
        headers: { 'Content-Type': presigned.contentType },
        body: file,
      });
      if (!putRes.ok) {
        throw new Error(`Direct R2 upload failed (${putRes.status}).`);
      }
      return presigned.r2Uri;
    }

    const signed = await callStorageJson<{
      uploadUrl: string;
      apiKey: string;
      timestamp: number;
      signature: string;
      folder: string;
      publicId: string;
    }>('/storage/sign-cloudinary', { folder, slug });

    const form = new FormData();
    form.append('file', file);
    form.append('api_key', signed.apiKey);
    form.append('timestamp', String(signed.timestamp));
    form.append('signature', signed.signature);
    form.append('folder', signed.folder);
    form.append('public_id', signed.publicId);

    const cldRes = await fetch(signed.uploadUrl, { method: 'POST', body: form });
    const cldJson = (await cldRes.json().catch(() => null)) as {
      secure_url?: string;
      error?: { message?: string };
    } | null;
    if (!cldRes.ok || !cldJson?.secure_url) {
      throw new Error(cldJson?.error?.message ?? `Cloudinary upload failed (${cldRes.status}).`);
    }
    return cldJson.secure_url;
  } catch (directErr) {
    // Only fall back to serverless multipart upload for files <= 4 MB
    if (file.size > VERCEL_SAFE_FALLBACK_BYTES) {
      throw directErr instanceof Error
        ? directErr
        : new Error('Direct upload failed for large file.');
    }
    const formData = new FormData();
    formData.append('action', 'uploadPublicAsset');
    formData.append('folder', folder);
    formData.append('slug', slug);
    formData.append('file', file);
    return callAdminUploadApi<string>(formData);
  }
}

export async function uploadPrivatePatternFile(
  patternId: string,
  file: File,
  format?: PatternFormat
): Promise<PatternFileRecord> {
  if (file.size > MAX_DIRECT_UPLOAD_BYTES) {
    throw new Error('File exceeds the 250 MB upload limit.');
  }

  // Try direct browser -> Cloudflare R2 upload first (bypasses Vercel 4.5 MB limit)
  try {
    const presigned = await callStorageJson<{
      uploadUrl: string;
      storagePath: string;
      fileName: string;
      format: string;
      contentType: string;
    }>('/storage/presign-r2', {
      target: 'pattern-file',
      patternId,
      fileName: file.name,
      mimeType: file.type || 'application/octet-stream',
      sizeBytes: file.size,
      format,
    });

    const putRes = await fetch(presigned.uploadUrl, {
      method: 'PUT',
      headers: { 'Content-Type': presigned.contentType },
      body: file,
    });
    if (!putRes.ok) {
      throw new Error(`Direct R2 upload failed (${putRes.status}).`);
    }

    return await callStorageJson<PatternFileRecord>('/storage/confirm-pattern-file', {
      patternId,
      storagePath: presigned.storagePath,
      fileName: presigned.fileName,
      format: presigned.format,
      sizeBytes: file.size,
    });
  } catch (directErr) {
    // Only fall back to serverless multipart upload for files <= 4 MB
    if (file.size > VERCEL_SAFE_FALLBACK_BYTES) {
      throw directErr instanceof Error
        ? directErr
        : new Error('Direct R2 upload failed for large file.');
    }
    const formData = new FormData();
    formData.append('action', 'uploadPrivatePatternFile');
    formData.append('patternId', patternId);
    if (format) {
      formData.append('format', format);
    }
    formData.append('file', file);
    return callAdminUploadApi<PatternFileRecord>(formData);
  }
}

export async function getPatternFiles(patternId: string): Promise<PatternFileRecord[]> {
  return callAdminApi<PatternFileRecord[]>('getPatternFiles', { patternId });
}

export async function deletePatternFile(fileId: string, storagePath: string): Promise<void> {
  await callAdminApi<boolean>('deletePatternFile', { fileId, storagePath });
}

export async function getAdminSignedUrl(
  bucket: 'r2' | 'pattern-files' | 'job-attachments',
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
  galleryUrls?: string[];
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
  galleryUrls?: string[];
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
    imageUrl?: string | null;
    galleryUrls?: string[];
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
  commentCount?: number;
}

export interface AdminCommentRow {
  id: string;
  postId: string;
  postTitle: string;
  postSlug: string;
  parentId: string | null;
  parentAuthor: string | null;
  author: string;
  body: string;
  likes: number;
  createdAt: string;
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

export async function adminGetPostComments(postId?: string): Promise<AdminCommentRow[]> {
  return callAdminApi<AdminCommentRow[]>('adminGetPostComments', postId ? { postId } : {});
}

export async function adminDeleteComment(commentId: string): Promise<void> {
  await callAdminApi<boolean>('adminDeleteComment', { commentId });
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
  attachmentPaths: Array<{ name: string; storagePath: string; sizeBytes: number }>;
}

export async function adminGetJobOrders(): Promise<AdminJobOrderRow[]> {
  return callAdminApi<AdminJobOrderRow[]>('adminGetJobOrders');
}

export async function adminUpdateJobOrder(
  jobId: string,
  patch: { status: JobOrderStatus; notes?: string }
): Promise<void> {
  await callAdminApi<boolean>('adminUpdateJobOrder', { jobId, patch });
}

// -----------------------------------------------------------------------------
// Admin Notifications
// -----------------------------------------------------------------------------

export interface AdminNotification {
  id: string;
  type: 'job_order' | 'order' | 'system';
  title: string;
  message: string;
  jobOrderId: string | null;
  orderId: string | null;
  customerName: string | null;
  customerPhone: string | null;
  customerEmail: string | null;
  service: string | null;
  attachments: Array<{ fileName: string; url: string }>;
  isRead: boolean;
  createdAt: string;
}

export async function adminGetNotifications(): Promise<{
  notifications: AdminNotification[];
  unreadCount: number;
}> {
  return callAdminApi<{ notifications: AdminNotification[]; unreadCount: number }>(
    'getAdminNotifications'
  );
}

export async function adminMarkNotificationRead(id: string): Promise<void> {
  await callAdminApi<boolean>('markNotificationRead', { id });
}

export async function adminMarkAllNotificationsRead(): Promise<void> {
  await callAdminApi<boolean>('markAllNotificationsRead');
}
