import { NextResponse } from 'next/server';
import { isAdminEmail, isAdminPhone } from '@/lib/admin';
import {
  calculatorEnv,
  getSupabaseAdmin,
  getSupabaseTokenVerifier,
} from '@/lib/calculator/server/config';
import {
  mapJobOrderRow,
  mapOrderRow,
  mapPatternFileRow,
  mapPatternRow,
  mapPostRow,
  mapProductRow,
} from '@/lib/supabase/mappers';
import type {
  GarmentIllustrationType,
  JobOrderStatus,
  OrderStatus,
  PatternCategorySlug,
  PatternFormat,
  Post,
  PostCategory,
  ProductCategorySlug,
  ProductPrintFile,
  SizeChart,
} from '@/types';

function sanitizeFileName(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, '-').toLowerCase();
}

async function authorizeAdminRequest(
  req: Request
): Promise<{ ok: true } | { ok: false; status: number; error: string }> {
  const authHeader = req.headers.get('authorization');
  const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;

  if (token) {
    const verifier = getSupabaseTokenVerifier();
    if (!verifier) {
      return { ok: false, status: 503, error: 'Authentication service is not configured.' };
    }
    const { data, error } = await verifier.auth.getUser(token);
    if (!error && data.user) {
      if (isAdminEmail(data.user.email) || isAdminPhone(data.user.phone)) {
        return { ok: true };
      }
      if (calculatorEnv.SUPABASE_URL && calculatorEnv.SUPABASE_SERVICE_ROLE_KEY) {
        const { data: profile } = await getSupabaseAdmin()
          .from('profiles')
          .select('role')
          .eq('id', data.user.id)
          .maybeSingle();
        if (profile?.role === 'admin') {
          return { ok: true };
        }
      }
      return { ok: false, status: 403, error: 'Admin access required.' };
    }
  }

  const adminPhone = req.headers.get('x-admin-phone');
  if (process.env.NEXT_PUBLIC_ENABLE_ADMIN_PHONE === 'true' && adminPhone && isAdminPhone(adminPhone)) {
    return { ok: true };
  }

  return { ok: false, status: 401, error: 'Admin authentication required.' };
}

export async function POST(req: Request) {
  const auth = await authorizeAdminRequest(req);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  let supabase;
  try {
    supabase = getSupabaseAdmin();
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Supabase admin client is not configured.' },
      { status: 503 }
    );
  }

  const contentType = req.headers.get('content-type') ?? '';

  try {
    if (contentType.includes('multipart/form-data')) {
      const formData = await req.formData();
      const action = String(formData.get('action') ?? '');
      const file = formData.get('file');

      if (!(file instanceof File)) {
        return NextResponse.json({ error: 'Missing file upload.' }, { status: 400 });
      }

      const buffer = Buffer.from(await file.arrayBuffer());

      if (action === 'uploadPublicAsset') {
        const folder = String(formData.get('folder') ?? 'patterns');
        const slug = String(formData.get('slug') ?? 'item');
        if (!['patterns', 'products', 'posts', 'product-prints'].includes(folder)) {
          return NextResponse.json({ error: 'Invalid upload folder.' }, { status: 400 });
        }
        const safeName = sanitizeFileName(file.name);
        const path = `${folder}/${slug || 'item'}-${Date.now()}-${safeName}`;

        const { error } = await supabase.storage.from('public-assets').upload(path, buffer, {
          contentType: file.type || 'application/octet-stream',
          cacheControl: '3600',
          upsert: true,
        });
        if (error) {
          return NextResponse.json({ error: `Image upload failed: ${error.message}` }, { status: 400 });
        }
        const { data } = supabase.storage.from('public-assets').getPublicUrl(path);
        return NextResponse.json({ data: data.publicUrl });
      }

      if (action === 'uploadPrivatePatternFile') {
        const patternId = String(formData.get('patternId') ?? '');
        const rawFormat = String(formData.get('format') ?? '').trim().toUpperCase();
        const extMatch = file.name.trim().match(/\.([a-zA-Z0-9]{1,12})$/);
        const format = (rawFormat || extMatch?.[1]?.toUpperCase() || 'FILE') as PatternFormat;
        if (!patternId) {
          return NextResponse.json({ error: 'Invalid patternId.' }, { status: 400 });
        }
        const safeName = sanitizeFileName(file.name);
        const storagePath = `${patternId}/${format.toLowerCase()}/${Date.now()}-${safeName}`;

        const { error: uploadError } = await supabase.storage
          .from('pattern-files')
          .upload(storagePath, buffer, {
            contentType: file.type || 'application/octet-stream',
            upsert: true,
          });
        if (uploadError) {
          return NextResponse.json(
            { error: `Pattern file upload failed: ${uploadError.message}` },
            { status: 400 }
          );
        }

        const { data, error: dbError } = await supabase
          .from('pattern_files')
          .insert({
            pattern_id: patternId,
            format,
            file_name: file.name,
            storage_bucket: 'pattern-files',
            storage_path: storagePath,
            size_bytes: file.size,
          })
          .select()
          .single();

        if (dbError || !data) {
          return NextResponse.json(
            { error: dbError?.message ?? 'Could not save pattern file metadata' },
            { status: 400 }
          );
        }

        return NextResponse.json({ data: mapPatternFileRow(data as Record<string, unknown>) });
      }

      return NextResponse.json({ error: `Unknown multipart action: ${action}` }, { status: 400 });
    }

    const body = (await req.json()) as { action?: string; payload?: Record<string, unknown> };
    const action = body.action ?? '';
    const payload = body.payload ?? {};

    switch (action) {
      case 'getAdminDashboardStats': {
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

        const firstError =
          patternsRes.error || productsRes.error || postsRes.error || ordersRes.error || jobsRes.error;
        if (firstError) {
          return NextResponse.json({
            data: {
              patternsCount: 0,
              productsCount: 0,
              postsCount: 0,
              ordersCount: 0,
              jobsCount: 0,
              recentOrders: [],
              recentJobs: [],
              schemaReady: false,
              schemaError: `${firstError.code ? `[${firstError.code}] ` : ''}${firstError.message}`,
            },
          });
        }

        return NextResponse.json({
          data: {
            patternsCount: patternsRes.count ?? 0,
            productsCount: productsRes.count ?? 0,
            postsCount: postsRes.count ?? 0,
            ordersCount: ordersRes.count ?? 0,
            jobsCount: jobsRes.count ?? 0,
            recentOrders: (ordersRes.data ?? []).map((r) => mapOrderRow(r as Record<string, unknown>)),
            recentJobs: (jobsRes.data ?? []).map((r) => mapJobOrderRow(r as Record<string, unknown>)),
            schemaReady: true,
          },
        });
      }

      case 'getPatternFiles': {
        const patternId = String(payload.patternId ?? '');
        const { data, error } = await supabase
          .from('pattern_files')
          .select('*')
          .eq('pattern_id', patternId)
          .order('format');
        if (error) return NextResponse.json({ error: error.message }, { status: 400 });
        return NextResponse.json({
          data: (data ?? []).map((row) => mapPatternFileRow(row as Record<string, unknown>)),
        });
      }

      case 'deletePatternFile': {
        const fileId = String(payload.fileId ?? '');
        const storagePath = String(payload.storagePath ?? '');
        await supabase.storage.from('pattern-files').remove([storagePath]);
        const { error } = await supabase.from('pattern_files').delete().eq('id', fileId);
        if (error) return NextResponse.json({ error: error.message }, { status: 400 });
        return NextResponse.json({ data: true });
      }

      case 'getAdminSignedUrl': {
        const bucket = String(payload.bucket ?? '') as 'pattern-files' | 'job-attachments';
        const path = String(payload.path ?? '').trim();
        if (!['pattern-files', 'job-attachments'].includes(bucket) || !path) {
          return NextResponse.json({ error: 'Invalid bucket or path.' }, { status: 400 });
        }
        if (path.startsWith('https://') || path.startsWith('http://')) {
          return NextResponse.json({ data: path });
        }
        const { data, error } = await supabase.storage.from(bucket).createSignedUrl(path, 120);
        if (error || !data?.signedUrl) {
          return NextResponse.json(
            { error: error?.message ?? 'Could not create signed download URL' },
            { status: 400 }
          );
        }
        return NextResponse.json({ data: data.signedUrl });
      }

      case 'adminGetPatterns': {
        const { data, error } = await supabase
          .from('patterns')
          .select('*')
          .order('created_at', { ascending: false });
        if (error) return NextResponse.json({ error: error.message }, { status: 400 });
        return NextResponse.json({
          data: (data ?? []).map((row) => ({
            ...mapPatternRow(row as Record<string, unknown>),
            status: (row.status as 'pending' | 'approved' | 'rejected') ?? 'approved',
          })),
        });
      }

      case 'adminSavePattern': {
        const input = payload as {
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
        };

        const cleanedGallery = Array.isArray(input.galleryUrls)
          ? Array.from(new Set(input.galleryUrls.map((u) => String(u ?? '').trim()).filter(Boolean)))
          : [];
        const finalGallery =
          cleanedGallery.length > 0
            ? cleanedGallery
            : input.imageUrl
              ? [input.imageUrl]
              : [];
        const primaryImage = finalGallery[0] ?? input.imageUrl ?? null;

        const rowPayload = {
          slug: input.slug,
          title: input.title,
          category_slug: input.category,
          short_description: input.shortDescription,
          description: input.description,
          formats: input.formats,
          is_free: input.isFree,
          price_inr: input.isFree ? 0 : input.price,
          has_print_option: input.hasPrintOption,
          print_price_inr: input.hasPrintOption
            ? (input.brownSheetPrice ?? input.printPrice ?? null)
            : null,
          included_items: input.includedItems,
          sizes_covered: input.sizesCovered,
          seam_allowance_note: input.hasPrintOption
            ? `sheet_prices:${JSON.stringify({
                brown: input.brownSheetPrice ?? input.printPrice ?? 240,
                white: input.whiteSheetPrice ?? input.brownSheetPrice ?? input.printPrice ?? 240,
              })}`
            : input.seamAllowanceNote,
          license_terms: input.licenseTerms,
          illustration: input.illustration,
          image_url: primaryImage,
          gallery_urls: finalGallery,
          featured: input.featured,
          status: input.status,
        };

        const query = input.id
          ? supabase.from('patterns').update(rowPayload).eq('id', input.id)
          : supabase.from('patterns').insert(rowPayload);

        const { data, error } = await query.select().single();
        if (error || !data) {
          return NextResponse.json({ error: error?.message ?? 'Could not save pattern' }, { status: 400 });
        }
        return NextResponse.json({
          data: {
            ...mapPatternRow(data as Record<string, unknown>),
            status: (data.status as 'pending' | 'approved' | 'rejected') ?? 'approved',
          },
        });
      }

      case 'adminDeletePattern': {
        const id = String(payload.id ?? '');
        const { error } = await supabase.from('patterns').delete().eq('id', id);
        if (error) return NextResponse.json({ error: error.message }, { status: 400 });
        return NextResponse.json({ data: true });
      }

      case 'adminSetPatternFeatured': {
        const id = String(payload.id ?? '');
        const featured = Boolean(payload.featured);
        const { error } = await supabase.from('patterns').update({ featured }).eq('id', id);
        if (error) return NextResponse.json({ error: error.message }, { status: 400 });
        return NextResponse.json({ data: true });
      }

      case 'adminGetProducts': {
        const { data, error } = await supabase
          .from('products')
          .select('*, product_variants(*)')
          .order('created_at', { ascending: false });
        if (error) return NextResponse.json({ error: error.message }, { status: 400 });
        return NextResponse.json({
          data: (data ?? []).map((row) => ({
            ...mapProductRow(row as Record<string, unknown>),
            isActive: Boolean(row.is_active),
          })),
        });
      }

      case 'adminSaveProduct': {
        const input = payload as {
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
        };

        const cleanedProdGallery = Array.isArray(input.galleryUrls)
          ? Array.from(new Set(input.galleryUrls.map((u) => String(u ?? '').trim()).filter(Boolean)))
          : [];
        const finalProdGallery =
          cleanedProdGallery.length > 0
            ? cleanedProdGallery
            : input.imageUrl
              ? [input.imageUrl]
              : [];
        const primaryProdImage = finalProdGallery[0] ?? input.imageUrl ?? null;

        const rowPayload = {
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
          image_url: primaryProdImage,
          gallery_urls: finalProdGallery,
          size_chart: {
            ...input.sizeChart,
            printFile: input.printFile ?? null,
          },
          featured: input.featured,
          is_active: input.isActive,
        };

        const query = input.id
          ? supabase.from('products').update(rowPayload).eq('id', input.id)
          : supabase.from('products').insert(rowPayload);

        const { data: savedProd, error: prodErr } = await query.select().single();
        if (prodErr || !savedProd) {
          return NextResponse.json({ error: prodErr?.message ?? 'Could not save product' }, { status: 400 });
        }

        const { error: delVarErr } = await supabase
          .from('product_variants')
          .delete()
          .eq('product_id', savedProd.id);
        if (delVarErr) return NextResponse.json({ error: delVarErr.message }, { status: 400 });

        if (input.variants.length > 0) {
          const { error: insVarErr } = await supabase.from('product_variants').insert(
            input.variants.map((v) => {
              const cleaned = Array.isArray(v.galleryUrls)
                ? Array.from(
                    new Set(v.galleryUrls.map((u) => String(u ?? '').trim()).filter(Boolean))
                  )
                : [];
              const finalGallery =
                cleaned.length > 0 ? cleaned : v.imageUrl ? [v.imageUrl] : [];
              return {
                product_id: savedProd.id,
                size: v.size.trim(),
                color: v.color.trim(),
                color_token: v.colorHex,
                stock: Math.max(0, v.stock),
                sku: v.sku?.trim() || null,
                image_url: finalGallery[0] ?? v.imageUrl ?? null,
                gallery_urls: finalGallery,
              };
            })
          );
          if (insVarErr) return NextResponse.json({ error: insVarErr.message }, { status: 400 });
        }

        const { data: full, error: fullErr } = await supabase
          .from('products')
          .select('*, product_variants(*)')
          .eq('id', savedProd.id)
          .single();
        if (fullErr || !full) {
          return NextResponse.json(
            { error: fullErr?.message ?? 'Could not reload product' },
            { status: 400 }
          );
        }
        return NextResponse.json({
          data: {
            ...mapProductRow(full as Record<string, unknown>),
            isActive: Boolean(full.is_active),
          },
        });
      }

      case 'adminDeleteProduct': {
        const id = String(payload.id ?? '');
        const { error } = await supabase.from('products').delete().eq('id', id);
        if (error) return NextResponse.json({ error: error.message }, { status: 400 });
        return NextResponse.json({ data: true });
      }

      case 'adminGetPosts': {
        const { data, error } = await supabase
          .from('posts')
          .select('*')
          .order('published_at', { ascending: false });
        if (error) return NextResponse.json({ error: error.message }, { status: 400 });
        return NextResponse.json({
          data: (data ?? []).map((row) => ({
            ...mapPostRow(row as Record<string, unknown>),
            published: Boolean(row.published),
          })),
        });
      }

      case 'adminSavePost': {
        const input = payload as {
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
        };

        const rowPayload = {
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
          ? supabase.from('posts').update(rowPayload).eq('id', input.id)
          : supabase.from('posts').insert(rowPayload);

        const { data, error } = await query.select().single();
        if (error || !data) {
          return NextResponse.json({ error: error?.message ?? 'Could not save article' }, { status: 400 });
        }
        return NextResponse.json({
          data: {
            ...mapPostRow(data as Record<string, unknown>),
            published: Boolean(data.published),
          },
        });
      }

      case 'adminDeletePost': {
        const id = String(payload.id ?? '');
        const { error } = await supabase.from('posts').delete().eq('id', id);
        if (error) return NextResponse.json({ error: error.message }, { status: 400 });
        return NextResponse.json({ data: true });
      }

      case 'adminGetOrders': {
        const { data, error } = await supabase
          .from('orders')
          .select('*, order_items(*), shipments(*)')
          .order('created_at', { ascending: false });
        if (error) return NextResponse.json({ error: error.message }, { status: 400 });
        return NextResponse.json({
          data: (data ?? []).map((row) => mapOrderRow(row as Record<string, unknown>)),
        });
      }

      case 'adminUpdateOrderStatus': {
        const orderId = String(payload.orderId ?? '');
        const status = String(payload.status ?? '') as OrderStatus;
        const shipment = payload.shipment as
          | { carrier: string; trackingNumber: string; trackingUrl?: string }
          | undefined;

        const { error } = await supabase.from('orders').update({ status }).eq('id', orderId);
        if (error) return NextResponse.json({ error: error.message }, { status: 400 });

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
          if (shipErr) return NextResponse.json({ error: shipErr.message }, { status: 400 });
        }
        return NextResponse.json({ data: true });
      }

      case 'adminGetJobOrders': {
        const { data, error } = await supabase
          .from('job_orders')
          .select('*, job_attachments(*)')
          .order('created_at', { ascending: false });
        if (error) return NextResponse.json({ error: error.message }, { status: 400 });
        return NextResponse.json({
          data: (data ?? []).map((row) => {
            const r = row as Record<string, unknown>;
            const rawAttachments = Array.isArray(r.job_attachments)
              ? (r.job_attachments as Record<string, unknown>[])
              : [];
            return {
              ...mapJobOrderRow(r),
              attachmentPaths: rawAttachments.map((a) => ({
                name: String(a.file_name ?? ''),
                storagePath: String(a.storage_path ?? ''),
                sizeBytes: Number(a.size_bytes ?? 0),
              })),
            };
          }),
        });
      }

      case 'adminUpdateJobOrder': {
        const jobId = String(payload.jobId ?? '');
        const patch = (payload.patch ?? {}) as {
          status: JobOrderStatus;
          notes?: string;
        };
        const { error } = await supabase
          .from('job_orders')
          .update({
            status: patch.status,
            notes: patch.notes ?? null,
          })
          .eq('id', jobId);
        if (error) return NextResponse.json({ error: error.message }, { status: 400 });

        await supabase
          .from('admin_notifications')
          .update({ is_read: true, read_at: new Date().toISOString() })
          .eq('job_order_id', jobId)
          .eq('is_read', false);

        return NextResponse.json({ data: true });
      }

      case 'getAdminNotifications': {
        const { data, error } = await supabase
          .from('admin_notifications')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(50);
        if (error) {
          return NextResponse.json({ data: { notifications: [], unreadCount: 0 } });
        }
        const notifications = (data ?? []).map((row) => {
          const r = row as Record<string, unknown>;
          return {
            id: String(r.id),
            type: String(r.type ?? 'job_order'),
            title: String(r.title ?? ''),
            message: String(r.message ?? ''),
            jobOrderId: r.job_order_id ? String(r.job_order_id) : null,
            orderId: r.order_id ? String(r.order_id) : null,
            customerName: r.customer_name ? String(r.customer_name) : null,
            customerPhone: r.customer_phone ? String(r.customer_phone) : null,
            customerEmail: r.customer_email ? String(r.customer_email) : null,
            service: r.service ? String(r.service) : null,
            attachments: Array.isArray(r.attachments)
              ? (r.attachments as Array<{ fileName?: string; url?: string }>).map((a) => ({
                  fileName: String(a.fileName ?? 'attachment'),
                  url: String(a.url ?? ''),
                }))
              : [],
            isRead: Boolean(r.is_read),
            createdAt: String(r.created_at ?? ''),
          };
        });
        const unreadCount = notifications.filter((n) => !n.isRead).length;
        return NextResponse.json({ data: { notifications, unreadCount } });
      }

      case 'markNotificationRead': {
        const id = String(payload.id ?? '');
        const { error } = await supabase
          .from('admin_notifications')
          .update({ is_read: true, read_at: new Date().toISOString() })
          .eq('id', id);
        if (error) return NextResponse.json({ error: error.message }, { status: 400 });
        return NextResponse.json({ data: true });
      }

      case 'markAllNotificationsRead': {
        const { error } = await supabase
          .from('admin_notifications')
          .update({ is_read: true, read_at: new Date().toISOString() })
          .eq('is_read', false);
        if (error) return NextResponse.json({ error: error.message }, { status: 400 });
        return NextResponse.json({ data: true });
      }

      default:
        return NextResponse.json({ error: `Unknown admin action: ${action}` }, { status: 400 });
    }
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Admin request failed.' },
      { status: 500 }
    );
  }
}
