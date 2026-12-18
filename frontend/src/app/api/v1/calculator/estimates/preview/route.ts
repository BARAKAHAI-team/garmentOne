import { NextResponse } from 'next/server';
import {
  evaluateLines,
  getCalculatorStore,
  readBoundedJsonBody,
} from '@/lib/calculator/server/service';
import { estimateRequestSchema } from '@/lib/calculator/server/validators';

export async function POST(req: Request) {
  try {
    const bodyResult = await readBoundedJsonBody(req);
    if (!bodyResult.ok) return bodyResult.response;

    const parsed = estimateRequestSchema.safeParse(bodyResult.data);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: 'Malformed preview payload',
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
      if (evalRes.badAssignment) {
        return NextResponse.json({ error: evalRes.badAssignment.message }, { status: 422 });
      }
      return NextResponse.json(
        { status: 'invalid', line_errors: evalRes.lineErrors },
        { status: 200 }
      );
    }

    return NextResponse.json(
      {
        status: 'ok',
        meta: parsed.data.meta ?? {},
        lines: evalRes.lines.map((l, idx) => ({
          position: idx,
          label: l.label,
          garment_slug: l.garment.slug,
          garment_name: l.garment.name,
          version_no: l.garment.versionNo,
          quantity: l.quantity,
          result: l.result,
        })),
        totals: evalRes.totals,
      },
      { status: 200 }
    );
  } catch (err) {
    console.error('[api/v1/calculator/estimates/preview]', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
