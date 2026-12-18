import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Container } from '@/components/layout/Container';
import { DynamicPatternDetail } from '@/components/features/pattern/DynamicPatternDetail';
import { getPattern, getRelatedPatterns } from '@/lib/supabase/serverCatalog';
import type { PatternCategorySlug } from '@/types';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ category: string; slug: string }>;
}): Promise<Metadata> {
  const { category, slug } = await params;
  const pattern = await getPattern(slug, category as PatternCategorySlug);
  if (!pattern) return { title: 'Pattern Details' };
  return {
    title: pattern.title,
    description: pattern.shortDescription,
  };
}

function PatternDetailFallback() {
  return (
    <div className="bg-cream py-12 md:py-16">
      <Container>
        <div className="mb-6 h-4 w-56 rounded-[6px] bg-placeholder animate-pulse" />
        <div className="grid gap-10 lg:grid-cols-12">
          <div className="h-[420px] rounded-[10px] bg-placeholder animate-pulse lg:col-span-6" />
          <div className="space-y-4 lg:col-span-6">
            <div className="h-9 w-3/4 rounded-[6px] bg-placeholder animate-pulse" />
            <div className="h-5 w-full rounded-[6px] bg-placeholder animate-pulse" />
            <div className="h-28 w-full rounded-[10px] bg-placeholder animate-pulse" />
            <div className="h-11 w-48 rounded-[10px] bg-placeholder animate-pulse" />
          </div>
        </div>
      </Container>
    </div>
  );
}

async function PatternDetailContent({
  params,
}: {
  params: Promise<{ category: string; slug: string }>;
}) {
  const { category, slug } = await params;
  const pattern = await getPattern(slug, category as PatternCategorySlug);
  const related = pattern ? await getRelatedPatterns(pattern, 3) : [];

  return (
    <DynamicPatternDetail
      category={category as PatternCategorySlug}
      slug={slug}
      initialPattern={pattern}
      initialRelated={related}
    />
  );
}

export default function PatternDetailPage({
  params,
}: {
  params: Promise<{ category: string; slug: string }>;
}) {
  return (
    <Suspense fallback={<PatternDetailFallback />}>
      <PatternDetailContent params={params} />
    </Suspense>
  );
}
