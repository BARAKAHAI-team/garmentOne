import { NextResponse } from 'next/server';
import { getOptionalSupabaseAdmin } from '@/lib/checkout/serverRazorpay';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const orderNumber = searchParams.get('orderNumber')?.trim() ?? '';
  const slug = searchParams.get('slug')?.trim() ?? '';

  if (!slug) {
    return NextResponse.json({ error: 'Missing item slug.' }, { status: 400 });
  }

  const sb = getOptionalSupabaseAdmin();
  if (!sb) {
    return NextResponse.json({ error: 'Download service unavailable.' }, { status: 503 });
  }

  if (orderNumber) {
    const { data: order } = await sb
      .from('orders')
      .select('id, payment_status')
      .eq('order_number', orderNumber)
      .maybeSingle();

    if (order && order.payment_status !== 'paid') {
      return NextResponse.json(
        { error: 'Payment has not been completed for this order.' },
        { status: 403 }
      );
    }
  }

  const { data: prod } = await sb
    .from('products')
    .select('slug, name, size_chart')
    .eq('slug', slug)
    .maybeSingle();

  const chart = prod?.size_chart as {
    printFile?: { fileName?: string; url?: string } | null;
  } | null;

  if (chart?.printFile?.url) {
    return NextResponse.json({
      downloadUrl: chart.printFile.url,
      fileName: chart.printFile.fileName || `${slug}-print-artwork`,
    });
  }

  return NextResponse.json({ error: 'No print file found for this item.' }, { status: 404 });
}
