'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Download, Heart, ShoppingBag } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { ProductImage } from '@/components/ui/ProductImage';
import { Button } from '@/components/ui/Button';
import { Price } from '@/components/ui/Price';
import { useBag } from '@/context/BagProvider';
import { useWishlist } from '@/context/WishlistProvider';
import { useRequireAuth } from '@/context/AuthProvider';
import { useToast } from '@/context/ToastProvider';
import { claimFreePatternDownload } from '@/lib/data';
import { cn } from '@/lib/cn';
import type { Pattern } from '@/types';

export function PatternCard({ pattern }: { pattern: Pattern }) {
  const { addItem } = useBag();
  const { isWishlisted, toggleItem } = useWishlist();
  const requireAuth = useRequireAuth();
  const { showToast } = useToast();
  const [downloading, setDownloading] = useState(false);

  const href = `/patterns/${pattern.category}/${pattern.slug}`;
  const wishlisted = isWishlisted(pattern.id);

  const handleWishlist = () => {
    requireAuth(() => {
      toggleItem({
        id: pattern.id,
        kind: 'pattern',
        slug: pattern.slug,
        category: pattern.category,
        title: pattern.title,
        subtitle: `${pattern.categoryLabel} · ${pattern.formats.join(', ')}`,
        price: pattern.price,
        isFree: pattern.isFree,
        illustration: pattern.illustration,
      });
    });
  };

  const handlePrimaryAction = () => {
    if (pattern.isFree) {
      requireAuth(async () => {
        setDownloading(true);
        try {
          const result = await claimFreePatternDownload(pattern);
          // TODO(integration): Stream signed R2 file URL download.
          showToast(`Prepared ${result.fileName}. Available in Account > Downloads.`);
        } catch {
          showToast('Could not start download. Try again.');
        } finally {
          setDownloading(false);
        }
      });
      return;
    }

    requireAuth(() => {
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
    });
  };

  return (
    <Card interactive className="group flex h-full flex-col">
      <Link
        href={href}
        className="block focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
      >
        <ProductImage
          src={pattern.image}
          alt={pattern.title}
          type={pattern.illustration}
          cornerLabel={
            pattern.isFree
              ? 'Free resource'
              : pattern.hasPrintOption
                ? 'Digital + Print'
                : 'Digital kit'
          }
        />
      </Link>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[12px] font-bold text-muted">{pattern.categoryLabel}</span>
          <div className="flex flex-wrap gap-1">
            {pattern.formats.map((fmt) => (
              <Badge key={fmt} variant="outline" className="px-1.5 py-0 text-[10px]">
                {fmt}
              </Badge>
            ))}
          </div>
        </div>

        <h3 className="mt-2 text-[17px] font-extrabold leading-snug text-ink">
          <Link
            href={href}
            className="transition-colors duration-150 hover:text-gold-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
          >
            {pattern.title}
          </Link>
        </h3>

        <p className="mt-1.5 flex-1 text-[13px] leading-relaxed text-muted">
          {pattern.shortDescription}
        </p>

        <div className="mt-4 flex items-center justify-between border-t border-line pt-3">
          <Price amount={pattern.price} isFree={pattern.isFree} />

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleWishlist}
              aria-label={
                wishlisted
                  ? `Remove ${pattern.title} from wishlist`
                  : `Save ${pattern.title} to wishlist`
              }
              aria-pressed={wishlisted}
              className={cn(
                'flex h-10 w-10 items-center justify-center rounded-[6px] border transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink',
                wishlisted
                  ? 'border-gold-deep bg-gold-tint text-gold-text'
                  : 'border-line bg-white text-muted hover:border-ink hover:text-ink'
              )}
            >
              <Heart
                className="h-4 w-4"
                strokeWidth={1.6}
                fill={wishlisted ? 'currentColor' : 'none'}
                aria-hidden="true"
              />
            </button>

            <Button
              size="sm"
              variant={pattern.isFree ? 'secondary' : 'primary'}
              disabled={downloading}
              onClick={handlePrimaryAction}
            >
              {pattern.isFree ? (
                <>
                  <Download className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                  {downloading ? 'Preparing...' : 'Download'}
                </>
              ) : (
                <>
                  <ShoppingBag className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                  Add to bag
                </>
              )}
            </Button>
          </div>
        </div>
      </div>
    </Card>
  );
}
