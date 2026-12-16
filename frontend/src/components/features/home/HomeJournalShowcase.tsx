'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { JournalCover } from '@/components/graphics/JournalCover';
import { Reveal } from '@/components/ui/Reveal';
import { getPosts } from '@/lib/data';
import { formatDate } from '@/lib/format';
import type { Post } from '@/types';

export function HomeJournalShowcase({ initialPosts }: { initialPosts: Post[] }) {
  const [posts, setPosts] = useState<Post[]>(initialPosts);

  useEffect(() => {
    let active = true;
    getPosts()
      .then((list) => {
        if (active) {
          setPosts(list.slice(0, 3));
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const leadPost = posts[0];
  const secondaryPosts = posts.slice(1, 3);

  if (!leadPost) return null;

  return (
    <div className="space-y-10">
      {/* Featured editorial lead: large cover left, typography right */}
      <Reveal>
        <article>
          <Link
            href={`/journal/${leadPost.slug}`}
            className="group grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-10 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-gold"
          >
            <div className="overflow-hidden lg:col-span-6">
              <JournalCover
                post={leadPost}
                className="transition-transform duration-300 ease-out group-hover:scale-[1.02]"
              />
            </div>

            <div className="lg:col-span-6">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[14px]">
                <span className="font-medium text-gold-text">{leadPost.category}</span>
                <time dateTime={leadPost.publishedAt} className="text-muted tabular-nums">
                  {formatDate(leadPost.publishedAt)}
                </time>
              </div>

              <h3 className="font-heading-section mt-3 text-ink underline decoration-transparent decoration-2 underline-offset-[6px] transition-colors duration-150 group-hover:text-gold-text group-hover:decoration-gold group-focus-visible:decoration-gold">
                {leadPost.title}
              </h3>

              <p className="mt-4 max-w-[54ch] text-[16px] leading-[1.6] text-muted">
                {leadPost.excerpt}
              </p>

              <p className="mt-5 text-[14px] text-ink">By {leadPost.author}</p>
            </div>
          </Link>
        </article>
      </Reveal>

      {/* Two compact text-only rows separated by hairlines */}
      {secondaryPosts.length > 0 && (
        <div className="divide-y divide-line border-y border-line">
          {secondaryPosts.map((post, idx) => (
            <Reveal key={post.id} delayMs={idx * 80}>
              <article>
                <Link
                  href={`/journal/${post.slug}`}
                  className="group grid grid-cols-1 gap-3 py-6 transition-colors duration-150 hover:bg-paper/60 md:grid-cols-12 md:items-baseline md:gap-8 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-gold"
                >
                  <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1 text-[14px] md:col-span-3">
                    <time dateTime={post.publishedAt} className="text-ink tabular-nums">
                      {formatDate(post.publishedAt)}
                    </time>
                    <span className="font-medium text-gold-text">{post.category}</span>
                  </div>

                  <div className="md:col-span-9">
                    <h3 className="font-heading-line text-ink underline decoration-transparent decoration-2 underline-offset-[6px] transition-colors duration-150 group-hover:text-gold-text group-hover:decoration-gold group-focus-visible:decoration-gold">
                      {post.title}
                    </h3>
                    <p className="mt-2 max-w-[62ch] text-[15px] leading-[1.55] text-muted">
                      {post.excerpt}
                    </p>
                  </div>
                </Link>
              </article>
            </Reveal>
          ))}
        </div>
      )}
    </div>
  );
}
