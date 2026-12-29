'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { ProductCard } from '@/components/features/shop/ProductCard';
import { Reveal } from '@/components/ui/Reveal';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { getProducts } from '@/lib/data';
import type { Product, ProductCategorySlug } from '@/types';

const PRODUCT_CATEGORY_META: Array<{
  slug: ProductCategorySlug;
  name: string;
  description: string;
  image: string;
  imageAlt: string;
}> = [
  {
    slug: 'mens',
    name: "Men's wear",
    description: '40s Oxford cotton shirts and stretch twill chinos cut for Indian fit.',
    image: '/images/prod-shirt.jpg',
    imageAlt: "Men's white Oxford cotton woven shirt on hanger",
  },
  {
    slug: 'womens',
    name: "Women's wear",
    description: '60x60 cotton cambric kurtas and breathable summer linen-cotton tunics.',
    image: '/images/prod-kurta.jpg',
    imageAlt: "Women's folded ochre cotton cambric kurta",
  },
  {
    slug: 'essentials',
    name: 'Essentials',
    description: 'Tiruppur combed cotton tees and 300 GSM French terry track pants.',
    image: '/images/prod-tshirt.jpg',
    imageAlt: 'Folded combed cotton jersey crew-neck t-shirts',
  },
  {
    slug: 'workwear',
    name: 'Tailor & studio wear',
    description: 'Heavy duck canvas cutting-table aprons and cotton drill chore jackets.',
    image: '/images/prod-chore-jacket.jpg',
    imageAlt: 'Khaki cotton drill three-pocket utility chore jacket on hanger',
  },
];

export function HomeProductCategories({
  initialProducts,
}: {
  initialProducts: Product[];
}) {
  const [products, setProducts] = useState<Product[]>(initialProducts);

  useEffect(() => {
    let active = true;
    getProducts({ sort: 'featured' })
      .then((list) => {
        if (active) setProducts(list);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const counts = useMemo(() => {
    const map = new Map<ProductCategorySlug, number>();
    for (const p of products) {
      map.set(p.category, (map.get(p.category) ?? 0) + 1);
    }
    return map;
  }, [products]);

  return (
    <div>
      <Reveal>
        <SectionHeading
          title="Product categories"
          description="Ready-to-wear kurtas, cotton shirts, Tiruppur tees and tailor workwear stitched in India."
          actionLabel="All products"
          actionHref="/shop"
        />
      </Reveal>

      <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {PRODUCT_CATEGORY_META.map((cat, idx) => {
          const count = counts.get(cat.slug) ?? 0;
          return (
            <Reveal key={cat.slug} delayMs={idx * 65} className="h-full">
              <Link
                href={`/shop?category=${cat.slug}`}
                className="group flex h-full flex-col overflow-hidden rounded-[10px] border border-line bg-paper transition-colors duration-150 hover:border-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
              >
                <div className="relative aspect-[4/3] w-full overflow-hidden border-b border-line bg-placeholder">
                  <Image
                    src={cat.image}
                    alt={cat.imageAlt}
                    fill
                    sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                    className="object-contain p-2 transition-transform duration-300 ease-out group-hover:scale-[1.02]"
                  />
                </div>

                <div className="flex flex-1 flex-col p-5">
                  <h3 className="text-[19px] font-semibold leading-snug text-ink transition-colors duration-150 group-hover:text-gold-text">
                    {cat.name}
                  </h3>
                  <p className="mt-2 flex-1 text-[14px] leading-[1.55] text-muted">
                    {cat.description}
                  </p>

                  {count > 0 && (
                    <div className="mt-4 flex items-center justify-between gap-2 border-t border-line pt-3 text-[13px] tabular-nums">
                      <span className="font-medium text-ink">
                        {count} {count === 1 ? 'product' : 'products'}
                      </span>
                      <span className="font-medium text-gold-text">Shop line</span>
                    </div>
                  )}
                </div>
              </Link>
            </Reveal>
          );
        })}
      </div>
    </div>
  );
}

export function HomeShopShowcase({ initialProducts }: { initialProducts: Product[] }) {
  const [products, setProducts] = useState<Product[]>(initialProducts);

  useEffect(() => {
    let active = true;
    getProducts({ sort: 'featured' })
      .then((list) => {
        if (active) {
          setProducts(list.slice(0, 4));
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
      {products.map((product, idx) => (
        <Reveal key={product.id} delayMs={idx * 70} className="h-full">
          <ProductCard product={product} />
        </Reveal>
      ))}
    </div>
  );
}
