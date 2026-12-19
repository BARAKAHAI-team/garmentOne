'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Container, Section } from '@/components/layout/Container';
import { Breadcrumbs } from '@/components/ui/Breadcrumbs';
import { buttonClasses } from '@/components/ui/Button';
import { JournalCover } from '@/components/graphics/JournalCover';
import { Skeleton } from '@/components/ui/Skeleton';
import { JournalComments } from './JournalComments';
import { PostCard } from './PostCard';
import { ShareArticleButton } from './ShareArticleButton';
import { getPost, getPosts } from '@/lib/data';
import { formatDate } from '@/lib/format';
import type { Post } from '@/types';

export function DynamicPostDetail({
  slug,
  initialPost,
  initialRelated,
}: {
  slug: string;
  initialPost: Post | null;
  initialRelated: Post[];
}) {
  const [post, setPost] = useState<Post | null>(initialPost);
  const [related, setRelated] = useState<Post[]>(initialRelated);
  const [loading, setLoading] = useState(!initialPost);

  useEffect(() => {
    let active = true;
    getPost(slug)
      .then(async (found) => {
        if (!active) return;
        if (found) {
          setPost(found);
          const all = await getPosts();
          if (active) {
            setRelated(all.filter((p) => p.slug !== found.slug).slice(0, 3));
          }
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slug]);

  if (loading) {
    return (
      <div className="py-10 md:py-14">
        <Container>
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
            <div className="space-y-4 lg:col-span-8">
              <Skeleton className="h-5 w-48" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-72 w-full" />
            </div>
            <div className="space-y-4 lg:col-span-4">
              <Skeleton className="h-44 w-full" />
              <Skeleton className="h-48 w-full" />
            </div>
          </div>
        </Container>
      </div>
    );
  }

  if (!post) {
    return (
      <div className="py-12 md:py-16">
        <Container>
          <div className="mx-auto max-w-lg rounded-[10px] border border-line bg-paper p-8 text-center">
            <h1 className="font-heading-section text-ink">Article not found</h1>
            <p className="mt-2 text-[15px] text-muted">
              This journal post could not be found or is unpublished.
            </p>
            <div className="mt-6 flex justify-center gap-3">
              <Link href="/journal" className={buttonClasses({ variant: 'primary' })}>
                Back to journal
              </Link>
            </div>
          </div>
        </Container>
      </div>
    );
  }

  const headings = post.body.filter(
    (block): block is { type: 'heading'; text: string } => block.type === 'heading'
  );

  return (
    <>
      <article className="py-7 md:py-10">
        <Container>
          <Breadcrumbs
            items={[
              { label: 'Home', href: '/' },
              { label: 'Industry journal', href: '/journal' },
              { label: post.title },
            ]}
          />

          <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-12">
            <div className="lg:col-span-8">
              <p className="text-[14px] font-medium text-muted tabular-nums">
                {post.category}, <time dateTime={post.publishedAt}>{formatDate(post.publishedAt)}</time>, {post.readTimeMinutes} min read
              </p>

              <h1 className="font-heading-section mt-3 text-ink">{post.title}</h1>

              <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-b border-line pb-5">
                <p className="text-[15px] text-muted">By {post.author}</p>
                <ShareArticleButton title={post.title} />
              </div>

              <div className="mt-6 overflow-hidden rounded-[10px] border border-line">
                <JournalCover post={post} priority />
              </div>

              <div className="font-journal-prose mt-7 space-y-5 text-[18px] leading-[1.7] text-ink">
                {post.body.map((block, idx) => {
                  if (block.type === 'heading') {
                    return (
                      <h2
                        key={idx}
                        id={`sec-${idx}`}
                        className="font-heading-line scroll-mt-24 pt-4 text-ink"
                      >
                        {block.text}
                      </h2>
                    );
                  }
                  if (block.type === 'paragraph') {
                    return <p key={idx}>{block.text}</p>;
                  }
                  if (block.type === 'list') {
                    return (
                      <ul key={idx} className="list-disc space-y-2.5 pl-6">
                        {block.items.map((item) => (
                          <li key={item}>{item}</li>
                        ))}
                      </ul>
                    );
                  }
                  return (
                    <blockquote
                      key={idx}
                      className="border-l-2 border-gold pl-5 py-1 text-[19px] italic leading-[1.65] text-ink"
                    >
                      <p>{block.text}</p>
                      {block.attribution && (
                        <footer className="mt-2 font-sans text-[14px] not-italic text-muted">
                          — {block.attribution}
                        </footer>
                      )}
                    </blockquote>
                  );
                })}
              </div>

              <JournalComments post={post} />
            </div>

            <aside className="space-y-5 lg:sticky lg:top-[96px] lg:col-span-4">
              <div className="rounded-[10px] border border-line bg-paper p-5">
                <p className="text-[13px] font-semibold text-gold-text">In this guide</p>
                <p className="mt-2 text-[14px] leading-[1.55] text-muted">{post.excerpt}</p>
                {headings.length > 0 && (
                  <ul className="mt-4 space-y-2 border-t border-line pt-3 text-[14px]">
                    {post.body.map((block, idx) =>
                      block.type === 'heading' ? (
                        <li key={idx}>
                          <a
                            href={`#sec-${idx}`}
                            className="text-ink transition-colors duration-150 hover:text-gold-text hover:underline underline-offset-4"
                          >
                            {block.text}
                          </a>
                        </li>
                      ) : null
                    )}
                  </ul>
                )}
              </div>

              <div className="rounded-[10px] border border-line bg-paper p-5">
                <h2 className="text-[16px] font-semibold text-ink">Workshop tools</h2>
                <p className="mt-1.5 text-[14px] leading-[1.55] text-muted">
                  Estimate woven or knit cloth meterage and browse cut-ready graded pattern blocks.
                </p>
                <div className="mt-4 flex flex-col gap-2.5">
                  <Link
                    href="/calculator"
                    className={buttonClasses({ variant: 'primary', size: 'sm', className: 'w-full' })}
                  >
                    Open fabric calculator
                  </Link>
                  <Link
                    href="/patterns"
                    className={buttonClasses({ variant: 'secondary', size: 'sm', className: 'w-full' })}
                  >
                    Browse pattern blocks
                  </Link>
                </div>
              </div>

              {related.length > 0 && (
                <div className="rounded-[10px] border border-line bg-paper p-5">
                  <h2 className="text-[16px] font-semibold text-ink">More dispatches</h2>
                  <ul className="mt-3 divide-y divide-line">
                    {related.map((item) => (
                      <li key={item.id} className="py-3 first:pt-1 last:pb-0">
                        <Link
                          href={`/journal/${item.slug}`}
                          className="group block focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
                        >
                          <p className="text-[14px] font-semibold leading-snug text-ink transition-colors group-hover:text-gold-text">
                            {item.title}
                          </p>
                          <p className="mt-1 text-[12px] text-muted tabular-nums">
                            {item.category}, {item.readTimeMinutes} min read
                          </p>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </aside>
          </div>
        </Container>
      </article>

      {related.length > 0 && (
        <Section tone="white" className="py-8 md:py-10">
          <h2 className="font-heading-section text-ink">Related articles</h2>
          <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {related.map((item) => (
              <PostCard key={item.id} post={item} />
            ))}
          </div>
        </Section>
      )}
    </>
  );
}
