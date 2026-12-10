import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Container, Section } from '@/components/layout/Container';
import { Breadcrumbs } from '@/components/ui/Breadcrumbs';
import { CardGridSkeleton } from '@/components/ui/Skeleton';
import { JournalCatalogClient } from '@/components/features/journal/JournalCatalogClient';
import { MarketRatesTable } from '@/components/features/journal/MarketRatesTable';
import { getMarketRates, getPosts } from '@/lib/data';

export const metadata: Metadata = {
  title: 'Industry Journal & Market Rates',
  description:
    'Cotton and yarn rate updates, pattern-room checklists, marker planning and apparel sourcing notes.',
};

export default async function JournalPage() {
  const [posts, rates] = await Promise.all([getPosts(), getMarketRates()]);

  return (
    <>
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

      <Section tone="cream" id="market-rates">
        <div className="mb-6 max-w-2xl">
          <h2 className="text-[28px] font-black leading-[1.12] tracking-[-0.03em] text-ink md:text-[32px]">
            Cotton, yarn and greige market rates
          </h2>
          <p className="mt-2 text-[15px] text-muted">
            Indicative spot benchmarks updated for garment costing reference.
          </p>
        </div>

        <MarketRatesTable rates={rates} />
      </Section>
    </>
  );
}
