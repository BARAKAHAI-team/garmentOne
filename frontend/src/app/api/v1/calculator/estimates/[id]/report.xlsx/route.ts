import { NextResponse } from 'next/server';
import { verifyCalculatorBearerToken } from '@/lib/calculator/server/auth';
import { generateEstimateXlsx } from '@/lib/calculator/server/reports/xlsx';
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
    const xlsxBuffer = await generateEstimateXlsx(est, fieldMeta);

    return new NextResponse(new Uint8Array(xlsxBuffer), {
      status: 200,
      headers: {
        'Content-Type':
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="${est.reference_no}.xlsx"`,
      },
    });
  } catch (err) {
    console.error('[api/v1/calculator/estimates/[id]/report.xlsx]', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
