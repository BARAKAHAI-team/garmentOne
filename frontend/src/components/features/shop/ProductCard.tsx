import Link from 'next/link';
import { Card } from '@/components/ui/Card';
import { ProductImage } from '@/components/ui/ProductImage';
import { Price, StatusText } from '@/components/ui/Price';
import type { Product } from '@/types';

export function ProductCard({ product }: { product: Product }) {
  const href = `/shop/${product.slug}`;
  const totalStock = product.variants.reduce((sum, v) => sum + v.stock, 0);
  const outOfStock = totalStock === 0;

  return (
    <Card interactive className="flex h-full flex-col">
      <Link
        href={href}
        className="block focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
      >
        <ProductImage src={product.image} alt={product.name} type={product.illustration} />
      </Link>

      <div className="flex flex-1 flex-col p-4">
        <p className="text-[12px] font-medium text-muted">{product.categoryLabel}</p>
        <h3 className="mt-1 text-[17px] font-extrabold leading-snug text-ink">
          <Link
            href={href}
            className="transition-colors duration-150 hover:text-gold-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
          >
            {product.name}
          </Link>
        </h3>
        <p className="mt-1.5 flex-1 text-[13px] leading-relaxed text-muted">
          {product.shortDescription}
        </p>

        <div className="mt-4 flex items-center justify-between border-t border-line pt-3">
          <Price amount={product.price} />
          {outOfStock ? (
            <StatusText label="Out of stock" tone="muted" />
          ) : (
            <Link
              href={href}
              className="text-[13px] font-bold text-gold-text transition-colors duration-150 hover:underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
            >
              Select options
            </Link>
          )}
        </div>
      </div>
    </Card>
  );
}
