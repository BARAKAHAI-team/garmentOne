import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Container } from '@/components/layout/Container';
import { DynamicProductDetail } from '@/components/features/shop/DynamicProductDetail';
import { getProduct, getProducts } from '@/lib/supabase/serverCatalog';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProduct(slug);
  if (!product) return { title: 'Product Details' };
  return {
    title: product.name,
    description: product.shortDescription,
  };
}

function ShopProductFallback() {
  return (
    <div className="bg-cream py-12 md:py-16">
      <Container>
        <div className="mb-6 h-4 w-56 rounded-[6px] bg-placeholder animate-pulse" />
        <div className="grid gap-10 lg:grid-cols-12">
          <div className="h-[420px] rounded-[10px] bg-placeholder animate-pulse lg:col-span-6" />
          <div className="space-y-4 lg:col-span-6">
            <div className="h-9 w-3/4 rounded-[6px] bg-placeholder animate-pulse" />
            <div className="h-5 w-full rounded-[6px] bg-placeholder animate-pulse" />
            <div className="h-28 w-full rounded-[10px] bg-placeholder animate-pulse" />
            <div className="h-11 w-48 rounded-[10px] bg-placeholder animate-pulse" />
          </div>
        </div>
      </Container>
    </div>
  );
}

async function ShopProductContent({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const product = await getProduct(slug);
  const allProducts = await getProducts();
  const related = product
    ? allProducts.filter((p) => p.id !== product.id).slice(0, 3)
    : [];

  return (
    <DynamicProductDetail
      slug={slug}
      initialProduct={product}
      initialRelated={related}
    />
  );
}

export default function ShopProductPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <Suspense fallback={<ShopProductFallback />}>
      <ShopProductContent params={params} />
    </Suspense>
  );
}
