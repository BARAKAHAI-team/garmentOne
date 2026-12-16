'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useState } from 'react';
import { Heart } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Price } from '@/components/ui/Price';
import {
  getPatternDrawingKind,
  PatternBlockDrawing,
} from '@/components/graphics/PatternBlockDrawing';
import { useBag } from '@/context/BagProvider';
import { useWishlist } from '@/context/WishlistProvider';
import { useRequireAuth } from '@/context/AuthProvider';
import { useToast } from '@/context/ToastProvider';
import { claimFreePatternDownload } from '@/lib/data';
import { formatSizeRange } from '@/lib/format';
import type { Pattern } from '@/types';

function isUploadedRemoteImage(src: string | null | undefined): src is string {
  return Boolean(src && src.startsWith('https://'));
}

export function PatternCard({ pattern }: { pattern: Pattern }) {
  const { addItem } = useBag();
  const { isWishlisted, toggleItem } = useWishlist();
  const requireAuth = useRequireAuth();
  const { showToast } = useToast();
  const [downloading, setDownloading] = useState(false);

  const href = `/patterns/${pattern.category}/${pattern.slug}`;
  const wishlisted = isWishlisted(pattern.id);
  const sizeRange = formatSizeRange(pattern.sizesCovered);
  const drawingKind = getPatternDrawingKind(pattern);

  const handleWishlist = () => {
    requireAuth(() => {
      toggleItem({
        id: pattern.id,
        kind: 'pattern',
        slug: pattern.slug,
        category: pattern.category,
        title: pattern.title,
        subtitle: `${pattern.categoryLabel}, ${pattern.formats.join(', ')}`,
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
          if (result.downloadUrl) {
            window.open(result.downloadUrl, '_blank', 'noopener,noreferrer');
            showToast(`Downloading ${result.fileName}. Saved in Account downloads.`);
          } else {
            showToast(`Saved ${result.fileName} to Account downloads.`);
          }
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
    <Card interactive className="flex h-full flex-col">
      {/* Flat square-cornered preview panel inside the single outer card border (no box-in-box) */}
      <div className="relative aspect-[4/5] w-full overflow-hidden rounded-none border-b border-line bg-cream">
        <Link
          href={href}
          className="group/preview flex h-full w-full items-center justify-center p-6 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-gold"
        >
          {isUploadedRemoteImage(pattern.image) ? (
            <Image
              src={pattern.image}
              alt={pattern.title}
              fill
              sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
              className="object-cover transition-transform duration-300 ease-out group-hover/preview:scale-[1.03]"
            />
          ) : (
            <PatternBlockDrawing
              type={drawingKind}
              className="h-auto w-[70%] text-ink transition-transform duration-300 ease-out group-hover/preview:scale-[1.04]"
            />
          )}
        </Link>

        {/* Heart button strictly inside preview with 12px inset, 44px hit target */}
        <button
          type="button"
          onClick={handleWishlist}
          aria-pressed={wishlisted}
          aria-label={
            wishlisted
              ? `Remove ${pattern.title} from wishlist`
              : `Save ${pattern.title} to wishlist`
          }
          className="absolute right-3 top-3 flex h-11 w-11 items-center justify-center rounded-[6px] border border-line bg-paper text-ink transition-colors duration-150 hover:border-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold cursor-pointer"
        >
          <Heart
            className="h-5 w-5"
            strokeWidth={1.5}
            fill={wishlisted ? 'var(--gold-500)' : 'none'}
            aria-hidden="true"
          />
        </button>
      </div>

      <div className="flex flex-1 flex-col p-4">
        <h3 className="line-clamp-2 min-h-[2.85rem] text-[17px] font-semibold leading-snug text-ink">
          <Link
            href={href}
            className="transition-colors duration-150 hover:text-gold-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
          >
            {pattern.title}
          </Link>
        </h3>

        <div className="mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[13px] text-muted tabular-nums">
          <span>{pattern.formats.join(', ')}</span>
          {sizeRange && <span>{sizeRange}</span>}
        </div>

        <div className="mt-auto pt-4">
          <div className="flex items-baseline justify-between gap-2 border-t border-line pt-3">
            {pattern.isFree || pattern.price === 0 ? (
              <span className="text-[16px] font-semibold text-gold-text">Free</span>
            ) : (
              <Price amount={pattern.price} />
            )}
            <span className="text-[13px] text-muted">
              {pattern.hasPrintOption ? 'Brown\u2011sheet print' : 'Digital download'}
            </span>
          </div>

          <Button
            variant="secondary"
            size="sm"
            disabled={downloading}
            onClick={handlePrimaryAction}
            className="mt-3 w-full"
          >
            {pattern.isFree
              ? downloading
                ? 'Preparing...'
                : 'Download pattern'
              : 'Add to bag'}
          </Button>
        </div>
      </div>
    </Card>
  );
}
