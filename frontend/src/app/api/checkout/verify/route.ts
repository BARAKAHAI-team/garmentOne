import { NextResponse } from 'next/server';
import {
  CheckoutHttpError,
  getOptionalSupabaseAdmin,
  verifyRazorpaySignature,
} from '@/lib/checkout/serverRazorpay';

interface VerifyBody {
  razorpay_order_id?: string;
  razorpay_payment_id?: string;
  razorpay_signature?: string;
  orderNumber?: string;
}

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as VerifyBody;
    const orderId = body.razorpay_order_id?.trim() ?? '';
    const paymentId = body.razorpay_payment_id?.trim() ?? '';
    const signature = body.razorpay_signature?.trim() ?? '';

    if (!orderId || !paymentId || !signature) {
      throw new CheckoutHttpError(400, 'Missing Razorpay payment confirmation fields.');
    }

    if (!verifyRazorpaySignature(orderId, paymentId, signature)) {
      throw new CheckoutHttpError(400, 'Payment signature verification failed.');
    }

    const authHeader = request.headers.get('authorization');
    const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;
    const adminDb = getOptionalSupabaseAdmin();

    if (token && adminDb) {
      const { data: userData } = await adminDb.auth.getUser(token);
      const userId = userData.user?.id;
      if (userId) {
        const { data: order } = await adminDb
          .from('orders')
          .select('id, order_number, user_id, payment_status, order_items(*)')
          .eq('razorpay_order_id', orderId)
          .eq('user_id', userId)
          .maybeSingle();

        if (order) {
          if (order.payment_status !== 'paid') {
            await adminDb
              .from('orders')
              .update({
                payment_status: 'paid',
                razorpay_payment_id: paymentId,
                razorpay_signature: signature,
              })
              .eq('id', order.id);

            const items = (order.order_items ?? []) as Array<{
              item_type: string;
              pattern_id: string | null;
              variant_id: string | null;
              quantity: number;
            }>;

            for (const item of items) {
              if (item.item_type === 'digital' && item.pattern_id) {
                await adminDb.from('entitlements').upsert(
                  {
                    user_id: order.user_id,
                    pattern_id: item.pattern_id,
                    order_id: order.id,
                    source: 'purchased',
                    max_downloads: 5,
                  },
                  { onConflict: 'user_id,pattern_id', ignoreDuplicates: true }
                );
              }
              if (item.item_type === 'physical' && item.variant_id) {
                const { data: v } = await adminDb
                  .from('product_variants')
                  .select('stock')
                  .eq('id', item.variant_id)
                  .maybeSingle();
                if (v) {
                  const nextStock = Math.max(0, Number(v.stock ?? 0) - Number(item.quantity ?? 1));
                  await adminDb
                    .from('product_variants')
                    .update({ stock: nextStock })
                    .eq('id', item.variant_id);
                }
              }
            }

            await adminDb.from('bag_items').delete().eq('user_id', order.user_id);
          }

          return NextResponse.json({
            orderNumber: String(order.order_number),
            status: 'paid',
            paymentId,
          });
        }
      }
    }

    return NextResponse.json({
      orderNumber: body.orderNumber?.trim() || orderId,
      status: 'paid',
      paymentId,
    });
  } catch (err) {
    if (err instanceof CheckoutHttpError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error('[api/checkout/verify]', err);
    return NextResponse.json({ error: 'Could not verify payment.' }, { status: 500 });
  }
}
