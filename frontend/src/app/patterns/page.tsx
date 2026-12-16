import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Container } from '@/components/layout/Container';
import { Breadcrumbs } from '@/components/ui/Breadcrumbs';
import { CardGridSkeleton } from '@/components/ui/Skeleton';
import { PatternCatalogClient } from '@/components/features/pattern/PatternCatalogClient';
import { getPatternCategories, getPatterns } from '@/lib/supabase/serverCatalog';

export const metadata: Metadata = {
  title: 'Patterns & Digital Kits',
  description:
    'Browse graded garment patterns, vector design files and Excel measurement templates for apparel production.',
};

export default async function PatternsPage() {
  const [categories, initialPatterns] = await Promise.all([
    getPatternCategories(),
    getPatterns(),
  ]);

  return (
    <div className="bg-cream py-12 md:py-16">
      <Container>
        <Breadcrumbs items={[{ label: 'Home', href: '/' }, { label: 'Patterns & Kits' }]} />

        <div className="mb-8 max-w-2xl">
          <h1 className="font-heading-section text-[clamp(2rem,1.4rem+1.6vw,3rem)] text-ink">
            Patterns and digital kits
          </h1>
          <p className="mt-3 text-[15px] text-muted">
            Graded garment blocks, vector templates and Excel measurement sheets ready for sample rooms and production lines.
          </p>
        </div>

        <Suspense fallback={<CardGridSkeleton count={6} />}>
          <PatternCatalogClient categories={categories} initialPatterns={initialPatterns} />
        </Suspense>
      </Container>
    </div>
  );
}
