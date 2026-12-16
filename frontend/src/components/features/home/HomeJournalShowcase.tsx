'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Card } from '@/components/ui/Card';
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
          setPosts(list.slice(0, 4));
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const leadPost = posts[0];
  const secondaryPosts = posts.slice(1, 4);

  if (!leadPost) return null;

  return (
    <div className="grid grid-cols-1 items-stretch gap-8 lg:grid-cols-12 lg:gap-10">
      {/* Left: Featured dispatch card */}
      <Reveal className="lg:col-span-6">
        <article className="h-full">
          <Card interactive className="flex h-full flex-col">
            <Link
              href={`/journal/${leadPost.slug}`}
              className="group flex h-full flex-col focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-gold"
            >
              <div className="overflow-hidden border-b border-line">
                <JournalCover
                  post={leadPost}
                  className="transition-transform duration-300 ease-out group-hover:scale-[1.03]"
                />
              </div>

              <div className="flex flex-1 flex-col p-6">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[13px]">
                  <span className="font-medium text-gold-text">{leadPost.category}</span>
                  <div className="flex items-center gap-3 text-muted tabular-nums">
                    <time dateTime={leadPost.publishedAt}>
                      {formatDate(leadPost.publishedAt)}
                    </time>
                    <span>{leadPost.readTimeMinutes} min read</span>
                  </div>
                </div>

                <h3 className="font-heading-line mt-3 text-ink underline decoration-transparent decoration-2 underline-offset-[6px] transition-colors duration-150 group-hover:text-gold-text group-hover:decoration-gold group-focus-visible:decoration-gold">
                  {leadPost.title}
                </h3>

                <p className="mt-3 flex-1 text-[15px] leading-[1.6] text-muted">
                  {leadPost.excerpt}
                </p>

                <div className="mt-5 flex items-center justify-between border-t border-line pt-4 text-[14px]">
                  <span className="text-ink">By {leadPost.author}</span>
                  <span className="font-medium text-gold-text decoration-gold-text underline-offset-4 group-hover:underline">
                    Read article
                  </span>
                </div>
              </div>
            </Link>
          </Card>
        </article>
      </Reveal>

      {/* Right: Structured trade dispatch index */}
      {secondaryPosts.length > 0 && (
        <div className="flex flex-col justify-between divide-y divide-line border-y border-line lg:col-span-6">
          {secondaryPosts.map((post, idx) => (
            <Reveal key={post.id} delayMs={idx * 75} className="flex flex-1 flex-col justify-center">
              <article className="h-full">
                <Link
                  href={`/journal/${post.slug}`}
                  className="group flex h-full items-center gap-5 px-2 py-5 transition-colors duration-150 hover:bg-paper sm:px-4 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-gold"
                >
                  <div className="hidden w-32 shrink-0 overflow-hidden rounded-[6px] border border-line sm:block">
                    <JournalCover
                      post={post}
                      className="p-2 transition-transform duration-300 ease-out group-hover:scale-[1.04]"
                    />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[13px]">
                      <span className="font-medium text-gold-text">{post.category}</span>
                      <div className="flex items-center gap-3 text-muted tabular-nums">
                        <time dateTime={post.publishedAt}>
                          {formatDate(post.publishedAt)}
                        </time>
                        <span>{post.readTimeMinutes} min</span>
                      </div>
                    </div>

                    <h3 className="mt-1.5 text-[18px] font-semibold leading-snug text-ink underline decoration-transparent decoration-2 underline-offset-[5px] transition-colors duration-150 group-hover:text-gold-text group-hover:decoration-gold group-focus-visible:decoration-gold">
                      {post.title}
                    </h3>

                    <p className="mt-1.5 line-clamp-2 text-[14px] leading-[1.55] text-muted">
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
