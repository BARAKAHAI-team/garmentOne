import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Container } from '@/components/layout/Container';
import { Breadcrumbs } from '@/components/ui/Breadcrumbs';
import { CardGridSkeleton } from '@/components/ui/Skeleton';
import { JournalCatalogClient } from '@/components/features/journal/JournalCatalogClient';
import { getPosts } from '@/lib/supabase/serverCatalog';

export const metadata: Metadata = {
  title: 'Indian Garment News & Guides',
  description:
    'Tiruppur cotton yarn rates, Surat cloth width comparisons, and practical tailoring guides for Indian garment makers.',
};

export default async function JournalPage() {
  const posts = await getPosts();

  return (
    <div className="bg-cream py-8 md:py-10">
      <Container>
        <Breadcrumbs items={[{ label: 'Home', href: '/' }, { label: 'News & Guides' }]} />

        <div className="mb-5 max-w-2xl">
          <h1 className="font-heading-section text-[clamp(2rem,1.4rem+1.6vw,3rem)] text-ink">
            Indian garment news and guides
          </h1>
          <p className="mt-2.5 text-[15px] text-muted">
            Tiruppur yarn and cloth prices, boutique sizing checklists and fabric tips written for Indian tailors and apparel businesses.
          </p>
        </div>

        <Suspense fallback={<CardGridSkeleton count={6} />}>
          <JournalCatalogClient initialPosts={posts} />
        </Suspense>
      </Container>
    </div>
  );
}
