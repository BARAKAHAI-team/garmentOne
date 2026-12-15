'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Container, Section } from '@/components/layout/Container';
import { Breadcrumbs } from '@/components/ui/Breadcrumbs';
import { buttonClasses } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import { ProductDetailClient } from './ProductDetailClient';
import { ProductCard } from './ProductCard';
import { getProduct, getProducts } from '@/lib/data';
import type { Product } from '@/types';

export function DynamicProductDetail({
  slug,
  initialProduct,
  initialRelated,
}: {
  slug: string;
  initialProduct: Product | null;
  initialRelated: Product[];
}) {
  const [product, setProduct] = useState<Product | null>(initialProduct);
  const [related, setRelated] = useState<Product[]>(initialRelated);
  const [loading, setLoading] = useState(!initialProduct);

  useEffect(() => {
    let active = true;
    getProduct(slug)
      .then(async (found) => {
        if (!active) return;
        if (found) {
          setProduct(found);
          const all = await getProducts();
          if (active) {
            setRelated(all.filter((p) => p.slug !== found.slug).slice(0, 3));
          }
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slug]);

  if (loading) {
    return (
      <div className="py-[44px] md:py-[64px]">
        <Container>
          <Skeleton className="mb-6 h-5 w-64" />
          <Skeleton className="h-[420px] w-full" />
        </Container>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="py-[64px]">
        <Container>
          <div className="mx-auto max-w-lg rounded-[6px] border border-line bg-white p-8 text-center">
            <h1 className="text-[28px] font-black text-ink">Product not found</h1>
            <p className="mt-2 text-[14px] text-muted">
              This garment could not be found or is no longer active.
            </p>
            <div className="mt-6 flex justify-center gap-3">
              <Link href="/shop" className={buttonClasses({ variant: 'primary' })}>
                Browse shop
              </Link>
            </div>
          </div>
        </Container>
      </div>
    );
  }

  return (
    <>
      <div className="py-[44px] md:py-[64px]">
        <Container>
          <Breadcrumbs
            items={[
              { label: 'Home', href: '/' },
              { label: 'Shop', href: '/shop' },
              { label: product.name },
            ]}
          />
          <ProductDetailClient product={product} />
        </Container>
      </div>

      {related.length > 0 && (
        <Section tone="cream">
          <h2 className="text-[24px] font-black tracking-[-0.02em] text-ink">
            More from the shop
          </h2>
          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {related.map((item) => (
              <ProductCard key={item.id} product={item} />
            ))}
          </div>
        </Section>
      )}
    </>
  );
}
