'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import { PatternCard } from '@/components/features/pattern/PatternCard';
import { Card } from '@/components/ui/Card';
import { ProductImage } from '@/components/ui/ProductImage';
import { buttonClasses } from '@/components/ui/Button';
import { getPatternCategories, getPatterns } from '@/lib/data';
import { cn } from '@/lib/cn';
import type { Pattern, PatternCategory, PatternCategorySlug } from '@/types';

const CATEGORY_THUMBNAILS: Record<PatternCategorySlug, string> = {
  mens: '/images/cat-mens.jpg',
  womens: '/images/cat-womens.jpg',
  kids: '/images/cat-kids.jpg',
  innerwear: '/images/cat-activewear.jpg',
};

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

  useEffect(() => {
    let active = true;
    Promise.all([getPatternCategories(), getPatterns({ sort: 'featured' })])
      .then(([cats, pats]) => {
        if (!active) return;
        if (cats.length > 0) setCategories(cats);
        if (pats.length > 0) setPatterns(pats);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const displayedPatterns = useMemo(() => {
    if (selectedTab === 'all') {
      const featured = patterns.filter((p) => p.featured);
      return (featured.length > 0 ? featured : patterns).slice(0, 4);
    }
    return patterns.filter((p) => p.category === selectedTab).slice(0, 4);
  }, [patterns, selectedTab]);

  return (
    <div className="space-y-8">
      {/* Category visual cards with real studio thumbnails */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {categories.map((cat) => (
          <Card key={cat.slug} interactive className="group flex flex-col">
            <Link
              href={`/patterns/${cat.slug}`}
              className="block focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
            >
              <ProductImage
                src={CATEGORY_THUMBNAILS[cat.slug]}
                alt={cat.name}
                type={cat.illustration}
                sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
              />
            </Link>
            <div className="flex flex-1 flex-col p-4">
              <h3 className="text-[17px] font-extrabold text-ink">
                <Link href={`/patterns/${cat.slug}`} className="hover:text-gold-text">
                  {cat.name}
                </Link>
              </h3>
              <p className="mt-1.5 flex-1 text-[13px] text-muted">{cat.description}</p>
              <Link
                href={`/patterns/${cat.slug}`}
                className="mt-4 inline-flex items-center gap-1 text-[13px] font-bold text-gold-text group-hover:text-ink"
              >
                <span>Explore line</span>
                <ArrowRight
                  className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-1"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              </Link>
            </div>
          </Card>
        ))}
      </div>

      {/* Interactive animated filter tabs for featured patterns */}
      <div className="space-y-5 pt-2">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-line pb-3">
          <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Filter featured patterns">
            {[
              { id: 'all' as const, label: 'Featured' },
              ...categories.map((c) => ({ id: c.slug, label: c.name })),
            ].map((tab) => {
              const active = selectedTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSelectedTab(tab.id)}
                  className={cn(
                    'relative rounded-[6px] px-3.5 py-2 text-[13px] font-bold transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink',
                    active ? 'text-ink' : 'text-muted hover:text-ink'
                  )}
                >
                  {active && (
                    <motion.span
                      layoutId="home-pattern-tab"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-[6px] border border-notice-border bg-gold-tint"
                    />
                  )}
                  <span className="relative z-10">{tab.label}</span>
                </button>
              );
            })}
          </div>

          <Link
            href={selectedTab === 'all' ? '/patterns' : `/patterns/${selectedTab}`}
            className={buttonClasses({ variant: 'secondary', size: 'sm' })}
          >
            Browse all {selectedTab === 'all' ? 'patterns' : 'in category'}
          </Link>
        </div>

        <motion.div
          key={selectedTab}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
          className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
        >
          {displayedPatterns.map((pattern) => (
            <PatternCard key={pattern.id} pattern={pattern} />
          ))}
        </motion.div>
      </div>
    </div>
  );
}
