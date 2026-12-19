import { NextResponse } from 'next/server';
import { verifyCalculatorBearerToken } from '@/lib/calculator/server/auth';
import {
  evaluateLines,
  getCalculatorStore,
  readBoundedJsonBody,
} from '@/lib/calculator/server/service';
import { estimateRequestSchema } from '@/lib/calculator/server/validators';

export async function GET(req: Request) {
  try {
    const auth = await verifyCalculatorBearerToken(req);
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const url = new URL(req.url);
    const page = Math.max(1, Number.parseInt(url.searchParams.get('page') ?? '1', 10) || 1);
    const pageSize = Math.min(
      50,
      Math.max(1, Number.parseInt(url.searchParams.get('page_size') ?? '20', 10) || 20)
    );

    const store = getCalculatorStore();
    const { items, total } = await store.listEstimatesForUser(auth.user.id, page, pageSize);

    return NextResponse.json({
      items,
      page,
      page_size: pageSize,
      total,
    });
  } catch (err) {
    console.error('[api/v1/calculator/estimates GET]', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const auth = await verifyCalculatorBearerToken(req);
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const bodyResult = await readBoundedJsonBody(req);
    if (!bodyResult.ok) return bodyResult.response;

    const parsed = estimateRequestSchema.safeParse(bodyResult.data);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: 'Malformed estimate payload',
          details: parsed.error.issues.map((i) => ({
            path: i.path.join('.'),
            message: i.message,
          })),
        },
        { status: 422 }
      );
    }

    const store = getCalculatorStore();
    const evalRes = await evaluateLines(store, parsed.data.lines);
    if (!evalRes.ok) {
      if (evalRes.unknownGarment) {
        return NextResponse.json(
          { error: `Garment '${evalRes.unknownGarment}' not found` },
          { status: 404 }
        );
      }
      return NextResponse.json(
        {
          error: evalRes.badAssignment?.message ?? 'Invalid estimate measurements',
          line_errors: evalRes.lineErrors,
        },
        { status: 422 }
      );
    }

    const stored = await store.createEstimate({
      userId: auth.user.id,
      meta: parsed.data.meta ?? {},
      totals: evalRes.totals,
      lines: evalRes.lines.map((l, idx) => ({
        garment_version_id: l.garment.versionId,
        garment_slug: l.garment.slug,
        garment_name: l.garment.name,
        version_no: l.garment.versionNo,
        label: l.label,
        quantity: l.quantity,
        inputs: l.inputs,
        assignments: l.assignments,
        fabric_names: l.fabric_names,
        rates: l.rates,
        result: l.result as unknown as Record<string, unknown>,
        position: idx,
      })),
    });

    return NextResponse.json(
      {
        id: stored.id,
        reference_no: stored.reference_no,
        created_at: stored.created_at,
        meta: stored.meta,
        totals: stored.totals,
        lines: stored.lines,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error('[api/v1/calculator/estimates POST]', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
