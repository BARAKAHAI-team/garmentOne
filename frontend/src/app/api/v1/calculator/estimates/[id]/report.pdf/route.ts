import { NextResponse } from 'next/server';
import { verifyCalculatorBearerToken } from '@/lib/calculator/server/auth';
import { generateEstimatePdf } from '@/lib/calculator/server/reports/pdf';
import {
  getCalculatorStore,
  resolveVersionFieldMeta,
} from '@/lib/calculator/server/service';

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await verifyCalculatorBearerToken(req);
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const { id } = await context.params;
    const store = getCalculatorStore();
    const est = await store.getEstimateForUser(String(id), auth.user.id);
    if (!est) {
      return NextResponse.json({ error: 'Estimate not found' }, { status: 404 });
    }

    const fieldMeta = await resolveVersionFieldMeta(store, est.lines);
    const pdfBuffer = await generateEstimatePdf(est, fieldMeta);

    return new NextResponse(new Uint8Array(pdfBuffer), {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${est.reference_no}.pdf"`,
      },
    });
  } catch (err) {
    console.error('[api/v1/calculator/estimates/[id]/report.pdf]', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
