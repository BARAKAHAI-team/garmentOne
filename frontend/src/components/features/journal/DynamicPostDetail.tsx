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
      <div className="py-[44px] md:py-[64px]">
        <Container>
          <div className="mx-auto max-w-prose space-y-4">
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
          <div className="mx-auto max-w-lg rounded-[6px] border border-line bg-white p-8 text-center">
            <h1 className="text-[28px] font-black text-ink">Article not found</h1>
            <p className="mt-2 text-[14px] text-muted">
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
      <article className="py-[44px] md:py-[64px]">
        <Container>
          <Breadcrumbs
            items={[
              { label: 'Home', href: '/' },
              { label: 'Industry Journal', href: '/journal' },
              { label: post.title },
            ]}
          />

          <div className="mx-auto max-w-prose">
            <p className="text-[13px] font-bold text-muted">
              {post.category} · {formatDate(post.publishedAt)} · {post.readTimeMinutes} min read
            </p>

            <h1 className="mt-3 text-[32px] font-black leading-[1.1] tracking-[-0.03em] text-ink md:text-[40px]">
              {post.title}
            </h1>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-4 border-b border-line pb-5">
              <p className="text-[14px] font-medium text-muted">By {post.author}</p>
              <ShareArticleButton title={post.title} />
            </div>

            <div className="mt-6 overflow-hidden rounded-[6px] border border-line">
              <ProductImage
                src={post.image}
                alt={post.title}
                type={post.illustration}
                sizes="(max-width: 768px) 100vw, 700px"
                priority
              />
            </div>

            <div className="mt-8 space-y-6 text-[18px] leading-[1.7] text-ink">
              {post.body.map((block, idx) => {
                if (block.type === 'heading') {
                  return (
                    <h2
                      key={idx}
                      className="pt-2 text-[24px] font-extrabold leading-[1.2] tracking-[-0.02em] text-ink"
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
                    <ul key={idx} className="list-disc space-y-2 pl-6">
                      {block.items.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  );
                }
                return (
                  <blockquote
                    key={idx}
                    className="border-l-4 border-gold bg-cream px-5 py-4 text-[17px] leading-[1.6] text-ink"
                  >
                    <p>{block.text}</p>
                    {block.attribution && (
                      <footer className="mt-2 text-[13px] font-bold text-muted">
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
        <Section tone="cream">
          <h2 className="text-[24px] font-black tracking-[-0.02em] text-ink">
            Related articles
          </h2>
          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {related.map((item) => (
              <PostCard key={item.id} post={item} />
            ))}
          </div>
        </Section>
      )}
    </>
  );
}
