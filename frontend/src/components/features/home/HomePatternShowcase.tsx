'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { PatternCard } from '@/components/features/pattern/PatternCard';
import { Reveal } from '@/components/ui/Reveal';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { PATTERN_CATEGORY_SIZE_PRESETS } from '@/lib/config';
import { getPatternCategories, getPatterns } from '@/lib/data';
import { formatSizeRange } from '@/lib/format';
import { cn } from '@/lib/cn';
import type { Pattern, PatternCategory, PatternCategorySlug } from '@/types';

const PATTERN_CATEGORY_MEDIA: Record<
  PatternCategorySlug,
  { src: string; alt: string }
> = {
  infants: {
    src: '/images/pat-kids-romper.jpg',
    alt: 'Infant wrap romper pattern blocks and soft organic cotton fabric',
  },
  kids: {
    src: '/images/cat-kids-india.jpg',
    alt: 'Kids cotton apparel stacks and graded children pattern pieces from 2–3 years to 14–16 years',
  },
  mens: {
    src: '/images/cat-mens-india.jpg',
    alt: 'Men’s shirt and kurta cotton fabrics with graded pattern blocks from XXS to 4XL',
  },
  womens: {
    src: '/images/cat-womens-india.jpg',
    alt: 'Women’s kurta and dress fabrics with graded pattern blocks from XXS to 4XL',
  },
};

export function HomePatternCategories({
  categories: initialCategories,
  patterns: initialPatterns,
}: {
  categories: PatternCategory[];
  patterns: Pattern[];
}) {
  const [categories, setCategories] = useState<PatternCategory[]>(initialCategories);
  const [patterns, setPatterns] = useState<Pattern[]>(initialPatterns);

  useEffect(() => {
    let active = true;
    Promise.all([getPatternCategories(), getPatterns({ sort: 'featured' })])
      .then(([cats, pats]) => {
        if (!active) return;
        setCategories(cats);
        setPatterns(pats);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const lineStats = useMemo(() => {
    const map = new Map<PatternCategorySlug, { count: number; sizeSummary: string }>();
    for (const cat of categories) {
      const matches = patterns.filter((p) => p.category === cat.slug);
      const firstRange = matches[0]
        ? formatSizeRange(matches[0].sizesCovered)
        : formatSizeRange(PATTERN_CATEGORY_SIZE_PRESETS[cat.slug]?.summary ?? '');
      map.set(cat.slug, { count: matches.length, sizeSummary: firstRange });
    }
    return map;
  }, [categories, patterns]);

  return (
    <div>
      <Reveal>
        <SectionHeading
          title="Pattern categories"
          description="Graded patterns across Infants, Kids wear, Men and Women sizing."
          actionLabel="All patterns"
          actionHref="/patterns"
        />
      </Reveal>

      <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {categories.map((cat, idx) => {
          const stat = lineStats.get(cat.slug);
          return (
            <Reveal key={cat.slug} delayMs={idx * 65} className="h-full">
              <Link
                href={`/patterns/${cat.slug}`}
                className="group flex h-full flex-col overflow-hidden rounded-[10px] border border-line bg-paper transition-colors duration-150 hover:border-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
              >
                <div className="relative aspect-[4/3] w-full overflow-hidden border-b border-line bg-placeholder">
                  <Image
                    src={PATTERN_CATEGORY_MEDIA[cat.slug]?.src ?? '/images/cat-mens-india.jpg'}
                    alt={PATTERN_CATEGORY_MEDIA[cat.slug]?.alt ?? cat.name}
                    fill
                    sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                    className="object-contain p-2 transition-transform duration-300 ease-out group-hover:scale-[1.02]"
                  />
                </div>

                <div className="flex flex-1 flex-col p-5">
                  <h3 className="text-[19px] font-semibold leading-snug text-ink transition-colors duration-150 group-hover:text-gold-text">
                    {cat.name}
                  </h3>
                  <p className="mt-2 flex-1 text-[14px] leading-[1.55] text-muted">
                    {cat.description}
                  </p>

                  {stat && stat.count > 0 && (
                    <div className="mt-4 flex items-center justify-between gap-2 border-t border-line pt-3 text-[13px] tabular-nums">
                      <span className="font-medium text-ink">
                        {stat.count} {stat.count === 1 ? 'pattern' : 'patterns'}
                      </span>
                      {stat.sizeSummary && (
                        <span className="text-muted">{stat.sizeSummary}</span>
                      )}
                    </div>
                  )}
                </div>
              </Link>
            </Reveal>
          );
        })}
      </div>
    </div>
  );
}

export function HomePatternShowcase({
  categories: initialCategories,
  patterns: initialPatterns,
}: {
  categories: PatternCategory[];
  patterns: Pattern[];
}) {
  const [selectedTab, setSelectedTab] = useState<'all' | PatternCategorySlug>('all');
  const [categories, setCategories] = useState<PatternCategory[]>(initialCategories);
  const [patterns, setPatterns] = useState<Pattern[]>(initialPatterns);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  useEffect(() => {
    let active = true;
    Promise.all([getPatternCategories(), getPatterns({ sort: 'featured' })])
      .then(([cats, pats]) => {
        if (!active) return;
        setCategories(cats);
        setPatterns(pats);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const tabs = useMemo(
    () => [
      { id: 'all' as const, label: 'All featured' },
      ...categories.map((c) => ({ id: c.slug, label: c.name })),
    ],
    [categories]
  );

  const displayedPatterns = useMemo(() => {
    if (selectedTab === 'all') {
      const featured = patterns.filter((p) => p.featured);
      return (featured.length > 0 ? featured : patterns).slice(0, 4);
    }
    return patterns.filter((p) => p.category === selectedTab).slice(0, 4);
  }, [patterns, selectedTab]);

  const handleTabKeyDown = (e: React.KeyboardEvent, idx: number) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft' && e.key !== 'Home' && e.key !== 'End') {
      return;
    }
    e.preventDefault();
    let nextIdx = idx;
    if (e.key === 'ArrowRight') nextIdx = (idx + 1) % tabs.length;
    if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + tabs.length) % tabs.length;
    if (e.key === 'Home') nextIdx = 0;
    if (e.key === 'End') nextIdx = tabs.length - 1;
    const target = tabs[nextIdx];
    if (target) {
      setSelectedTab(target.id);
      tabRefs.current[nextIdx]?.focus();
    }
  };

  const activeCategoryObj =
    selectedTab === 'all' ? null : categories.find((c) => c.slug === selectedTab) ?? null;

  return (
    <div>
      <Reveal>
        <SectionHeading
          title="Featured patterns"
          description="Download A4 home-printer and A0 plotter sheets or order folded brown-paper copies across India."
          actionLabel={activeCategoryObj ? `View ${activeCategoryObj.name}` : 'View all patterns'}
          actionHref={activeCategoryObj ? `/patterns/${activeCategoryObj.slug}` : '/patterns'}
        />
      </Reveal>

      <div className="mt-6 flex flex-wrap gap-6 border-b border-line" role="tablist" aria-label="Filter featured patterns">
        {tabs.map((tab, idx) => {
          const active = selectedTab === tab.id;
          return (
            <button
              key={tab.id}
              ref={(el) => {
                tabRefs.current[idx] = el;
              }}
              type="button"
              role="tab"
              aria-selected={active}
              tabIndex={active ? 0 : -1}
              onClick={() => setSelectedTab(tab.id)}
              onKeyDown={(e) => handleTabKeyDown(e, idx)}
              className={cn(
                'min-h-[44px] border-b-2 -mb-px pb-3 pt-2 text-[15px] font-medium transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold',
                active
                  ? 'border-gold text-ink'
                  : 'border-transparent text-muted hover:text-ink'
              )}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      <div
        key={selectedTab}
        role="tabpanel"
        className="animate-g1-tab-in mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4"
      >
        {displayedPatterns.map((pattern, idx) => (
          <Reveal key={pattern.id} delayMs={idx * 65} className="h-full">
            <PatternCard pattern={pattern} />
          </Reveal>
        ))}
      </div>
    </div>
  );
}
