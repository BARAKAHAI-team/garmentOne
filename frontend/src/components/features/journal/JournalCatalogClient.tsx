'use client';

import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { PostCard } from './PostCard';
import { ProductImage } from '@/components/ui/ProductImage';
import { CardGridSkeleton } from '@/components/ui/Skeleton';
import { EmptyState, ErrorState } from '@/components/ui/StateViews';
import { getPosts } from '@/lib/data';
import { formatDate } from '@/lib/format';
import { cn } from '@/lib/cn';
import type { Post, PostCategory } from '@/types';

const CATEGORIES: Array<{ value: PostCategory | 'all'; label: string }> = [
  { value: 'all', label: 'All articles' },
  { value: 'Market Watch', label: 'Market Watch' },
  { value: 'Pattern Room', label: 'Pattern Room' },
  { value: 'Production', label: 'Production' },
  { value: 'Sourcing', label: 'Sourcing' },
];

export function JournalCatalogClient({ initialPosts }: { initialPosts: Post[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const activeCategory = (searchParams.get('category') ?? 'all') as PostCategory | 'all';
  const [posts, setPosts] = useState<Post[]>(initialPosts);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [retryToken, setRetryToken] = useState(0);

  const selectCategory = (cat: PostCategory | 'all') => {
    const next = new URLSearchParams(searchParams.toString());
    if (cat === 'all') next.delete('category');
    else next.set('category', cat);
    const qs = next.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const list = await getPosts(activeCategory);
        if (!cancelled) setPosts(list);
      } catch {
        if (!cancelled) setError('Could not load journal articles.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [activeCategory, retryToken]);

  const featured = posts.find((p) => p.featured) ?? posts[0];
  const rest = featured ? posts.filter((p) => p.id !== featured.id) : posts;

  return (
    <div>
      <nav aria-label="Journal categories" className="mb-8 border-b border-line">
        <div className="flex flex-wrap gap-6">
          {CATEGORIES.map((cat) => {
            const active = activeCategory === cat.value;
            return (
              <button
                key={cat.value}
                type="button"
                onClick={() => selectCategory(cat.value)}
                className={cn(
                  'relative pb-3 text-[14px] font-bold transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink',
                  active ? 'text-ink' : 'text-muted hover:text-ink'
                )}
              >
                {cat.label}
                {active && (
                  <motion.span
                    layoutId="journal-category-tab"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute bottom-[-1px] left-0 right-0 h-[2px] bg-gold-deep"
                  />
                )}
              </button>
            );
          })}
        </div>
      </nav>

      {error ? (
        <ErrorState message={error} onRetry={() => setRetryToken((t) => t + 1)} />
      ) : loading ? (
        <CardGridSkeleton count={6} />
      ) : posts.length === 0 ? (
        <EmptyState
          title="No articles in this category"
          description="Try viewing all articles in the industry journal."
          actionLabel="Show all articles"
          onAction={() => selectCategory('all')}
        />
      ) : (
        <div className="space-y-8">
          {featured && (
            <article className="overflow-hidden rounded-[6px] border border-line bg-white transition-colors duration-150 hover:border-ink">
              <div className="grid grid-cols-1 lg:grid-cols-12">
                <Link href={`/journal/${featured.slug}`} className="lg:col-span-5">
                  <ProductImage
                    src={featured.image}
                    alt={featured.title}
                    type={featured.illustration}
                    className="h-full"
                  />
                </Link>
                <div className="flex flex-col justify-center p-6 lg:col-span-7">
                  <p className="text-[13px] font-medium text-muted">
                    {featured.category} · {formatDate(featured.publishedAt)} · {featured.readTimeMinutes} min read
                  </p>
                  <h2 className="mt-2 text-[24px] font-black leading-[1.15] tracking-[-0.02em] text-ink md:text-[28px]">
                    <Link href={`/journal/${featured.slug}`} className="hover:text-gold-text">
                      {featured.title}
                    </Link>
                  </h2>
                  <p className="mt-3 text-[15px] leading-relaxed text-muted">{featured.excerpt}</p>
                  <div className="mt-5">
                    <Link
                      href={`/journal/${featured.slug}`}
                      className="text-[14px] font-bold text-gold-text hover:underline underline-offset-4"
                    >
                      Read article
                    </Link>
                  </div>
                </div>
              </div>
            </article>
          )}

          {rest.length > 0 && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {rest.map((post) => (
                <PostCard key={post.id} post={post} />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
