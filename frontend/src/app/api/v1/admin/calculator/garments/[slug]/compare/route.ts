import { NextResponse } from 'next/server';
import { verifyCalculatorAdminToken } from '@/lib/calculator/server/auth';
import { calculate } from '@/lib/calculator/server/engine';
import { getCalculatorStore, readBoundedJsonBody } from '@/lib/calculator/server/service';
import type { FabricUsedResult } from '@/lib/calculator/server/types';
import { calculateBodySchema } from '@/lib/calculator/server/validators';

export async function POST(
  req: Request,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const auth = await verifyCalculatorAdminToken(req);
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const bodyResult = await readBoundedJsonBody(req);
    if (!bodyResult.ok) return bodyResult.response;

    const parsed = calculateBodySchema.safeParse(bodyResult.data);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: 'Malformed compare payload',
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
    const published = await store.getPublishedGarment(String(slug ?? '').trim());
    if (!published) {
      return NextResponse.json({ error: 'Garment not found' }, { status: 404 });
    }

    const knownFabrics = new Set(published.definition.fabrics.map((f) => f.key));
    for (const [pk, fk] of Object.entries(parsed.data.assignments ?? {})) {
      if (!knownFabrics.has(fk)) {
        return NextResponse.json(
          {
            error: 'Malformed assignment payload',
            details: [{ path: `assignments.${pk}`, message: `Unknown fabric '${fk}'` }],
          },
          { status: 422 }
        );
      }
    }

    const corrected = calculate(published.definition, parsed.data.inputs, parsed.data.assignments, {
      strict: true,
      breakdownMode: 'areas',
      mode: 'corrected',
      fabricNames: parsed.data.fabric_names,
      order: parsed.data.order,
    });

    const excelCompat = calculate(published.definition, parsed.data.inputs, parsed.data.assignments, {
      strict: true,
      breakdownMode: 'areas',
      mode: 'excel_compat',
      fabricNames: parsed.data.fabric_names,
      order: parsed.data.order,
    });

    const differences: Record<
      string,
      {
        label: string;
        used: boolean;
        corrected_cm: number | null;
        excel_compat_cm: number | null;
        diff_cm: number | null;
      }
    > = {};

    for (const fb of published.definition.fabrics) {
      const cFb = corrected.fabrics[fb.key];
      const eFb = excelCompat.fabrics[fb.key];
      const cUsed = Boolean(cFb?.used);
      const eUsed = Boolean(eFb?.used);
      const cCm = cUsed ? (cFb as FabricUsedResult).final_cm : null;
      const eCm = eUsed ? (eFb as FabricUsedResult).final_cm : null;
      differences[fb.key] = {
        label: fb.label,
        used: cUsed || eUsed,
        corrected_cm: cCm,
        excel_compat_cm: eCm,
        diff_cm: cCm !== null && eCm !== null ? eCm - cCm : null,
      };
    }

    return NextResponse.json({
      slug: published.slug,
      version: published.versionNo,
      status: corrected.status === 'ok' && excelCompat.status === 'ok' ? 'ok' : 'invalid',
      corrected,
      excel_compat: excelCompat,
      differences,
    });
  } catch (err) {
    console.error('[api/v1/admin/calculator/garments/[slug]/compare]', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
