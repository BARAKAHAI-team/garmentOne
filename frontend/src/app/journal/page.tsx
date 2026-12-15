import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Container } from '@/components/layout/Container';
import { Breadcrumbs } from '@/components/ui/Breadcrumbs';
import { CardGridSkeleton } from '@/components/ui/Skeleton';
import { JournalCatalogClient } from '@/components/features/journal/JournalCatalogClient';
import { getPosts } from '@/lib/supabase/serverCatalog';

export const metadata: Metadata = {
  title: 'Industry Journal',
  description:
    'Pattern-room checklists, marker planning guides and apparel sourcing notes.',
};

export default async function JournalPage() {
  const posts = await getPosts();

  return (
    <div className="py-[44px] md:py-[64px]">
      <Container>
        <Breadcrumbs items={[{ label: 'Home', href: '/' }, { label: 'Industry Journal' }]} />

        <div className="mb-8 max-w-2xl">
          <h1 className="text-[32px] font-black leading-[1.1] tracking-[-0.03em] text-ink md:text-[40px]">
            Garment industry journal
          </h1>
          <p className="mt-3 text-[15px] text-muted">
            Production planning guides, pattern-room notes and sourcing updates for apparel teams.
          </p>
        </div>

        <Suspense fallback={<CardGridSkeleton count={6} />}>
          <JournalCatalogClient initialPosts={posts} />
        </Suspense>
      </Container>
    </div>
  );
}
