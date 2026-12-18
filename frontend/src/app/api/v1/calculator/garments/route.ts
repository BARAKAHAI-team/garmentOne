import { NextResponse } from 'next/server';
import { calculatorEnv } from '@/lib/calculator/server/config';
import { getCalculatorStore } from '@/lib/calculator/server/service';

export async function GET() {
  try {
    const store = getCalculatorStore();
    const garments = await store.listPublishedGarments();
    return NextResponse.json({
      features: { contrast: calculatorEnv.CALC_CONTRAST_ENABLED },
      garments,
    });
  } catch (err) {
    console.error('[api/v1/calculator/garments]', err);
    return NextResponse.json(
      { error: 'Could not load garments list.' },
      { status: 500 }
    );
  }
}
