'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Card } from '@/components/ui/Card';
import { ProductImage } from '@/components/ui/ProductImage';
import { Button, buttonClasses } from '@/components/ui/Button';
import { Price } from '@/components/ui/Price';
import { Skeleton } from '@/components/ui/Skeleton';
import { useWishlist } from '@/context/WishlistProvider';
import { useBag } from '@/context/BagProvider';
import { useToast } from '@/context/ToastProvider';
import { claimFreePatternDownload, getPattern, getProduct } from '@/lib/data';
import type { WishlistItem } from '@/types';

export default function AccountWishlistPage() {
  const router = useRouter();
  const { items, hydrated, removeItem } = useWishlist();
  const { addItem } = useBag();
  const { showToast } = useToast();

  const handleMoveToBag = async (item: WishlistItem) => {
    if (item.kind === 'pattern') {
      const pattern = await getPattern(item.slug);
      if (!pattern) return;
      if (pattern.isFree) {
        const res = await claimFreePatternDownload(pattern);
        showToast(`Prepared ${res.fileName}. Saved to Downloads.`);
        removeItem(item.id);
        return;
      }
      addItem({
        id: `digital:${pattern.id}`,
        itemId: pattern.id,
        slug: pattern.slug,
        category: pattern.category,
        title: pattern.title,
        type: 'digital',
        price: pattern.price,
        quantity: 1,
        formats: pattern.formats,
        illustration: pattern.illustration,
      });
      removeItem(item.id);
      return;
    }

    const product = await getProduct(item.slug);
    if (!product) return;
    const firstAvailable = product.variants.find((v) => v.stock > 0);
    if (!firstAvailable) {
      showToast(`${product.name} is currently out of stock.`);
      router.push(`/shop/${product.slug}`);
      return;
    }
    addItem({
      id: `physical:${product.id}:${firstAvailable.id}`,
      itemId: product.id,
      slug: product.slug,
      title: product.name,
      type: 'physical',
      price: product.price,
      quantity: 1,
      variantId: firstAvailable.id,
      variantLabel: `Size ${firstAvailable.size}, ${firstAvailable.color}`,
      illustration: product.illustration,
      image: product.image,
    });
    removeItem(item.id);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[28px] font-black tracking-[-0.02em] text-ink">Wishlist</h1>
        <p className="mt-1 text-[14px] text-muted">
          Saved patterns and garments for future production or purchase.
        </p>
      </div>

      {!hydrated ? (
        <Skeleton className="h-48 w-full" />
      ) : items.length === 0 ? (
        <div className="rounded-[6px] border border-line bg-white px-6 py-12 text-center">
          <h2 className="text-[18px] font-extrabold text-ink">Your wishlist is empty</h2>
          <p className="mt-2 text-[14px] text-muted">
            Use the heart button on any pattern or garment to save it here.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            <Link href="/patterns" className={buttonClasses({ variant: 'primary', size: 'sm' })}>
              Browse patterns
            </Link>
            <Link href="/shop" className={buttonClasses({ variant: 'secondary', size: 'sm' })}>
              Browse shop
            </Link>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => {
            const href =
              item.kind === 'pattern'
                ? `/patterns/${item.category}/${item.slug}`
                : `/shop/${item.slug}`;
            return (
              <Card key={item.id} interactive className="flex flex-col">
                <Link href={href}>
                  <ProductImage
                    src={item.kind === 'product' ? item.image ?? null : null}
                    alt={item.title}
                    type={item.illustration}
                    aspectRatio="4/5"
                  />
                </Link>
                <div className="flex flex-1 flex-col p-4">
                  <p className="text-[12px] font-medium text-muted">{item.subtitle}</p>
                  <h2 className="mt-1 text-[16px] font-extrabold text-ink">
                    <Link href={href} className="hover:text-gold-text">
                      {item.title}
                    </Link>
                  </h2>
                  <div className="mt-2">
                    <Price amount={item.price} isFree={item.isFree} />
                  </div>
                  <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-3">
                    <Button
                      variant="primary"
                      size="sm"
                      className="flex-1"
                      onClick={() => handleMoveToBag(item)}
                    >
                      {item.isFree ? 'Download' : 'Move to bag'}
                    </Button>
                    <Button
                      variant="danger-text"
                      size="sm"
                      onClick={() => removeItem(item.id)}
                    >
                      Remove
                    </Button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
