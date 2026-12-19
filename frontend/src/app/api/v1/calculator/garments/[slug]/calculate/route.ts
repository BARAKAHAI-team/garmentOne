import { NextResponse } from 'next/server';
import { calculatorEnv } from '@/lib/calculator/server/config';
import { calculate } from '@/lib/calculator/server/engine';
import {
  getCalculatorStore,
  readBoundedJsonBody,
} from '@/lib/calculator/server/service';
import { calculateBodySchema } from '@/lib/calculator/server/validators';

export async function POST(
  req: Request,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const bodyResult = await readBoundedJsonBody(req);
    if (!bodyResult.ok) return bodyResult.response;

    const parsed = calculateBodySchema.safeParse(bodyResult.data);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: 'Malformed calculation payload',
          details: parsed.error.issues.map((i) => ({
            path: i.path.join('.'),
            message: i.message,
          })),
        },
        { status: 422 }
      );
    }

    const { slug } = await context.params;
    const store = getCalculatorStore();
    const garment = await store.getPublishedGarment(String(slug ?? '').trim());
    if (!garment) {
      return NextResponse.json({ error: 'Garment not found' }, { status: 404 });
    }

    const knownFabrics = new Set(garment.definition.fabrics.map((f) => f.key));
    const cleanAssignments = parsed.data.assignments ?? {};
    for (const [pieceKey, fabricKey] of Object.entries(cleanAssignments)) {
      if (!knownFabrics.has(fabricKey)) {
        return NextResponse.json(
          {
            error: 'Malformed assignment payload',
            details: [
              {
                path: `assignments.${pieceKey}`,
                message: `Unknown fabric '${fabricKey}'`,
              },
            ],
          },
          { status: 422 }
        );
      }
    }

    const result = calculate(garment.definition, parsed.data.inputs, cleanAssignments, {
      strict: true,
      breakdownMode: calculatorEnv.CALC_BREAKDOWN_MODE,
      mode: calculatorEnv.CALC_CONTRAST_MODE,
      fabricNames: parsed.data.fabric_names,
      order: parsed.data.order,
    });

    return NextResponse.json(result, { status: 200 });
  } catch (err) {
    console.error('[api/v1/calculator/garments/[slug]/calculate]', err);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
