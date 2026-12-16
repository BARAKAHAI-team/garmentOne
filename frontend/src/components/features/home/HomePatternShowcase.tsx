'use client';

import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { PatternCard } from '@/components/features/pattern/PatternCard';
import { PatternBlockDrawing } from '@/components/graphics/PatternBlockDrawing';
import { Reveal } from '@/components/ui/Reveal';
import { getPatternCategories, getPatterns } from '@/lib/data';
import { formatSizeRange } from '@/lib/format';
import { cn } from '@/lib/cn';
import type { Pattern, PatternCategory, PatternCategorySlug } from '@/types';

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

  const lineStats = useMemo(() => {
    const map = new Map<PatternCategorySlug, { count: number; sizeSummary: string }>();
    for (const cat of categories) {
      const matches = patterns.filter((p) => p.category === cat.slug);
      const firstRange = matches[0] ? formatSizeRange(matches[0].sizesCovered) : '';
      map.set(cat.slug, { count: matches.length, sizeSummary: firstRange });
    }
    return map;
  }, [categories, patterns]);

  const tabs = useMemo(
    () => [
      { id: 'all' as const, label: 'Featured' },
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
    <div className="space-y-16 md:space-y-20">
      {/* §5 Garment-line index: sticky left intro clearing header (72px + 24px) + hairline rows */}
      <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-12">
        <Reveal className="lg:col-span-4 lg:sticky lg:top-[96px] lg:self-start">
          <h2 className="font-heading-section text-ink">
            Production blocks by garment line
          </h2>
          <p className="mt-4 text-[16px] leading-[1.6] text-muted">
            Browse graded slopers, vector templates and Excel BOM sheets with instant digital access or brown&#8209;sheet prints.
          </p>
          <div className="mt-6">
            <Link
              href="/patterns"
              className="inline-flex min-h-[44px] items-center text-[15px] font-medium text-gold-text underline underline-offset-4 transition-colors duration-150 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
            >
              View full catalog
            </Link>
          </div>
        </Reveal>

        <div className="lg:col-span-8">
          <div className="divide-y divide-line border-y border-line">
            {categories.map((cat, idx) => {
              const stat = lineStats.get(cat.slug);
              return (
                <Reveal key={cat.slug} delayMs={idx * 65}>
                  <Link
                    href={`/patterns/${cat.slug}`}
                    className="group flex items-center justify-between gap-6 px-3 py-6 transition-colors duration-150 hover:bg-paper focus-visible:bg-paper focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-gold sm:px-5"
                  >
                    <div className="min-w-0 flex-1">
                      <h3 className="font-heading-line inline-block text-ink underline decoration-transparent decoration-2 underline-offset-[6px] transition-colors duration-150 group-hover:decoration-gold group-focus-visible:decoration-gold">
                        {cat.name}
                      </h3>
                      <p className="mt-2 max-w-xl text-[15px] leading-[1.6] text-muted">
                        {cat.description}
                      </p>
                      {stat && stat.count > 0 && (
                        <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[14px] text-muted tabular-nums">
                          <span className="font-medium text-ink">
                            {stat.count} {stat.count === 1 ? 'block' : 'blocks'}
                          </span>
                          {stat.sizeSummary && <span>{stat.sizeSummary}</span>}
                        </div>
                      )}
                    </div>

                    <div className="shrink-0 text-ink transition-all duration-200 ease-out group-hover:scale-105 group-hover:text-gold group-focus-visible:text-gold">
                      <PatternBlockDrawing
                        type={cat.illustration}
                        className="h-20 w-20 sm:h-24 sm:w-24"
                      />
                    </div>
                  </Link>
                </Reveal>
              );
            })}
          </div>
        </div>
      </div>

      {/* §6 Featured patterns: underline tabs + single-border 4:5 sheet grid */}
      <div className="border-t border-line pt-12">
        <div className="flex flex-col justify-between gap-4 border-b border-line pb-0 sm:flex-row sm:items-end">
          <div
            role="tablist"
            aria-label="Filter featured patterns"
            className="flex flex-wrap gap-6"
          >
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

          {activeCategoryObj && (
            <Link
              href={`/patterns/${activeCategoryObj.slug}`}
              className="inline-flex min-h-[44px] items-center pb-2 text-[15px] font-medium text-gold-text underline underline-offset-4 transition-colors duration-150 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold sm:pb-3"
            >
              View {activeCategoryObj.name}
            </Link>
          )}
        </div>

        <div
          key={selectedTab}
          role="tabpanel"
          className="animate-g1-tab-in mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4"
        >
          {displayedPatterns.map((pattern, idx) => (
            <Reveal key={pattern.id} delayMs={idx * 65}>
              <PatternCard pattern={pattern} />
            </Reveal>
          ))}
        </div>
      </div>
    </div>
  );
}
