import Link from 'next/link';
import { Card } from '@/components/ui/Card';
import { ProductImage } from '@/components/ui/ProductImage';
import { Price, StatusText } from '@/components/ui/Price';
import type { Product } from '@/types';

// TODO(photography): Replace placeholder /images/prod-*.jpg assets once neutral-daylight studio photography is delivered (see docs/ASSETS.md).
export function ProductCard({ product }: { product: Product }) {
  const href = `/shop/${product.slug}`;
  const totalStock = product.variants.reduce((sum, v) => sum + v.stock, 0);
  const outOfStock = totalStock === 0;
  const lowStock = !outOfStock && totalStock <= 10;

  return (
    <Card interactive className="flex h-full flex-col">
      <Link
        href={href}
        className="group flex h-full flex-col focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-gold"
      >
        <div className="border-b border-line">
          <ProductImage
            src={product.image}
            alt={product.name}
            type={product.illustration}
            aspectRatio="4/5"
          />
        </div>

        <div className="flex flex-1 flex-col p-4">
          <div className="flex items-center justify-between gap-2 text-[13px]">
            <span className="text-muted">{product.categoryLabel}</span>
            {outOfStock ? (
              <StatusText label="Out of stock" tone="error" className="text-[13px]" />
            ) : lowStock ? (
              <StatusText label={`Only ${totalStock} left`} className="text-[13px] tabular-nums" />
            ) : null}
          </div>

          <h3 className="mt-2 text-[17px] font-semibold leading-snug text-ink transition-colors duration-150 group-hover:text-gold-text">
            {product.name}
          </h3>
          <p className="mt-1.5 flex-1 text-[14px] leading-relaxed text-muted">
            {product.shortDescription}
          </p>

          <div className="mt-4 flex items-center justify-between border-t border-line pt-3">
            <Price amount={product.price} />
            <span className="text-[14px] font-medium text-gold-text decoration-gold-text underline-offset-4 group-hover:underline group-focus-visible:underline">
              {outOfStock ? 'View details' : 'Select options'}
            </span>
          </div>
        </div>
      </Link>
    </Card>
  );
}
