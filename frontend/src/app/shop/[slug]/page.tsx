import type { Metadata } from 'next';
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

export default async function ShopProductPage({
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
