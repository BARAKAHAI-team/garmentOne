'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { PostCard } from '@/components/features/journal/PostCard';
import { CardGridSkeleton } from '@/components/ui/Skeleton';
import { EmptyState, ErrorState } from '@/components/ui/StateViews';
import { getPosts } from '@/lib/data';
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

  return (
    <div>
      <nav aria-label="Journal categories" className="mb-10 border-b border-line">
        <div className="flex flex-wrap gap-6" role="tablist">
          {CATEGORIES.map((cat) => {
            const active = activeCategory === cat.value;
            return (
              <button
                key={cat.value}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => selectCategory(cat.value)}
                className={cn(
                  'min-h-[44px] border-b-2 -mb-px pb-3 pt-2 text-[15px] font-medium transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold',
                  active
                    ? 'border-gold text-ink'
                    : 'border-transparent text-muted hover:text-ink'
                )}
              >
                {cat.label}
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
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {posts.map((post) => (
            <PostCard key={post.id} post={post} />
          ))}
        </div>
      )}
    </div>
  );
}
