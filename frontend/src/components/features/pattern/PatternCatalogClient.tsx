'use client';

import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ChevronDown, SlidersHorizontal } from 'lucide-react';
import { PatternCard } from './PatternCard';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { Drawer } from '@/components/ui/Drawer';
import { CardGridSkeleton } from '@/components/ui/Skeleton';
import { EmptyState, ErrorState } from '@/components/ui/StateViews';
import {
  ADULT_TOP_SIZE_OPTIONS,
  PATTERN_CATEGORY_SIZE_PRESETS,
  TROUSER_SIZE_OPTIONS,
  patternMatchesSizeFilter,
} from '@/lib/config';
import { getPatterns } from '@/lib/data';
import { cn } from '@/lib/cn';
import type {
  Pattern,
  PatternCategory,
  PatternCategorySlug,
  PatternFilters,
  PatternFormat,
} from '@/types';

interface PatternCatalogClientProps {
  categories: PatternCategory[];
  fixedCategory?: PatternCategorySlug;
  initialPatterns: Pattern[];
}

const FORMAT_OPTIONS: Array<{ value: string; label: string }> = [
  { value: 'all', label: 'All formats' },
  { value: 'PDF', label: 'PDF (A0 / A4)' },
  { value: 'XLSX', label: 'XLSX (Excel)' },
  { value: 'AI', label: 'AI (Illustrator)' },
  { value: 'CDR', label: 'CDR (CorelDRAW)' },
];

const SORT_OPTIONS: Array<{ value: string; label: string }> = [
  { value: 'featured', label: 'Featured' },
  { value: 'price-asc', label: 'Price: Low to high' },
  { value: 'price-desc', label: 'Price: High to low' },
  { value: 'title-asc', label: 'Title: A to Z' },
];

export function PatternCatalogClient({
  categories,
  fixedCategory,
  initialPatterns,
}: PatternCatalogClientProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [openSizeGroup, setOpenSizeGroup] = useState<string | null>(null);
  const [patterns, setPatterns] = useState<Pattern[]>(initialPatterns);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [retryToken, setRetryToken] = useState(0);

  const activeCategory = (fixedCategory ??
    (searchParams.get('category') as PatternCategorySlug | null) ??
    'all') as PatternCategorySlug | 'all';
  const activeSize = searchParams.get('size') ?? 'all';
  const activeType = (searchParams.get('type') ?? 'all') as 'all' | 'free' | 'paid';
  const activeFormat = (searchParams.get('format') ?? 'all') as PatternFormat | 'all';
  const activeSort = (searchParams.get('sort') ?? 'featured') as PatternFilters['sort'];

  const hasFilterQuery =
    (!fixedCategory && activeCategory !== 'all') ||
    activeSize !== 'all' ||
    activeType !== 'all' ||
    activeFormat !== 'all' ||
    activeSort !== 'featured';

  const visiblePatterns = useMemo(() => {
    if (activeSize === 'all') return patterns;
    return patterns.filter((p) => patternMatchesSizeFilter(p.sizesCovered, activeSize));
  }, [patterns, activeSize]);

  const updateParams = useCallback(
    (patch: Record<string, string | null>) => {
      const next = new URLSearchParams(searchParams.toString());
      Object.entries(patch).forEach(([key, val]) => {
        if (!val || val === 'all' || (key === 'sort' && val === 'featured')) {
          next.delete(key);
        } else {
          next.set(key, val);
        }
      });
      const qs = next.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [pathname, router, searchParams]
  );

  const clearFilters = useCallback(() => {
    if (fixedCategory) {
      router.replace(pathname, { scroll: false });
    } else {
      router.replace('/patterns', { scroll: false });
    }
  }, [fixedCategory, pathname, router]);

  useEffect(() => {
    let cancelled = false;
    const run = async () => {
      setLoading(true);
      setError(null);
      try {
        const result = await getPatterns({
          category: activeCategory,
          type: activeType,
          format: activeFormat,
          sort: activeSort,
        });
        if (!cancelled) setPatterns(result);
      } catch {
        if (!cancelled) setError('Could not load patterns. Try again.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    run();
    return () => {
      cancelled = true;
    };
  }, [activeCategory, activeType, activeFormat, activeSort, retryToken]);

  const allSizeGroups = useMemo(
    () => [
      { id: 'infants', label: 'Infants', options: PATTERN_CATEGORY_SIZE_PRESETS.infants.options },
      { id: 'kids', label: 'Kids wear', options: PATTERN_CATEGORY_SIZE_PRESETS.kids.options },
      { id: 'adults', label: 'Adults (32–48)', options: ADULT_TOP_SIZE_OPTIONS },
      { id: 'trouser', label: 'Trouser (26–42)', options: TROUSER_SIZE_OPTIONS },
    ],
    []
  );

  const filterPanel = useMemo(
    () => (
      <div className="space-y-5">
        <div>
          <div className="mb-2 flex items-center justify-between gap-2">
            <p className="text-[13px] font-bold text-ink">Size</p>
            {activeSize !== 'all' && (
              <button
                type="button"
                onClick={() => updateParams({ size: null })}
                className="text-[12px] font-medium text-gold-text underline underline-offset-2 cursor-pointer"
              >
                Reset
              </button>
            )}
          </div>

          {activeCategory !== 'all' ? (
            <div className="flex flex-wrap gap-1.5">
              {(PATTERN_CATEGORY_SIZE_PRESETS[activeCategory]?.options ?? []).map((sz) => {
                const selected = activeSize === sz;
                return (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => updateParams({ size: selected ? null : sz })}
                    aria-pressed={selected}
                    className={cn(
                      'rounded-[5px] border px-2.5 py-1 text-[12px] font-medium transition-colors duration-150 cursor-pointer',
                      selected
                        ? 'border-ink bg-ink text-paper'
                        : 'border-line bg-cream text-ink hover:border-ink'
                    )}
                  >
                    {sz}
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="divide-y divide-line rounded-[6px] border border-line bg-cream/60">
              {allSizeGroups.map((group) => {
                const options = group.options ?? [];
                const hasActiveInGroup = options.includes(activeSize);
                const isOpen = openSizeGroup === group.id || hasActiveInGroup;
                return (
                  <div key={group.id}>
                    <button
                      type="button"
                      onClick={() => setOpenSizeGroup(isOpen ? null : group.id)}
                      aria-expanded={isOpen}
                      className="flex w-full items-center justify-between px-3 py-2 text-left text-[13px] font-semibold text-ink hover:bg-cream cursor-pointer"
                    >
                      <span>
                        {group.label}
                        {hasActiveInGroup && (
                          <span className="ml-1.5 text-[12px] font-medium text-gold-text">
                            ({activeSize})
                          </span>
                        )}
                      </span>
                      <ChevronDown
                        className={cn(
                          'h-4 w-4 text-muted transition-transform duration-150',
                          isOpen && 'rotate-180'
                        )}
                        strokeWidth={1.6}
                      />
                    </button>
                    {isOpen && (
                      <div className="flex flex-wrap gap-1.5 px-3 pb-3 pt-1">
                        {options.map((sz) => {
                          const selected = activeSize === sz;
                          return (
                            <button
                              key={sz}
                              type="button"
                              onClick={() => updateParams({ size: selected ? null : sz })}
                              aria-pressed={selected}
                              className={cn(
                                'rounded-[5px] border px-2 py-1 text-[12px] font-medium transition-colors duration-150 cursor-pointer',
                                selected
                                  ? 'border-ink bg-ink text-paper'
                                  : 'border-line bg-paper text-ink hover:border-ink'
                              )}
                            >
                              {sz}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div>
          <p className="mb-2 text-[13px] font-bold text-ink">Pricing</p>
          <div className="space-y-1">
            {[
              { value: 'all', label: 'All resources' },
              { value: 'free', label: 'Free downloads' },
              { value: 'paid', label: 'Paid pattern kits' },
            ].map((opt) => (
              <label
                key={opt.value}
                className="flex min-h-[32px] cursor-pointer items-center gap-2.5 text-[14px] text-ink"
              >
                <input
                  type="radio"
                  name="pattern-type"
                  checked={activeType === opt.value}
                  onChange={() => updateParams({ type: opt.value })}
                  className="h-4 w-4 accent-ink"
                />
                <span>{opt.label}</span>
              </label>
            ))}
          </div>
        </div>

        <Select
          label="File format"
          value={activeFormat}
          onChange={(e) => updateParams({ format: e.target.value })}
          options={FORMAT_OPTIONS}
        />

        <Select
          label="Sort by"
          value={activeSort ?? 'featured'}
          onChange={(e) => updateParams({ sort: e.target.value })}
          options={SORT_OPTIONS}
        />

        {hasFilterQuery && (
          <Button variant="secondary" size="sm" className="w-full" onClick={clearFilters}>
            Clear filters
          </Button>
        )}
      </div>
    ),
    [
      activeCategory,
      activeFormat,
      activeSize,
      activeSort,
      activeType,
      allSizeGroups,
      clearFilters,
      hasFilterQuery,
      openSizeGroup,
      updateParams,
    ]
  );

  return (
    <div>
      {/* Top category chips: All, Infants, Kids wear, Men, Women */}
      <nav aria-label="Pattern categories" className="mb-6 border-b border-line pb-5">
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/patterns"
            className={cn(
              'inline-flex items-center rounded-[6px] border px-3.5 py-1.5 text-[14px] font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold',
              !fixedCategory && activeCategory === 'all'
                ? 'border-ink bg-ink text-paper'
                : 'border-line bg-paper text-ink hover:border-ink'
            )}
          >
            All
          </Link>
          {categories.map((cat) => {
            const isActive = fixedCategory === cat.slug || activeCategory === cat.slug;
            return (
              <Link
                key={cat.slug}
                href={`/patterns/${cat.slug}`}
                className={cn(
                  'inline-flex items-center rounded-[6px] border px-3.5 py-1.5 text-[14px] font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold',
                  isActive
                    ? 'border-ink bg-ink text-paper'
                    : 'border-line bg-paper text-ink hover:border-ink'
                )}
              >
                {cat.name}
              </Link>
            );
          })}
        </div>
      </nav>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Desktop left filter column */}
        <aside className="hidden lg:col-span-3 lg:block">
          <div className="rounded-[10px] border border-line bg-paper p-5">{filterPanel}</div>
        </aside>

        {/* Main listing */}
        <div className="lg:col-span-9">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <p className="text-[14px] font-medium text-muted tabular-nums">
              {loading
                ? 'Updating results...'
                : `${visiblePatterns.length} ${visiblePatterns.length === 1 ? 'pattern' : 'patterns'} found`}
            </p>

            <Button
              variant="secondary"
              size="sm"
              className="lg:hidden"
              onClick={() => setMobileFiltersOpen(true)}
            >
              <SlidersHorizontal className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
              Filters
            </Button>
          </div>

          {error ? (
            <ErrorState message={error} onRetry={() => setRetryToken((t) => t + 1)} />
          ) : loading ? (
            <CardGridSkeleton count={6} />
          ) : visiblePatterns.length === 0 ? (
            <EmptyState
              title="No patterns match those filters"
              description="Try changing the pricing, file format, size or category selection."
              actionLabel="Clear filters"
              onAction={clearFilters}
            />
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {visiblePatterns.map((pattern) => (
                <PatternCard key={pattern.id} pattern={pattern} />
              ))}
            </div>
          )}
        </div>
      </div>

      <Drawer
        open={mobileFiltersOpen}
        onOpenChange={setMobileFiltersOpen}
        title="Filter patterns"
        side="left"
      >
        {filterPanel}
      </Drawer>
    </div>
  );
}
