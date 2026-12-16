import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Container } from '@/components/layout/Container';
import { DynamicPostDetail } from '@/components/features/journal/DynamicPostDetail';
import { getPost, getPosts } from '@/lib/supabase/serverCatalog';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const post = await getPost(slug);
  if (!post) return { title: 'Journal Article' };
  return {
    title: post.title,
    description: post.excerpt,
  };
}

function JournalDetailFallback() {
  return (
    <div className="bg-cream py-12 md:py-16">
      <Container>
        <div className="mx-auto max-w-3xl space-y-6">
          <div className="h-4 w-48 rounded-[6px] bg-placeholder animate-pulse" />
          <div className="h-10 w-3/4 rounded-[6px] bg-placeholder animate-pulse" />
          <div className="h-72 w-full rounded-[10px] bg-placeholder animate-pulse" />
          <div className="space-y-3">
            <div className="h-4 w-full rounded-[6px] bg-placeholder animate-pulse" />
            <div className="h-4 w-5/6 rounded-[6px] bg-placeholder animate-pulse" />
            <div className="h-4 w-2/3 rounded-[6px] bg-placeholder animate-pulse" />
          </div>
        </div>
      </Container>
    </div>
  );
}

async function JournalArticleContent({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const post = await getPost(slug);
  const allPosts = await getPosts();
  const related = post ? allPosts.filter((p) => p.id !== post.id).slice(0, 3) : [];

  return (
    <DynamicPostDetail
      slug={slug}
      initialPost={post}
      initialRelated={related}
    />
  );
}

export default function JournalArticlePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <Suspense fallback={<JournalDetailFallback />}>
      <JournalArticleContent params={params} />
    </Suspense>
  );
}
