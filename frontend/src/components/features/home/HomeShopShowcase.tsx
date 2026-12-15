'use client';

import { useEffect, useState } from 'react';
import { ProductCard } from '@/components/features/shop/ProductCard';
import { getProducts } from '@/lib/data';
import type { Product } from '@/types';

export function HomeShopShowcase({ initialProducts }: { initialProducts: Product[] }) {
  const [products, setProducts] = useState<Product[]>(initialProducts);

  useEffect(() => {
    let active = true;
    getProducts({ sort: 'featured' })
      .then((list) => {
        if (active && list.length > 0) {
          setProducts(list.slice(0, 3));
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {products.map((product) => (
        <ProductCard key={product.id} product={product} />
      ))}
    </div>
  );
}
