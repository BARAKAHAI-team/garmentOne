'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Container, Section } from '@/components/layout/Container';
import { Breadcrumbs } from '@/components/ui/Breadcrumbs';
import { buttonClasses } from '@/components/ui/Button';
import { ProductImage } from '@/components/ui/ProductImage';
import { Skeleton } from '@/components/ui/Skeleton';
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
      <div className="py-[64px] md:py-[96px]">
        <Container>
          <div className="max-w-[62ch] space-y-4">
            <Skeleton className="h-5 w-48" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-72 w-full" />
          </div>
        </Container>
      </div>
    );
  }

  if (!post) {
    return (
      <div className="py-[64px]">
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

  return (
    <>
      <article className="py-[64px] md:py-[96px]">
        <Container>
          <Breadcrumbs
            items={[
              { label: 'Home', href: '/' },
              { label: 'Industry journal', href: '/journal' },
              { label: post.title },
            ]}
          />

          <div className="max-w-[62ch]">
            <p className="text-[14px] font-medium text-muted tabular-nums">
              {post.category}, <time dateTime={post.publishedAt}>{formatDate(post.publishedAt)}</time>, {post.readTimeMinutes} min read
            </p>

            <h1 className="font-heading-section mt-3 text-ink">{post.title}</h1>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-b border-line pb-5">
              <p className="text-[15px] text-muted">By {post.author}</p>
              <ShareArticleButton title={post.title} />
            </div>

            {post.image && post.image.startsWith('https://') && (
              <div className="mt-8 overflow-hidden border border-line">
                <ProductImage
                  src={post.image}
                  alt={post.title}
                  type={post.illustration}
                  sizes="(max-width: 768px) 100vw, 720px"
                  priority
                />
              </div>
            )}

            <div className="font-journal-prose mt-8 space-y-6 text-[19px] leading-[1.7] text-ink">
              {post.body.map((block, idx) => {
                if (block.type === 'heading') {
                  return (
                    <h2
                      key={idx}
                      className="font-heading-line pt-4 text-ink"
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
          </div>
        </Container>
      </article>

      {related.length > 0 && (
        <Section tone="white">
          <h2 className="font-heading-section text-ink">Related articles</h2>
          <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {related.map((item) => (
              <PostCard key={item.id} post={item} />
            ))}
          </div>
        </Section>
      )}
    </>
  );
}
