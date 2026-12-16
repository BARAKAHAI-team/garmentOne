import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { Container } from '@/components/layout/Container';
import { Breadcrumbs } from '@/components/ui/Breadcrumbs';
import { CardGridSkeleton } from '@/components/ui/Skeleton';
import { PatternCatalogClient } from '@/components/features/pattern/PatternCatalogClient';
import { getPatternCategories, getPatterns } from '@/lib/supabase/serverCatalog';
import type { PatternCategorySlug } from '@/types';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ category: string }>;
}): Promise<Metadata> {
  const { category } = await params;
  const categories = await getPatternCategories();
  const current = categories.find((c) => c.slug === category);
  if (!current) {
    return { title: 'Patterns' };
  }
  return {
    title: `${current.name} Patterns`,
    description: current.description,
  };
}

export default async function PatternCategoryPage({
  params,
}: {
  params: Promise<{ category: string }>;
}) {
  const { category } = await params;
  const categories = await getPatternCategories();
  const current = categories.find((c) => c.slug === category);

  if (!current) {
    notFound();
  }

  const initialPatterns = await getPatterns({ category: current.slug as PatternCategorySlug });

  return (
    <div className="bg-cream py-12 md:py-16">
      <Container>
        <Breadcrumbs
          items={[
            { label: 'Home', href: '/' },
            { label: 'Patterns & Kits', href: '/patterns' },
            { label: current.name },
          ]}
        />

        <div className="mb-8 max-w-2xl">
          <h1 className="font-heading-section text-[clamp(2rem,1.4rem+1.6vw,3rem)] text-ink">
            {current.name} patterns
          </h1>
          <p className="mt-3 text-[15px] text-muted">{current.description}</p>
        </div>

        <Suspense fallback={<CardGridSkeleton count={6} />}>
          <PatternCatalogClient
            categories={categories}
            fixedCategory={current.slug}
            initialPatterns={initialPatterns}
          />
        </Suspense>
      </Container>
    </div>
  );
}
