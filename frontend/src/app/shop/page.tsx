import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Container } from '@/components/layout/Container';
import { Breadcrumbs } from '@/components/ui/Breadcrumbs';
import { CardGridSkeleton } from '@/components/ui/Skeleton';
import { ShopCatalogClient } from '@/components/features/shop/ShopCatalogClient';
import { getProducts } from '@/lib/supabase/serverCatalog';

export const metadata: Metadata = {
  title: 'Clothing Store',
  description:
    'Shop combed cotton T-shirts, Oxford shirts, cotton kurtas and studio workwear with size charts and variant stock.',
};

export default async function ShopPage() {
  const initialProducts = await getProducts();

  return (
    <div className="py-[44px] md:py-[64px]">
      <Container>
        <Breadcrumbs items={[{ label: 'Home', href: '/' }, { label: 'Shop' }]} />

        <div className="mb-8 max-w-2xl">
          <h1 className="text-[32px] font-black leading-[1.1] tracking-[-0.03em] text-ink md:text-[40px]">
            Clothing store
          </h1>
          <p className="mt-3 text-[15px] text-muted">
            Production-grade combed cotton essentials, woven shirts, kurtas and workwear.
          </p>
        </div>

        <Suspense fallback={<CardGridSkeleton count={6} />}>
          <ShopCatalogClient initialProducts={initialProducts} />
        </Suspense>
      </Container>
    </div>
  );
}
