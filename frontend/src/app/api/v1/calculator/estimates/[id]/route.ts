import { NextResponse } from 'next/server';
import { verifyCalculatorBearerToken } from '@/lib/calculator/server/auth';
import { getCalculatorStore } from '@/lib/calculator/server/service';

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

    return NextResponse.json(est);
  } catch (err) {
    console.error('[api/v1/calculator/estimates/[id]]', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
