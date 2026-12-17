import { cache } from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import type { Article } from '@/types/journal';
import { api, ApiError } from '@/lib/api';
import { publicEnv } from '@/lib/env';
import { Unavailable } from '@/components/ui/feedback';
import ArticleView from '@/components/journal/article';
import { Comments } from '@/components/journal/comments';
import { Cards } from '@/components/journal/cards';
import { pictureUrl } from '@/components/journal/picture';
type Props = { params: Promise<{ slug: string }> };

const getArticle = cache(async (slug: string) => {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 120) notFound();
  try {
    return await api<Article>('/posts/' + slug);
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) notFound();
    return null;
  }
});
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const story = await getArticle((await params).slug);
  if (!story) return { title: 'Article unavailable', robots: { index: false } };
  const title = story.seo_title || story.title,
    description = story.seo_description || story.excerpt;
  const url = publicEnv.siteUrl + '/journal/' + story.slug;
  const images = story.cover_url ? [{ url: pictureUrl(story.cover_url, 1200), alt: story.cover_alt }] : [];
  return {
    title,
    description,
    alternates: { canonical: url },
    keywords: story.tags.map((t) => t.name),
    openGraph: {
      title,
      description,
      type: 'article',
      url,
      images,
      authors: [story.author],
      publishedTime: story.publish_at ?? undefined,
      modifiedTime: story.updated_at,
    },
    twitter: { card: images.length ? 'summary_large_image' : 'summary', title, description, images },
  };
}
export default async function Reader({ params }: Props) {
  const story = await getArticle((await params).slug);
  if (!story)
    return (
      <div className="shell">
        <Unavailable />
      </div>
    );
  return (
    <div className="shell reader">
      <Link className="back" href="/journal">
        <ArrowLeft size={16} /> Back to journal
      </Link>
      <ArticleView story={story} />
      <Comments
        enabled={story.comments_enabled}
        total={story.comment_count}
        slug={story.slug}
        key={story.slug}
      />
      {story.related.length > 0 && (
        <section className="related">
          <h2>Keep reading</h2>
          <Cards stories={story.related} />
        </section>
      )}
    </div>
  );
}
