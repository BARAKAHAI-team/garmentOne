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

function PatternCategoryFallback() {
  return (
    <div className="space-y-8">
      <div className="max-w-2xl space-y-3">
        <div className="h-4 w-48 rounded-[6px] bg-placeholder animate-pulse" />
        <div className="h-10 w-72 rounded-[6px] bg-placeholder animate-pulse" />
        <div className="h-5 w-full max-w-xl rounded-[6px] bg-placeholder animate-pulse" />
      </div>
      <CardGridSkeleton count={6} />
    </div>
  );
}

async function PatternCategoryContent({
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
    <>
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

      <PatternCatalogClient
        categories={categories}
        fixedCategory={current.slug}
        initialPatterns={initialPatterns}
      />
    </>
  );
}

export default function PatternCategoryPage({
  params,
}: {
  params: Promise<{ category: string }>;
}) {
  return (
    <div className="bg-cream py-12 md:py-16">
      <Container>
        <Suspense fallback={<PatternCategoryFallback />}>
          <PatternCategoryContent params={params} />
        </Suspense>
      </Container>
    </div>
  );
}
