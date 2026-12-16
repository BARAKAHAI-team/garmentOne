'use client';

import { useState } from 'react';
import { Bookmark } from 'lucide-react';
import { ProductImage } from '@/components/ui/ProductImage';
import {
  getPatternDrawingKind,
  PatternBlockDrawing,
} from '@/components/graphics/PatternBlockDrawing';
import { Button } from '@/components/ui/Button';
import { Price } from '@/components/ui/Price';
import { Notice } from '@/components/ui/Price';
import { useBag } from '@/context/BagProvider';
import { useWishlist } from '@/context/WishlistProvider';
import { useRequireAuth } from '@/context/AuthProvider';
import { useToast } from '@/context/ToastProvider';
import { claimFreePatternDownload } from '@/lib/data';
import { formatINR } from '@/lib/format';
import { cn } from '@/lib/cn';
import type { Pattern } from '@/types';

export function PatternDetailClient({ pattern }: { pattern: Pattern }) {
  const { addItem } = useBag();
  const { isWishlisted, toggleItem } = useWishlist();
  const requireAuth = useRequireAuth();
  const { showToast } = useToast();

  const [activeThumb, setActiveThumb] = useState(0);
  const [includePrint, setIncludePrint] = useState(false);
  const [downloading, setDownloading] = useState(false);

  const wishlisted = isWishlisted(pattern.id);
  const gallery = pattern.gallery.length > 0 ? pattern.gallery : [pattern.image];
  const printPrice = pattern.printPrice ?? 0;
  const totalShownPrice = pattern.price + (includePrint && pattern.hasPrintOption ? printPrice : 0);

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
            showToast(`Downloading ${result.fileName}. Also saved to Account > Downloads.`);
          } else {
            showToast(`Saved ${result.fileName} to Account > Downloads.`);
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

      if (pattern.hasPrintOption && includePrint && printPrice > 0) {
        addItem({
          id: `print_addon:${pattern.id}`,
          itemId: pattern.id,
          slug: pattern.slug,
          category: pattern.category,
          title: `${pattern.title} — Brown Sheet Print`,
          type: 'print_addon',
          price: printPrice,
          quantity: 1,
          variantLabel: 'Printed copy on brown sheet',
          illustration: pattern.illustration,
        });
      }
    });
  };

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
      {/* Gallery column */}
      <div className="lg:col-span-6">
        <div className="overflow-hidden rounded-[10px] border border-line bg-cream">
          {gallery[activeThumb] && gallery[activeThumb]!.startsWith('https://') ? (
            <ProductImage
              src={gallery[activeThumb]}
              alt={pattern.title}
              type={pattern.illustration}
              aspectRatio="4/5"
              sizes="(max-width: 1024px) 100vw, 50vw"
              priority
            />
          ) : (
            <div className="flex aspect-[4/5] w-full items-center justify-center p-10">
              <PatternBlockDrawing
                type={getPatternDrawingKind(pattern)}
                className="h-auto w-[72%] text-ink"
              />
            </div>
          )}
        </div>

        {gallery.length > 1 && (
          <div className="mt-3 grid grid-cols-4 gap-3">
            {gallery.map((img, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setActiveThumb(idx)}
                aria-label={`View preview ${idx + 1}`}
                className={cn(
                  'overflow-hidden rounded-[6px] border bg-paper transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold',
                  activeThumb === idx ? 'border-ink' : 'border-line hover:border-ink'
                )}
              >
                <ProductImage
                  src={img && img.startsWith('https://') ? img : null}
                  alt=""
                  type={pattern.illustration}
                  aspectRatio="4/5"
                />
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Details column */}
      <div className="lg:col-span-6">
        <p className="text-[14px] font-medium text-muted">
          {pattern.categoryLabel}, {pattern.formats.join(', ')}
        </p>

        <h1 className="font-heading-section mt-2 text-ink">
          {pattern.title}
        </h1>

        <div className="mt-4">
          <Price
            amount={totalShownPrice}
            isFree={pattern.isFree}
            className="text-[24px]"
          />
        </div>

        <p className="mt-4 text-[15px] leading-relaxed text-ink">{pattern.description}</p>

        {/* Print add-on option */}
        {!pattern.isFree && pattern.hasPrintOption && printPrice > 0 && (
          <div className="mt-6 rounded-[6px] border border-line bg-cream p-4">
            <label className="flex cursor-pointer items-start gap-3">
              <input
                type="checkbox"
                checked={includePrint}
                onChange={(e) => setIncludePrint(e.target.checked)}
                className="mt-1 h-4 w-4 shrink-0 accent-ink"
              />
              <div>
                <span className="block text-[14px] font-bold text-ink">
                  Add a printed copy on brown sheet ({formatINR(printPrice)}). Shipped to your address.
                </span>
                <span className="mt-1 block text-[13px] text-muted">
                  Full-scale A0 sheets plotted on 90 GSM kraft brown pattern paper and couriered folded.
                </span>
              </div>
            </label>
          </div>
        )}

        {/* Primary actions */}
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <Button
            variant="primary"
            disabled={downloading}
            onClick={handlePrimaryAction}
            className="flex-1 sm:flex-none"
          >
            {pattern.isFree
              ? downloading
                ? 'Preparing file...'
                : 'Download free file'
              : includePrint && pattern.hasPrintOption
                ? `Add digital + print to bag (${formatINR(totalShownPrice)})`
                : 'Add to bag'}
          </Button>

          <Button
            variant="secondary"
            onClick={handleWishlist}
            aria-pressed={wishlisted}
          >
            <Bookmark
              className="h-4 w-4"
              strokeWidth={1.5}
              fill={wishlisted ? 'currentColor' : 'none'}
              aria-hidden="true"
            />
            {wishlisted ? 'Saved' : 'Save to wishlist'}
          </Button>
        </div>

        {/* Specifications */}
        <div className="mt-8 space-y-5 border-t border-line pt-6">
          <div>
            <h2 className="text-[14px] font-bold text-ink">What is included</h2>
            <ul className="mt-2 list-disc space-y-1.5 pl-5 text-[14px] text-muted">
              {pattern.includedItems.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>

          <div className="grid grid-cols-1 gap-4 border-t border-line pt-4 sm:grid-cols-2">
            <div>
              <h2 className="text-[13px] font-bold text-ink">Sizes covered</h2>
              <p className="mt-1 text-[14px] text-muted">{pattern.sizesCovered}</p>
            </div>
            <div>
              <h2 className="text-[13px] font-bold text-ink">Seam allowance</h2>
              <p className="mt-1 text-[14px] text-muted">{pattern.seamAllowanceNote}</p>
            </div>
          </div>

          <Notice>
            <strong>License terms:</strong> {pattern.licenseTerms}
          </Notice>
        </div>
      </div>
    </div>
  );
}
