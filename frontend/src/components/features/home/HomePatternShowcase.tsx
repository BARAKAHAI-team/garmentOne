'use client';

import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { PatternCard } from '@/components/features/pattern/PatternCard';
import { PatternBlockDrawing } from '@/components/graphics/PatternBlockDrawing';
import { getPatternCategories, getPatterns } from '@/lib/data';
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
      const firstSize = matches[0]?.sizesCovered.split('(')[0].trim() ?? '';
      map.set(cat.slug, { count: matches.length, sizeSummary: firstSize });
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

  return (
    <div className="space-y-16 md:space-y-20">
      {/* §6 Garment-line index: sticky left editorial intro + hairline list rows */}
      <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-12">
        <div className="lg:col-span-4 lg:sticky lg:top-24 lg:self-start">
          <h2 className="font-heading-section text-ink">
            Production blocks by garment line
          </h2>
          <p className="mt-4 text-[16px] leading-[1.6] text-muted">
            Browse graded slopers, vector templates and Excel BOM sheets with instant digital access or brown-sheet prints.
          </p>
          <div className="mt-6">
            <Link
              href="/patterns"
              className="inline-flex min-h-[44px] items-center text-[15px] font-medium text-gold-text underline underline-offset-4 transition-colors duration-150 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
            >
              View full catalog
            </Link>
          </div>
        </div>

        <div className="lg:col-span-8">
          <div className="divide-y divide-line border-y border-line">
            {categories.map((cat) => {
              const stat = lineStats.get(cat.slug);
              const metaLine =
                stat && stat.count > 0
                  ? `${stat.count} ${stat.count === 1 ? 'block' : 'blocks'}${stat.sizeSummary ? `, ${stat.sizeSummary}` : ''}`
                  : null;

              return (
                <Link
                  key={cat.slug}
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
                    {metaLine && (
                      <p className="mt-2 text-[14px] text-ink tabular-nums">{metaLine}</p>
                    )}
                  </div>

                  <div className="shrink-0 text-ink transition-colors duration-150 group-hover:text-gold-text group-focus-visible:text-gold-text">
                    <PatternBlockDrawing
                      type={cat.illustration}
                      className="h-14 w-14 sm:h-[72px] sm:w-[72px]"
                    />
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </div>

      {/* §7 Featured patterns: underline tabs + 4:5 pattern sheet grid */}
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

          <Link
            href={selectedTab === 'all' ? '/patterns' : `/patterns/${selectedTab}`}
            className="inline-flex min-h-[44px] items-center pb-2 text-[15px] font-medium text-gold-text underline underline-offset-4 transition-colors duration-150 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold sm:pb-3"
          >
            Browse all patterns
          </Link>
        </div>

        <div
          role="tabpanel"
          className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4"
        >
          {displayedPatterns.map((pattern) => (
            <PatternCard key={pattern.id} pattern={pattern} />
          ))}
        </div>
      </div>
    </div>
  );
}
