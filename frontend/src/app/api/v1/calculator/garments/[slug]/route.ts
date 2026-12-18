import { NextResponse } from 'next/server';
import { toPublicDefinition } from '@/lib/calculator/server/engine';
import { getCalculatorStore } from '@/lib/calculator/server/service';

export async function GET(
  req: Request,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const store = getCalculatorStore();
    const garment = await store.getPublishedGarment(String(slug ?? '').trim());
    if (!garment) {
      return NextResponse.json({ error: 'Garment not found' }, { status: 404 });
    }

    const etag = `"${garment.definitionHash.slice(0, 16)}-v${garment.versionNo}"`;
    if (req.headers.get('if-none-match') === etag) {
      return new NextResponse(null, {
        status: 304,
        headers: {
          'Cache-Control': 'public, max-age=300',
          ETag: etag,
        },
      });
    }

    return NextResponse.json(toPublicDefinition(garment.definition), {
      headers: {
        'Cache-Control': 'public, max-age=300',
        ETag: etag,
      },
    });
  } catch (err) {
    console.error('[api/v1/calculator/garments/[slug]]', err);
    return NextResponse.json(
      { error: 'Could not load garment definition.' },
      { status: 500 }
    );
  }
}
