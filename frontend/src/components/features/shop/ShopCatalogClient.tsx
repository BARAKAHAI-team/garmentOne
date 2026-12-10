'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { SlidersHorizontal } from 'lucide-react';
import { ProductCard } from './ProductCard';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { Drawer } from '@/components/ui/Drawer';
import { CardGridSkeleton } from '@/components/ui/Skeleton';
import { EmptyState, ErrorState } from '@/components/ui/StateViews';
import { getProducts } from '@/lib/data';
import { cn } from '@/lib/cn';
import type { Product, ProductCategorySlug, ProductFilters } from '@/types';

const CATEGORY_TABS: Array<{ value: ProductCategorySlug | 'all'; label: string }> = [
  { value: 'all', label: 'All products' },
  { value: 'mens', label: "Men's Wear" },
  { value: 'womens', label: "Women's Wear" },
  { value: 'essentials', label: 'Essentials' },
  { value: 'workwear', label: 'Studio Workwear' },
];

const SIZE_OPTIONS = [
  { value: 'all', label: 'All sizes' },
  { value: 'S', label: 'S' },
  { value: 'M', label: 'M' },
  { value: 'L', label: 'L' },
  { value: 'XL', label: 'XL' },
  { value: '30', label: '30' },
  { value: '32', label: '32' },
  { value: '34', label: '34' },
];

const COLOR_OPTIONS = [
  { value: 'all', label: 'All colours' },
  { value: 'Black', label: 'Black' },
  { value: 'White', label: 'White' },
  { value: 'Charcoal', label: 'Charcoal' },
  { value: 'Ecru', label: 'Ecru' },
  { value: 'Ochre', label: 'Ochre' },
  { value: 'Khaki', label: 'Khaki' },
  { value: 'Maroon', label: 'Maroon' },
];

const PRICE_OPTIONS = [
  { value: 'all', label: 'Any price' },
  { value: 'under-800', label: 'Under ₹800' },
  { value: '800-1200', label: '₹800 to ₹1,200' },
  { value: 'over-1200', label: 'Over ₹1,200' },
];

const SORT_OPTIONS = [
  { value: 'featured', label: 'Featured' },
  { value: 'price-asc', label: 'Price: Low to high' },
  { value: 'price-desc', label: 'Price: High to low' },
  { value: 'name-asc', label: 'Name: A to Z' },
];

export function ShopCatalogClient({ initialProducts }: { initialProducts: Product[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [products, setProducts] = useState<Product[]>(initialProducts);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [retryToken, setRetryToken] = useState(0);

  const activeCategory = (searchParams.get('category') ?? 'all') as ProductCategorySlug | 'all';
  const activeSize = searchParams.get('size') ?? 'all';
  const activeColor = searchParams.get('color') ?? 'all';
  const activePrice = (searchParams.get('priceRange') ?? 'all') as NonNullable<
    ProductFilters['priceRange']
  >;
  const activeSort = (searchParams.get('sort') ?? 'featured') as NonNullable<
    ProductFilters['sort']
  >;

  const hasFilterQuery =
    activeCategory !== 'all' ||
    activeSize !== 'all' ||
    activeColor !== 'all' ||
    activePrice !== 'all' ||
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
    router.replace('/shop', { scroll: false });
  }, [router]);

  useEffect(() => {
    let cancelled = false;
    const run = async () => {
      setLoading(true);
      setError(null);
      try {
        const list = await getProducts({
          category: activeCategory,
          size: activeSize,
          color: activeColor,
          priceRange: activePrice,
          sort: activeSort,
        });
        if (!cancelled) setProducts(list);
      } catch {
        if (!cancelled) setError('Could not load products. Try again.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    run();
    return () => {
      cancelled = true;
    };
  }, [activeCategory, activeColor, activePrice, activeSize, activeSort, retryToken]);

  const filterPanel = useMemo(
    () => (
      <div className="space-y-5">
        <Select
          label="Size"
          value={activeSize}
          onChange={(e) => updateParams({ size: e.target.value })}
          options={SIZE_OPTIONS}
        />

        <Select
          label="Colour"
          value={activeColor}
          onChange={(e) => updateParams({ color: e.target.value })}
          options={COLOR_OPTIONS}
        />

        <Select
          label="Price range"
          value={activePrice}
          onChange={(e) => updateParams({ priceRange: e.target.value })}
          options={PRICE_OPTIONS}
        />

        <Select
          label="Sort by"
          value={activeSort}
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
    [activeColor, activePrice, activeSize, activeSort, clearFilters, hasFilterQuery, updateParams]
  );

  return (
    <div>
      <nav aria-label="Shop categories" className="mb-8 border-b border-line">
        <div className="flex flex-wrap gap-6">
          {CATEGORY_TABS.map((cat) => {
            const active = activeCategory === cat.value;
            return (
              <button
                key={cat.value}
                type="button"
                onClick={() => updateParams({ category: cat.value })}
                className={cn(
                  'relative pb-3 text-[14px] font-bold transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink',
                  active ? 'text-ink' : 'text-muted hover:text-ink'
                )}
              >
                {cat.label}
                {active && (
                  <motion.span
                    layoutId="shop-category-tab"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute bottom-[-1px] left-0 right-0 h-[2px] bg-gold-deep"
                  />
                )}
              </button>
            );
          })}
        </div>
      </nav>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <aside className="hidden lg:col-span-3 lg:block">
          <div className="rounded-[6px] border border-line bg-white p-5">{filterPanel}</div>
        </aside>

        <div className="lg:col-span-9">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <p className="text-[14px] font-medium text-muted">
              {loading
                ? 'Updating results...'
                : `${products.length} ${products.length === 1 ? 'product' : 'products'} found`}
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
          ) : products.length === 0 ? (
            <EmptyState
              title="No products match those filters"
              description="Try adjusting the size, colour, category or price range."
              actionLabel="Clear filters"
              onAction={clearFilters}
            />
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {products.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          )}
        </div>
      </div>

      <Drawer
        open={mobileFiltersOpen}
        onOpenChange={setMobileFiltersOpen}
        title="Filter products"
        side="left"
      >
        {filterPanel}
      </Drawer>
    </div>
  );
}
