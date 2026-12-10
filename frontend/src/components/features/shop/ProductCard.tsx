import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { ProductImage } from '@/components/ui/ProductImage';
import { Price } from '@/components/ui/Price';
import type { Product } from '@/types';

export function ProductCard({ product }: { product: Product }) {
  const href = `/shop/${product.slug}`;
  const totalStock = product.variants.reduce((sum, v) => sum + v.stock, 0);
  const outOfStock = totalStock === 0;
  const lowStock = !outOfStock && totalStock <= 10;

  return (
    <Card interactive className="group flex h-full flex-col">
      <Link
        href={href}
        className="block focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
      >
        <ProductImage
          src={product.image}
          alt={product.name}
          type={product.illustration}
          cornerLabel={product.categoryLabel}
        />
      </Link>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[12px] font-bold text-muted">{product.categoryLabel}</span>
          {outOfStock ? (
            <Badge variant="error">Out of stock</Badge>
          ) : lowStock ? (
            <Badge variant="gold">Limited stock</Badge>
          ) : (
            <Badge variant="cream">{product.variants.length} variants</Badge>
          )}
        </div>

        <h3 className="mt-2 text-[17px] font-extrabold leading-snug text-ink">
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
          <Link
            href={href}
            className="inline-flex items-center gap-1 text-[13px] font-bold text-gold-text transition-colors duration-150 group-hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
          >
            <span>{outOfStock ? 'View details' : 'Select options'}</span>
            <ArrowRight
              className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5"
              strokeWidth={1.75}
              aria-hidden="true"
            />
          </Link>
        </div>
      </div>
    </Card>
  );
}
