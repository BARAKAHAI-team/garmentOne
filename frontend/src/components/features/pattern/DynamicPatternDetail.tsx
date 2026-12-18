'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Container, Section } from '@/components/layout/Container';
import { Breadcrumbs } from '@/components/ui/Breadcrumbs';
import { buttonClasses } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import { PatternDetailClient } from './PatternDetailClient';
import { PatternCard } from './PatternCard';
import { getPattern, getRelatedPatterns } from '@/lib/data';
import type { Pattern, PatternCategorySlug } from '@/types';

export function DynamicPatternDetail({
  category,
  slug,
  initialPattern,
  initialRelated,
}: {
  category: PatternCategorySlug;
  slug: string;
  initialPattern: Pattern | null;
  initialRelated: Pattern[];
}) {
  const [pattern, setPattern] = useState<Pattern | null>(initialPattern);
  const [related, setRelated] = useState<Pattern[]>(initialRelated);
  const [loading, setLoading] = useState(!initialPattern);

  useEffect(() => {
    let active = true;
    getPattern(slug, category)
      .then(async (found) => {
        if (!active) return;
        if (found) {
          setPattern(found);
          const rel = await getRelatedPatterns(found, 3);
          if (active) setRelated(rel);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [category, slug]);

  if (loading) {
    return (
      <div className="py-[44px] md:py-[64px]">
        <Container>
          <Skeleton className="mb-6 h-5 w-64" />
          <Skeleton className="h-[420px] w-full" />
        </Container>
      </div>
    );
  }

  if (!pattern) {
    return (
      <div className="py-[64px]">
        <Container>
          <div className="mx-auto max-w-lg rounded-[6px] border border-line bg-white p-8 text-center">
            <h1 className="text-[28px] font-black text-ink">Pattern not found</h1>
            <p className="mt-2 text-[14px] text-muted">
              This pattern could not be found or is no longer published.
            </p>
            <div className="mt-6 flex justify-center gap-3">
              <Link href="/patterns" className={buttonClasses({ variant: 'primary' })}>
                Browse patterns
              </Link>
            </div>
          </div>
        </Container>
      </div>
    );
  }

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
