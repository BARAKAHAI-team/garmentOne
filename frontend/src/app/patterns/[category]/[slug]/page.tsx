import type { Metadata } from 'next';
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

export default async function PatternDetailPage({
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
