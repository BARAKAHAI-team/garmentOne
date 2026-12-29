'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight, Check, ChevronLeft, ChevronRight, Download, FileText, Heart, Package } from 'lucide-react';
import { ProductImage } from '@/components/ui/ProductImage';
import { getPatternPreviewImage, isRenderableImageUrl } from '@/lib/patternMedia';
import { Button } from '@/components/ui/Button';
import { Price } from '@/components/ui/Price';
import { Notice } from '@/components/ui/Price';
import { useBag } from '@/context/BagProvider';
import { useWishlist } from '@/context/WishlistProvider';
import { useRequireAuth } from '@/context/AuthProvider';
import { useToast } from '@/context/ToastProvider';
import {
  DEFAULT_PHYSICAL_SHEET_PRICE_INR,
  PHYSICAL_SHEET_OPTIONS,
  type PhysicalSheetType,
} from '@/lib/config';
import { claimFreePatternDownload } from '@/lib/data';
import { formatINR } from '@/lib/format';
import { cn } from '@/lib/cn';
import type { Pattern } from '@/types';

export function PatternDetailClient({ pattern }: { pattern: Pattern }) {
  const router = useRouter();
  const { addItem } = useBag();
  const { isWishlisted, toggleItem } = useWishlist();
  const requireAuth = useRequireAuth();
  const { showToast } = useToast();

  const [activeThumb, setActiveThumb] = useState(0);
  const [freeFormatChoice, setFreeFormatChoice] = useState<'softcopy' | 'physical'>('softcopy');
  const [includePaidDigital, setIncludePaidDigital] = useState(true);
  const [includePaidPhysical, setIncludePaidPhysical] = useState(false);
  const [selectedSheet, setSelectedSheet] = useState<PhysicalSheetType>('brown');
  const [downloading, setDownloading] = useState(false);

  const wishlisted = isWishlisted(pattern.id);
  const rawGallery = [
    ...(Array.isArray(pattern.gallery) ? pattern.gallery : []),
    pattern.image,
  ].filter((u): u is string => isRenderableImageUrl(u));
  const gallery =
    rawGallery.length > 0 ? Array.from(new Set(rawGallery)) : [getPatternPreviewImage(pattern)];
  const safeThumbIndex = activeThumb < gallery.length ? activeThumb : 0;
  const brownPrice =
    pattern.brownSheetPrice && pattern.brownSheetPrice > 0
      ? pattern.brownSheetPrice
      : pattern.printPrice && pattern.printPrice > 0
        ? pattern.printPrice
        : DEFAULT_PHYSICAL_SHEET_PRICE_INR;
  const whitePrice =
    pattern.whiteSheetPrice && pattern.whiteSheetPrice > 0
      ? pattern.whiteSheetPrice
      : brownPrice;
  const sheetCharge = selectedSheet === 'white' ? whitePrice : brownPrice;
  const activeSheetOption =
    PHYSICAL_SHEET_OPTIONS.find((opt) => opt.id === selectedSheet) ?? PHYSICAL_SHEET_OPTIONS[0];
  const totalShownPrice = pattern.isFree
    ? freeFormatChoice === 'physical'
      ? sheetCharge
      : 0
    : (includePaidDigital ? pattern.price : 0) +
      (pattern.hasPrintOption && includePaidPhysical ? sheetCharge : 0);

  const handleWishlist = () => {
    requireAuth(() => {
      toggleItem({
        id: pattern.id,
        kind: 'pattern',
        slug: pattern.slug,
        category: pattern.category,
        title: pattern.title,
        subtitle: pattern.categoryLabel,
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
            showToast(`Downloading ${result.fileName} (one-time link). Saved in Account > Downloads.`);
          } else {
            showToast(`Saved ${result.fileName} to Account > Downloads.`);
          }
        } catch (err) {
          showToast(err instanceof Error ? err.message : 'Could not start download. Try again.');
        } finally {
          setDownloading(false);
        }
      });
      return;
    }

    requireAuth(() => {
      if (includePaidDigital) {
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
          image: pattern.image ?? pattern.gallery?.[0] ?? null,
        });
      }

      if (pattern.hasPrintOption && includePaidPhysical && sheetCharge > 0) {
        addItem({
          id: `print_addon:${pattern.id}:${selectedSheet}`,
          itemId: pattern.id,
          slug: pattern.slug,
          category: pattern.category,
          title: `${pattern.title} — ${activeSheetOption.label}`,
          type: 'print_addon',
          price: sheetCharge,
          quantity: 1,
          variantLabel: `Printed copy on ${activeSheetOption.label.toLowerCase()}`,
          illustration: pattern.illustration,
          image: pattern.image ?? pattern.gallery?.[0] ?? null,
        });
      }
    });
  };

  const handleOrderPhysicalSheet = (sheetId: PhysicalSheetType = selectedSheet) => {
    const chosen =
      PHYSICAL_SHEET_OPTIONS.find((opt) => opt.id === sheetId) ?? PHYSICAL_SHEET_OPTIONS[0];
    setSelectedSheet(chosen.id);
    requireAuth(() => {
      addItem({
        id: `print_addon:${pattern.id}:${chosen.id}`,
        itemId: pattern.id,
        slug: pattern.slug,
        category: pattern.category,
        title: `${pattern.title} — ${chosen.label}`,
        type: 'print_addon',
        price: sheetCharge,
        quantity: 1,
        variantLabel: `Printed copy on ${chosen.label.toLowerCase()}`,
        illustration: pattern.illustration,
        image: pattern.image ?? pattern.gallery?.[0] ?? null,
      });
      router.push('/checkout');
    });
  };

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
      {/* Gallery column */}
      <div className="lg:col-span-6">
        <div className="relative overflow-hidden rounded-[10px] border border-line bg-cream">
          <ProductImage
            src={gallery[safeThumbIndex]}
            alt={pattern.title}
            type={pattern.illustration}
            aspectRatio="4/5"
            sizes="(max-width: 1024px) 100vw, 50vw"
            priority
          />

          {gallery.length > 1 && (
            <>
              <button
                type="button"
                aria-label="Previous image"
                onClick={() =>
                  setActiveThumb((prev) => (prev - 1 + gallery.length) % gallery.length)
                }
                className="absolute left-3 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-line bg-paper/90 text-ink transition-colors hover:border-ink hover:bg-paper cursor-pointer"
              >
                <ChevronLeft className="h-5 w-5" strokeWidth={1.8} aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label="Next image"
                onClick={() => setActiveThumb((prev) => (prev + 1) % gallery.length)}
                className="absolute right-3 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-line bg-paper/90 text-ink transition-colors hover:border-ink hover:bg-paper cursor-pointer"
              >
                <ChevronRight className="h-5 w-5" strokeWidth={1.8} aria-hidden="true" />
              </button>
              <span className="absolute bottom-3 right-3 rounded-full bg-ink/80 px-2.5 py-1 text-[12px] font-semibold text-paper tabular-nums">
                {safeThumbIndex + 1} / {gallery.length}
              </span>
            </>
          )}
        </div>

        {gallery.length > 1 && (
          <div className="mt-3 grid grid-cols-4 gap-3 sm:grid-cols-5">
            {gallery.map((img, idx) => (
              <button
                key={`${img}-${idx}`}
                type="button"
                onClick={() => setActiveThumb(idx)}
                aria-label={`View preview ${idx + 1}`}
                aria-pressed={safeThumbIndex === idx}
                className={cn(
                  'overflow-hidden rounded-[6px] border-2 bg-paper transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold',
                  safeThumbIndex === idx ? 'border-ink' : 'border-line hover:border-ink/60'
                )}
              >
                <ProductImage
                  src={img}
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
          {pattern.categoryLabel}
        </p>

        <h1 className="font-heading-section mt-2 text-ink">
          {pattern.title}
        </h1>

        <div className="mt-4">
          {!pattern.isFree && totalShownPrice === 0 ? (
            <span className="tabular-nums text-[24px] font-semibold text-ink">
              {formatINR(
                pattern.hasPrintOption ? Math.min(pattern.price, brownPrice) : pattern.price
              )}
              {pattern.hasPrintOption && brownPrice !== pattern.price ? '+' : ''}
            </span>
          ) : (
            <Price
              amount={totalShownPrice}
              isFree={pattern.isFree && freeFormatChoice === 'softcopy'}
              className="text-[24px]"
            />
          )}
        </div>

        <p className="mt-4 text-[15px] leading-relaxed text-ink">{pattern.description}</p>

        {/* Format / Sheet selector for free patterns */}
        {pattern.isFree && (
          <div className="mt-6 space-y-3">
            <p className="text-[13px] font-semibold uppercase tracking-[0.04em] text-muted">
              Choose format
            </p>

            {/* Option 1: Free Softcopy */}
            <button
              type="button"
              onClick={() => setFreeFormatChoice('softcopy')}
              aria-pressed={freeFormatChoice === 'softcopy'}
              className={cn(
                'flex w-full items-start gap-3.5 rounded-[8px] border p-4 text-left transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold',
                freeFormatChoice === 'softcopy'
                  ? 'border-ink bg-paper ring-1 ring-ink'
                  : 'border-line bg-cream hover:border-ink/60'
              )}
            >
              <span
                className={cn(
                  'mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border',
                  freeFormatChoice === 'softcopy'
                    ? 'border-ink bg-ink text-paper'
                    : 'border-input-border bg-paper'
                )}
              >
                {freeFormatChoice === 'softcopy' && <Check className="h-3 w-3" strokeWidth={2.5} />}
              </span>
              <span className="flex-1">
                <span className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-[15px] font-bold text-ink">
                    <FileText className="h-4 w-4 text-muted" strokeWidth={1.6} aria-hidden="true" />
                    Digital softcopy
                  </span>
                  <span className="text-[14px] font-bold text-gold-text">Free</span>
                </span>
                <span className="mt-1 block text-[13px] text-muted">
                  Instant A0 plotter &amp; A4 printable download saved to your account.
                </span>
              </span>
            </button>

            {/* Option 2: Printed Physical Sheet */}
            <div
              className={cn(
                'rounded-[8px] border transition-colors duration-150',
                freeFormatChoice === 'physical'
                  ? 'border-ink bg-paper ring-1 ring-ink'
                  : 'border-line bg-cream hover:border-ink/60'
              )}
            >
              <button
                type="button"
                onClick={() => setFreeFormatChoice('physical')}
                aria-pressed={freeFormatChoice === 'physical'}
                className="flex w-full items-start gap-3.5 p-4 text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
              >
                <span
                  className={cn(
                    'mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border',
                    freeFormatChoice === 'physical'
                      ? 'border-ink bg-ink text-paper'
                      : 'border-input-border bg-paper'
                  )}
                >
                  {freeFormatChoice === 'physical' && <Check className="h-3 w-3" strokeWidth={2.5} />}
                </span>
                <span className="flex-1">
                  <span className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 text-[15px] font-bold text-ink">
                      <Package className="h-4 w-4 text-muted" strokeWidth={1.6} aria-hidden="true" />
                      Printed physical sheet
                    </span>
                    <span className="text-[14px] font-bold text-ink">
                      {brownPrice === whitePrice
                        ? formatINR(brownPrice)
                        : `${formatINR(Math.min(brownPrice, whitePrice))}–${formatINR(Math.max(brownPrice, whitePrice))}`}
                    </span>
                  </span>
                  <span className="mt-1 block text-[13px] text-muted">
                    Full-scale A0 sheets plotted on 90 GSM paper. Payment required at checkout.
                  </span>
                </span>
              </button>

              {freeFormatChoice === 'physical' && (
                <div className="border-t border-line bg-cream/70 px-4 py-3.5 pl-12">
                  <p className="mb-2.5 text-[12px] font-semibold uppercase tracking-[0.04em] text-muted">
                    Select sheet paper
                  </p>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {PHYSICAL_SHEET_OPTIONS.map((opt) => {
                      const active = selectedSheet === opt.id;
                      const optPrice = opt.id === 'white' ? whitePrice : brownPrice;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setSelectedSheet(opt.id)}
                          aria-pressed={active}
                          className={cn(
                            'flex items-center gap-3 rounded-[6px] border px-3 py-2.5 text-left transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold',
                            active
                              ? 'border-ink bg-paper'
                              : 'border-line bg-paper/70 hover:border-ink/60'
                          )}
                        >
                          <span
                            aria-hidden="true"
                            className={cn(
                              'h-5 w-5 shrink-0 rounded-[4px] border border-ink/25',
                              opt.id === 'brown' ? 'bg-[#c8a878]' : 'bg-white'
                            )}
                          />
                          <span className="min-w-0 flex-1">
                            <span className="flex items-center justify-between gap-2 text-[13px] font-bold text-ink">
                              <span>{opt.label}</span>
                              <span>{formatINR(optPrice)}</span>
                            </span>
                            <span className="block text-[11px] text-muted">
                              {opt.id === 'brown' ? '90 GSM kraft paper' : '90 GSM white bond'}
                            </span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Multi-select format options for paid patterns */}
        {!pattern.isFree && pattern.hasPrintOption && sheetCharge > 0 && (
          <div className="mt-6 space-y-3">
            <p className="text-[13px] font-semibold uppercase tracking-[0.04em] text-muted">
              Select formats
            </p>

            {/* Digital softcopy checkbox */}
            <label
              className={cn(
                'flex w-full cursor-pointer items-start gap-3.5 rounded-[8px] border p-3.5 text-left transition-colors duration-150',
                includePaidDigital
                  ? 'border-ink bg-paper ring-1 ring-ink'
                  : 'border-line bg-cream hover:border-ink/60'
              )}
            >
              <input
                type="checkbox"
                checked={includePaidDigital}
                onChange={(e) => setIncludePaidDigital(e.target.checked)}
                className="mt-0.5 h-4 w-4 shrink-0 accent-ink"
              />
              <span className="flex-1">
                <span className="flex items-center justify-between gap-2">
                  <span className="text-[14px] font-bold text-ink">Digital softcopy</span>
                  <span className="text-[14px] font-bold text-ink">
                    {formatINR(pattern.price)}
                  </span>
                </span>
                <span className="mt-0.5 block text-[12px] text-muted">
                  Instant A0 plotter &amp; A4 printable download.
                </span>
              </span>
            </label>

            {/* Physical sheet checkbox + paper picker */}
            <div
              className={cn(
                'rounded-[8px] border transition-colors duration-150',
                includePaidPhysical
                  ? 'border-ink bg-paper ring-1 ring-ink'
                  : 'border-line bg-cream hover:border-ink/60'
              )}
            >
              <label className="flex w-full cursor-pointer items-start gap-3.5 p-3.5 text-left">
                <input
                  type="checkbox"
                  checked={includePaidPhysical}
                  onChange={(e) => setIncludePaidPhysical(e.target.checked)}
                  className="mt-0.5 h-4 w-4 shrink-0 accent-ink"
                />
                <span className="flex-1">
                  <span className="flex items-center justify-between gap-2">
                    <span className="text-[14px] font-bold text-ink">Physical sheet</span>
                    <span className="text-[14px] font-bold text-ink">
                      {brownPrice === whitePrice
                        ? formatINR(brownPrice)
                        : `${formatINR(Math.min(brownPrice, whitePrice))}–${formatINR(Math.max(brownPrice, whitePrice))}`}
                    </span>
                  </span>
                  <span className="mt-0.5 block text-[12px] text-muted">
                    Full-scale A0 plots on Brown or White paper delivered to your address.
                  </span>
                </span>
              </label>

              {includePaidPhysical && (
                <div className="border-t border-line bg-cream/70 p-3.5">
                  <p className="mb-2 text-[12px] font-semibold uppercase tracking-[0.04em] text-muted">
                    Select sheet paper
                  </p>
                  <div className="grid grid-cols-2 gap-2.5">
                    {PHYSICAL_SHEET_OPTIONS.map((opt) => {
                      const active = selectedSheet === opt.id;
                      const optPrice = opt.id === 'white' ? whitePrice : brownPrice;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setSelectedSheet(opt.id)}
                          aria-pressed={active}
                          className={cn(
                            'flex items-center gap-2.5 rounded-[6px] border px-3 py-2 text-left text-[13px] font-semibold transition-colors duration-150 cursor-pointer',
                            active
                              ? 'border-ink bg-paper text-ink'
                              : 'border-line bg-paper/70 text-muted hover:border-ink/60 hover:text-ink'
                          )}
                        >
                          <span
                            aria-hidden="true"
                            className={cn(
                              'h-4 w-4 shrink-0 rounded-[3px] border border-ink/25',
                              opt.id === 'brown' ? 'bg-[#c8a878]' : 'bg-white'
                            )}
                          />
                          <span className="flex flex-1 items-center justify-between gap-2">
                            <span>{opt.label}</span>
                            <span>{formatINR(optPrice)}</span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Primary actions */}
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <Button
            variant="primary"
            disabled={
              downloading ||
              (!pattern.isFree &&
                pattern.hasPrintOption &&
                !includePaidDigital &&
                !includePaidPhysical)
            }
            onClick={() => {
              if (pattern.isFree && freeFormatChoice === 'physical') {
                handleOrderPhysicalSheet(selectedSheet);
                return;
              }
              handlePrimaryAction();
            }}
            className="flex-1 sm:flex-none"
          >
            {pattern.isFree ? (
              freeFormatChoice === 'physical' ? (
                <>
                  Pay {formatINR(sheetCharge)} for {activeSheetOption.label}
                  <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                </>
              ) : (
                <>
                  <Download className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                  {downloading ? 'Preparing file...' : 'Download free softcopy'}
                </>
              )
            ) : !pattern.hasPrintOption ? (
              `Add to bag — ${formatINR(pattern.price)}`
            ) : !includePaidDigital && !includePaidPhysical ? (
              'Select a format'
            ) : includePaidDigital && includePaidPhysical ? (
              `Add to bag — ${formatINR(totalShownPrice)}`
            ) : includePaidPhysical ? (
              `Add ${activeSheetOption.label} to bag — ${formatINR(sheetCharge)}`
            ) : (
              `Add softcopy to bag — ${formatINR(pattern.price)}`
            )}
          </Button>

          <Button
            variant="secondary"
            onClick={handleWishlist}
            aria-pressed={wishlisted}
          >
            <Heart
              className="h-4 w-4"
              strokeWidth={1.6}
              fill={wishlisted ? 'currentColor' : 'none'}
              aria-hidden="true"
            />
            {wishlisted ? 'Wishlisted' : 'Wishlist'}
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

          <div className="border-t border-line pt-4">
            <h2 className="text-[13px] font-bold text-ink">Sizes covered</h2>
            <div className="mt-2 flex flex-wrap gap-2">
              {pattern.sizesCovered
                .split(',')
                .map((s) => s.trim())
                .filter(Boolean)
                .map((sz) => (
                  <span
                    key={sz}
                    className="rounded-[4px] border border-line bg-cream px-2.5 py-1 text-[13px] font-medium text-ink"
                  >
                    {sz}
                  </span>
                ))}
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
