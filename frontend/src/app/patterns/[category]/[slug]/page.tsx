import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Container, Section } from '@/components/layout/Container';
import { Breadcrumbs } from '@/components/ui/Breadcrumbs';
import { PatternDetailClient } from '@/components/features/pattern/PatternDetailClient';
import { PatternCard } from '@/components/features/pattern/PatternCard';
import { getPattern, getRelatedPatterns } from '@/lib/data';
import type { PatternCategorySlug } from '@/types';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ category: string; slug: string }>;
}): Promise<Metadata> {
  const { category, slug } = await params;
  const pattern = await getPattern(slug, category as PatternCategorySlug);
  if (!pattern) return { title: 'Pattern not found' };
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

  if (!pattern) {
    notFound();
  }

  const related = await getRelatedPatterns(pattern, 3);

  return (
    <>
      <div className="py-[44px] md:py-[64px]">
        <Container>
          <Breadcrumbs
            items={[
              { label: 'Home', href: '/' },
              { label: 'Patterns & Kits', href: '/patterns' },
              { label: pattern.categoryLabel, href: `/patterns/${pattern.category}` },
              { label: pattern.title },
            ]}
          />

          <PatternDetailClient pattern={pattern} />
        </Container>
      </div>

      {related.length > 0 && (
        <Section tone="cream">
          <h2 className="text-[24px] font-black tracking-[-0.02em] text-ink">
            Related patterns
          </h2>
          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {related.map((item) => (
              <PatternCard key={item.id} pattern={item} />
            ))}
          </div>
        </Section>
      )}
    </>
  );
}
