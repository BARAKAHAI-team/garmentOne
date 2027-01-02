import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { calculateShipping } from '@/lib/config';
import {
  CheckoutHttpError,
  createRazorpayOrder,
  getOptionalSupabaseAdmin,
  getRazorpayServerCredentials,
  resolveAuthoritativePreviewTotals,
  resolvePatternSheetPrice,
  type PreviewCheckoutLineInput,
} from '@/lib/checkout/serverRazorpay';

interface CreateOrderBody {
  contact?: { name?: string; phone?: string; email?: string };
  shippingAddress?: {
    fullName?: string;
    phone?: string;
    line1?: string;
    line2?: string;
    city?: string;
    state?: string;
    pinCode?: string;
  };
  items?: PreviewCheckoutLineInput[];
}

function validateContact(contact: CreateOrderBody['contact']) {
  if (!contact?.name?.trim() || contact.name.trim().length < 2) {
    throw new CheckoutHttpError(400, 'Enter your full name.');
  }
  if (!/^\S+@\S+\.\S+$/.test(contact.email?.trim() ?? '')) {
    throw new CheckoutHttpError(400, 'Enter a valid email address.');
  }
  if (!contact?.phone?.trim() || contact.phone.replace(/\D/g, '').length < 10) {
    throw new CheckoutHttpError(400, 'Enter a valid mobile number.');
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as CreateOrderBody;
    validateContact(body.contact);
    const { keyId } = getRazorpayServerCredentials();

    const authHeader = request.headers.get('authorization');
    const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;
    const adminDb = getOptionalSupabaseAdmin();

    // Authenticated Supabase user with server admin key -> persist order directly in Postgres
    if (token && adminDb) {
      const { data: userData, error: userErr } = await adminDb.auth.getUser(token);
      if (!userErr && userData.user) {
        const userId = userData.user.id;
        const { data: bagRows, error: bagErr } = await adminDb
          .from('bag_items')
          .select(
            'id, item_type, quantity, pattern_id, product_id, variant_id, patterns(id, slug, title, formats, price_inr, has_print_option, print_price_inr, seam_allowance_note, status), products(id, slug, name, price_inr, is_active), product_variants(id, size, color, stock)'
          )
          .eq('user_id', userId)
          .order('created_at', { ascending: true });

        if (bagErr) {
          throw new CheckoutHttpError(500, 'Could not load your shopping bag.');
        }

        const digitalProductLines = (body.items ?? []).filter((l) =>
          l.id?.startsWith('digital_product:')
        );
        if ((!bagRows || bagRows.length === 0) && digitalProductLines.length === 0) {
          throw new CheckoutHttpError(400, 'Your bag is empty.');
        }

        const verifiedItems: Array<{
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
        }> = [];

        for (const row of bagRows as Array<Record<string, unknown>>) {
          const itemType = row.item_type as 'digital' | 'physical' | 'print_addon';
          const qty = Math.max(1, Number(row.quantity ?? 1));
          if (itemType === 'digital' || itemType === 'print_addon') {
            const patRaw = Array.isArray(row.patterns) ? row.patterns[0] : row.patterns;
            const pat = patRaw as {
              id: string;
              slug: string;
              title: string;
              formats?: string[];
              price_inr: number;
              has_print_option?: boolean;
              print_price_inr?: number | null;
              seam_allowance_note?: string | null;
              status?: string;
            } | null;
            if (!pat || pat.status !== 'approved') {
              throw new CheckoutHttpError(409, 'One of the pattern items is unavailable.');
            }
            const isPrint = itemType === 'print_addon';
            const clientLine = (body.items ?? []).find(
              (l) => l.type === 'print_addon' && l.itemId === pat.id
            );
            const sheetType = clientLine?.id?.endsWith(':white')
              ? 'white'
              : clientLine?.id?.endsWith(':brown')
                ? 'brown'
                : undefined;
            const unitPrice = isPrint
              ? resolvePatternSheetPrice(pat, sheetType)
              : Number(pat.price_inr ?? 0);
            const sheetLabel =
              sheetType === 'white'
                ? 'White Sheet'
                : sheetType === 'brown'
                  ? 'Brown Sheet'
                  : 'Physical Sheet';
            verifiedItems.push({
              item_type: itemType,
              pattern_id: pat.id,
              product_id: null,
              variant_id: null,
              title: isPrint ? `${pat.title} — ${sheetLabel}` : pat.title,
              slug: pat.slug,
              variant_label: isPrint ? `Printed copy on ${sheetLabel.toLowerCase()}` : null,
              formats: !isPrint && Array.isArray(pat.formats) ? pat.formats : null,
              unit_price_inr: unitPrice,
              quantity: itemType === 'digital' ? 1 : qty,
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
              throw new CheckoutHttpError(409, 'One of the products is unavailable.');
            }
            if (variant.stock < qty) {
              throw new CheckoutHttpError(
                409,
                `Insufficient stock for ${prod.name} (${variant.size}, ${variant.color}).`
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
              unit_price_inr: Number(prod.price_inr ?? 0),
              quantity: qty,
            });
          }
        }

        for (const dLine of digitalProductLines) {
          const { data: prod } = await adminDb
            .from('products')
            .select('id, slug, name, size_chart, is_active')
            .eq('id', dLine.itemId)
            .maybeSingle();
          const chart = prod?.size_chart as {
            printFile?: { fileName?: string; priceInr?: number } | null;
          } | null;
          if (!prod || !prod.is_active || !chart?.printFile) {
            throw new CheckoutHttpError(409, 'One of the print files is unavailable.');
          }
          verifiedItems.push({
            item_type: 'digital',
            pattern_id: null,
            product_id: prod.id,
            variant_id: null,
            title: `${prod.name} — Print File`,
            slug: prod.slug,
            variant_label: chart.printFile.fileName ?? 'Digital print file',
            formats: ['PDF'],
            unit_price_inr: Math.max(0, Number(chart.printFile.priceInr ?? 0)),
            quantity: 1,
          });
        }

        const subtotalInr = verifiedItems.reduce(
          (sum, i) => sum + i.unit_price_inr * i.quantity,
          0
        );
        const physicalSubtotal = verifiedItems
          .filter((i) => i.item_type === 'physical' || i.item_type === 'print_addon')
          .reduce((sum, i) => sum + i.unit_price_inr * i.quantity, 0);
        const hasPhysical = physicalSubtotal > 0;
        const shippingInr = calculateShipping(physicalSubtotal);
        const totalInr = subtotalInr + shippingInr;

        if (hasPhysical) {
          const addr = body.shippingAddress;
          if (
            !addr?.fullName?.trim() ||
            !addr?.phone?.trim() ||
            !addr?.line1?.trim() ||
            !addr?.city?.trim() ||
            !addr?.state?.trim() ||
            !/^\d{6}$/.test(addr?.pinCode?.trim() ?? '')
          ) {
            throw new CheckoutHttpError(400, 'Complete the delivery address with a 6-digit PIN code.');
          }
        }

        const year = new Date().getFullYear();
        const suffix = crypto.randomInt(100000, 999999);
        const orderNumber = `GO-${year}-${suffix}`;

        const { data: insertedOrder, error: orderErr } = await adminDb
          .from('orders')
          .insert({
            order_number: orderNumber,
            user_id: userId,
            status: 'Placed',
            payment_status: 'pending',
            subtotal_inr: subtotalInr,
            shipping_inr: shippingInr,
            total_inr: totalInr,
            payment_method: 'Razorpay',
            contact_name: body.contact!.name!.trim(),
            contact_phone: body.contact!.phone!.trim(),
            contact_email: body.contact!.email!.trim(),
            shipping_address: hasPhysical ? body.shippingAddress : null,
          })
          .select('id, order_number')
          .single();

        if (orderErr || !insertedOrder) {
          throw new CheckoutHttpError(500, 'Could not initialize order.');
        }

        // Progressively fill missing name/email/phone on the unified profile (never overwrites real values)
        try {
          const { data: prof } = await adminDb
            .from('profiles')
            .select('full_name, email, phone, auth_provider')
            .eq('id', userId)
            .maybeSingle();
          if (prof) {
            const patch: Record<string, string> = {};
            const curName = String(prof.full_name ?? '').trim();
            const curEmail = String(prof.email ?? '').trim();
            const curPhone = String(prof.phone ?? '').trim();
            if ((!curName || curName === 'Member' || curName === 'User') && body.contact!.name!.trim().length >= 2) {
              patch.full_name = body.contact!.name!.trim();
            }
            if (prof.auth_provider !== 'google' && !curEmail && /^\S+@\S+\.\S+$/.test(body.contact!.email!.trim())) {
              patch.email = body.contact!.email!.trim();
            }
            if (!curPhone && body.contact!.phone!.replace(/\D/g, '').length >= 10) {
              patch.phone = body.contact!.phone!.trim();
            }
            if (Object.keys(patch).length > 0) {
              await adminDb.from('profiles').update(patch).eq('id', userId);
            }
          }
        } catch {
          // Non-blocking profile enrichment
        }

        const { error: itemsErr } = await adminDb.from('order_items').insert(
          verifiedItems.map((item) => ({
            order_id: insertedOrder.id,
            ...item,
          }))
        );
        if (itemsErr) {
          await adminDb.from('orders').delete().eq('id', insertedOrder.id);
          throw new CheckoutHttpError(500, 'Could not save order items.');
        }

        if (totalInr === 0) {
          await adminDb
            .from('orders')
            .update({ payment_status: 'paid', razorpay_payment_id: `free_${suffix}` })
            .eq('id', insertedOrder.id);
          await adminDb.from('bag_items').delete().eq('user_id', userId);
          return NextResponse.json(
            {
              orderId: String(insertedOrder.id),
              orderNumber: String(insertedOrder.order_number),
              razorpayOrderId: null,
              amountPaise: 0,
              keyId,
            },
            { status: 201 }
          );
        }

        const rzpOrder = await createRazorpayOrder({
          amountPaise: totalInr * 100,
          receipt: orderNumber,
          notes: {
            orderId: String(insertedOrder.id),
            orderNumber: String(insertedOrder.order_number),
            userId,
          },
        });

        await adminDb
          .from('orders')
          .update({ razorpay_order_id: rzpOrder.id })
          .eq('id', insertedOrder.id);

        return NextResponse.json(
          {
            orderId: String(insertedOrder.id),
            orderNumber: String(insertedOrder.order_number),
            razorpayOrderId: rzpOrder.id,
            amountPaise: totalInr * 100,
            keyId,
          },
          { status: 201 }
        );
      }
    }

    // Preview / Dev OTP user (no Supabase Auth session): create a real Razorpay test order
    const items = Array.isArray(body.items) ? body.items : [];
    if (items.length === 0) {
      throw new CheckoutHttpError(400, 'Your bag is empty.');
    }

    const { totalInr } = await resolveAuthoritativePreviewTotals(items);
    const year = new Date().getFullYear();
    const suffix = crypto.randomInt(100000, 999999);
    const orderNumber = `GO-${year}-${suffix}`;

    if (totalInr === 0) {
      return NextResponse.json(
        {
          orderId: `preview_${suffix}`,
          orderNumber,
          razorpayOrderId: null,
          amountPaise: 0,
          keyId,
        },
        { status: 201 }
      );
    }

    const rzpOrder = await createRazorpayOrder({
      amountPaise: totalInr * 100,
      receipt: orderNumber,
      notes: {
        orderNumber,
        mode: 'frontend-preview',
      },
    });

    return NextResponse.json(
      {
        orderId: `preview_${suffix}`,
        orderNumber,
        razorpayOrderId: rzpOrder.id,
        amountPaise: totalInr * 100,
        keyId,
      },
      { status: 201 }
    );
  } catch (err) {
    if (err instanceof CheckoutHttpError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error('[api/checkout/create-order]', err);
    return NextResponse.json({ error: 'Could not create Razorpay order.' }, { status: 500 });
  }
}
