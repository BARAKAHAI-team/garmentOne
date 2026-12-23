import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { Container } from '@/components/layout/Container';
import { Breadcrumbs } from '@/components/ui/Breadcrumbs';
import { Skeleton } from '@/components/ui/Skeleton';
import { CalculatorWorkspace } from '@/components/features/calculator/CalculatorWorkspace';
import { calculatorEnv } from '@/lib/calculator/server/config';
import { toPublicDefinition } from '@/lib/calculator/server/engine';
import { getCalculatorStore } from '@/lib/calculator/server/service';
import type { GarmentsListResponse, PublicGarmentDefinition } from '@/lib/calculator/types';

export const metadata: Metadata = {
  title: 'Fabric consumption calculator | Garment One Private Limited – R&D',
  description:
    'Enter garment measurements and fabric width to calculate pattern-room fabric consumption, costing totals and downloadable reports.',
};

async function loadInitialCalculatorData(garmentParam?: string): Promise<{
  list: GarmentsListResponse | null;
  def: PublicGarmentDefinition | null;
}> {
  try {
    const store = getCalculatorStore();
    const garments = await store.listPublishedGarments();
    const list: GarmentsListResponse = {
      features: { contrast: calculatorEnv.CALC_CONTRAST_ENABLED },
      garments,
    };

    const chosenSlug =
      garmentParam && list.garments.some((g) => g.slug === garmentParam)
        ? garmentParam
        : undefined;

    if (!chosenSlug) return { list, def: null };

    const garment = await store.getPublishedGarment(chosenSlug);
    if (!garment) return { list, def: null };
    return {
      list,
      def: toPublicDefinition(garment.definition) as unknown as PublicGarmentDefinition,
    };
  } catch {
    return { list: null, def: null };
  }
}

async function CalculatorLoader({
  searchParams,
}: {
  searchParams: Promise<{ garment?: string }>;
}) {
  const sp = await searchParams;
  const initialGarmentSlug = typeof sp.garment === 'string' ? sp.garment : undefined;
  const { list, def } = await loadInitialCalculatorData(initialGarmentSlug);

  return (
    <CalculatorWorkspace
      initialList={list}
      initialDefaultDef={def}
      initialGarmentSlug={initialGarmentSlug}
    />
  );
}

function CalculatorSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
      <div className="space-y-4 lg:col-span-7">
        <Skeleton className="h-14 w-full" />
        <Skeleton className="h-80 w-full" />
      </div>
      <div className="lg:col-span-5">
        <Skeleton className="h-72 w-full" />
      </div>
    </div>
  );
}

export default function CalculatorPage({
  searchParams,
}: {
  searchParams: Promise<{ garment?: string }>;
}) {
  return (
    <div className="bg-cream py-10 md:py-14">
      <Container>
        <Breadcrumbs items={[{ label: 'Home', href: '/' }, { label: 'Calculator' }]} />

        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl">
            <h1 className="font-heading-section text-[clamp(2rem,1.4rem+1.6vw,3rem)] text-ink">
              Fabric consumption calculator
            </h1>
            <p className="mt-2.5 text-[15px] text-muted">
              Enter garment measurements, shrinkage and fabric width to compute per-piece consumption, order totals and costing reports.
            </p>
          </div>
          <Link
            href="/calculator/estimates"
            className="inline-flex min-h-[44px] items-center text-[14px] font-medium text-gold-text underline underline-offset-4 transition-colors duration-150 hover:text-ink"
          >
            Saved estimates
          </Link>
        </div>

        <Suspense fallback={<CalculatorSkeleton />}>
          <CalculatorLoader searchParams={searchParams} />
        </Suspense>
      </Container>
    </div>
  );
}
