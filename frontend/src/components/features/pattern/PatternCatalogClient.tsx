'use client';

import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { SlidersHorizontal } from 'lucide-react';
import { PatternCard } from './PatternCard';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { Drawer } from '@/components/ui/Drawer';
import { CardGridSkeleton } from '@/components/ui/Skeleton';
import { EmptyState, ErrorState } from '@/components/ui/StateViews';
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
  const [patterns, setPatterns] = useState<Pattern[]>(initialPatterns);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [retryToken, setRetryToken] = useState(0);

  const activeCategory = (fixedCategory ??
    (searchParams.get('category') as PatternCategorySlug | null) ??
    'all') as PatternCategorySlug | 'all';
  const activeType = (searchParams.get('type') ?? 'all') as 'all' | 'free' | 'paid';
  const activeFormat = (searchParams.get('format') ?? 'all') as PatternFormat | 'all';
  const activeSort = (searchParams.get('sort') ?? 'featured') as PatternFilters['sort'];

  const hasFilterQuery =
    (!fixedCategory && activeCategory !== 'all') ||
    activeType !== 'all' ||
    activeFormat !== 'all' ||
    activeSort !== 'featured';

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

  const filterPanel = useMemo(
    () => (
      <div className="space-y-6">
        {!fixedCategory && (
          <div>
            <p className="mb-2.5 text-[13px] font-bold text-ink">Category</p>
            <div className="space-y-1.5">
              {[
                { slug: 'all', name: 'All categories' },
                ...categories.map((c) => ({ slug: c.slug, name: c.name })),
              ].map((cat) => (
                <label
                  key={cat.slug}
                  className="flex min-h-[36px] cursor-pointer items-center gap-2.5 text-[14px] text-ink"
                >
                  <input
                    type="radio"
                    name="pattern-category"
                    checked={activeCategory === cat.slug}
                    onChange={() => updateParams({ category: cat.slug })}
                    className="h-4 w-4 accent-ink"
                  />
                  <span>{cat.name}</span>
                </label>
              ))}
            </div>
          </div>
        )}

        <div>
          <p className="mb-2.5 text-[13px] font-bold text-ink">Pricing</p>
          <div className="space-y-1.5">
            {[
              { value: 'all', label: 'All resources' },
              { value: 'free', label: 'Free downloads' },
              { value: 'paid', label: 'Paid pattern kits' },
            ].map((opt) => (
              <label
                key={opt.value}
                className="flex min-h-[36px] cursor-pointer items-center gap-2.5 text-[14px] text-ink"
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
      activeSort,
      activeType,
      categories,
      clearFilters,
      fixedCategory,
      hasFilterQuery,
      updateParams,
    ]
  );

  return (
    <div>
      {/* Horizontal category text-tab links */}
      <nav aria-label="Pattern categories" className="mb-8 border-b border-line">
        <div className="flex flex-wrap gap-6">
          <Link
            href="/patterns"
            className={cn(
              'relative pb-3 text-[14px] font-bold transition-colors duration-150',
              !fixedCategory && activeCategory === 'all'
                ? 'text-ink'
                : 'text-muted hover:text-ink'
            )}
          >
            All patterns
            {!fixedCategory && activeCategory === 'all' && (
              <motion.span
                layoutId="pattern-category-tab"
                transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                className="absolute bottom-[-1px] left-0 right-0 h-[2px] bg-gold-deep"
              />
            )}
          </Link>
          {categories.map((cat) => {
            const isActive = fixedCategory === cat.slug || activeCategory === cat.slug;
            return (
              <Link
                key={cat.slug}
                href={`/patterns/${cat.slug}`}
                className={cn(
                  'relative pb-3 text-[14px] font-bold transition-colors duration-150',
                  isActive ? 'text-ink' : 'text-muted hover:text-ink'
                )}
              >
                {cat.name}
                {isActive && (
                  <motion.span
                    layoutId="pattern-category-tab"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute bottom-[-1px] left-0 right-0 h-[2px] bg-gold-deep"
                  />
                )}
              </Link>
            );
          })}
        </div>
      </nav>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Desktop left filter column */}
        <aside className="hidden lg:col-span-3 lg:block">
          <div className="rounded-[6px] border border-line bg-white p-5">{filterPanel}</div>
        </aside>

        {/* Main listing */}
        <div className="lg:col-span-9">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <p className="text-[14px] font-medium text-muted">
              {loading
                ? 'Updating results...'
                : `${patterns.length} ${patterns.length === 1 ? 'pattern' : 'patterns'} found`}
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
          ) : patterns.length === 0 ? (
            <EmptyState
              title="No patterns match those filters"
              description="Try changing the pricing, file format or category selection."
              actionLabel="Clear filters"
              onAction={clearFilters}
            />
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {patterns.map((pattern) => (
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
