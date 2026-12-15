import type { Metadata } from 'next';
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

export default async function JournalArticlePage({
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
