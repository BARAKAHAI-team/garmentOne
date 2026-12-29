'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ChevronLeft, ChevronRight, Download, Heart, Printer, Ruler, ShoppingBag } from 'lucide-react';
import { ProductImage } from '@/components/ui/ProductImage';
import { Button } from '@/components/ui/Button';
import { Price, StatusText } from '@/components/ui/Price';
import { QuantityStepper } from '@/components/ui/QuantityStepper';
import { Modal } from '@/components/ui/Modal';
import { useBag } from '@/context/BagProvider';
import { useWishlist } from '@/context/WishlistProvider';
import { useRequireAuth } from '@/context/AuthProvider';
import { useToast } from '@/context/ToastProvider';
import { getBackendApiBase } from '@/lib/checkout/client';
import { createClient } from '@/lib/supabase/client';
import { SHIPPING_CONFIG } from '@/lib/config';
import { formatINR } from '@/lib/format';
import { cn } from '@/lib/cn';
import type { Product } from '@/types';

const SWATCH_CLASSES: Record<string, string> = {
  ink: 'bg-ink border-ink',
  white: 'bg-white border-input-border',
  'gold-deep': 'bg-gold-deep border-gold-deep',
  'on-dark-line': 'bg-on-dark-line border-on-dark-line',
  placeholder: 'bg-placeholder border-input-border',
  error: 'bg-error border-error',
  'gold-text': 'bg-gold-text border-gold-text',
};

export function ProductDetailClient({ product }: { product: Product }) {
  const router = useRouter();
  const { addItem } = useBag();
  const { isWishlisted, toggleItem } = useWishlist();
  const requireAuth = useRequireAuth();
  const { showToast } = useToast();

  const sizes = useMemo(
    () => Array.from(new Set(product.variants.map((v) => v.size))),
    [product.variants]
  );
  const colors = useMemo(() => {
    const map = new Map<string, string>();
    product.variants.forEach((v) => {
      if (!map.has(v.color)) map.set(v.color, v.colorHex);
    });
    return Array.from(map.entries()).map(([color, colorHex]) => ({ color, colorHex }));
  }, [product.variants]);

  const defaultVariant =
    product.variants.find((v) => v.stock > 0) ?? product.variants[0];

  const [selectedSize, setSelectedSize] = useState(defaultVariant?.size ?? sizes[0] ?? '');
  const [selectedColor, setSelectedColor] = useState(defaultVariant?.color ?? colors[0]?.color ?? '');
  const [quantity, setQuantity] = useState(1);
  const [activeThumb, setActiveThumb] = useState(0);
  const [sizeChartOpen, setSizeChartOpen] = useState(false);

  const selectedVariant = product.variants.find(
    (v) => v.size === selectedSize && v.color === selectedColor
  );

  const stockCount = selectedVariant?.stock ?? 0;
  const isAvailable = Boolean(selectedVariant && stockCount > 0);
  const wishlisted = isWishlisted(product.id);

  // Use the selected colour's gallery if any images are uploaded for that colour; otherwise fall back to main product gallery.
  const colorVariants = product.variants.filter((v) => v.color === selectedColor);
  const colorGallery = Array.from(
    new Set(
      colorVariants
        .flatMap((v) => [...(v.gallery ?? []), v.image ?? ''])
        .filter((u): u is string => typeof u === 'string' && u.trim().length > 0)
    )
  );
  const baseGallery = [
    ...(Array.isArray(product.gallery) ? product.gallery : []),
    product.image,
  ].filter((u): u is string => typeof u === 'string' && u.trim().length > 0);
  const gallery =
    colorGallery.length > 0
      ? colorGallery
      : baseGallery.length > 0
        ? Array.from(new Set(baseGallery))
        : [null];
  const safeThumbIndex = activeThumb < gallery.length ? activeThumb : 0;
  const activeColorImage = colorGallery[0] ?? product.image ?? null;

  const handleSizeSelect = (size: string) => {
    setSelectedSize(size);
    setQuantity(1);
  };

  const handleColorSelect = (color: string) => {
    setSelectedColor(color);
    setActiveThumb(0);
    setQuantity(1);
  };

  const handleAddToBag = () => {
    if (!selectedVariant || !isAvailable) return;
    requireAuth(() => {
      addItem({
        id: `physical:${product.id}:${selectedVariant.id}`,
        itemId: product.id,
        slug: product.slug,
        title: product.name,
        type: 'physical',
        price: product.price,
        quantity,
        variantId: selectedVariant.id,
        variantLabel: `Size ${selectedVariant.size}, ${selectedVariant.color}`,
        illustration: product.illustration,
        image: activeColorImage,
      });
    });
  };

  const handleOrderNow = () => {
    if (!selectedVariant || !isAvailable) return;
    requireAuth(() => {
      addItem({
        id: `physical:${product.id}:${selectedVariant.id}`,
        itemId: product.id,
        slug: product.slug,
        title: product.name,
        type: 'physical',
        price: product.price,
        quantity,
        variantId: selectedVariant.id,
        variantLabel: `Size ${selectedVariant.size}, ${selectedVariant.color}`,
        illustration: product.illustration,
        image: activeColorImage,
      });
      router.push('/checkout');
    });
  };

  const printFilePrice = Number(product.printFile?.priceInr ?? 0);
  const isPaidPrintFile = Boolean(product.printFile && printFilePrice > 0);

  const handleDownloadPrintFile = () => {
    if (!product.printFile) return;
    if (isPaidPrintFile) {
      requireAuth(() => {
        addItem({
          id: `digital_product:${product.id}`,
          itemId: product.id,
          slug: product.slug,
          title: `${product.name} — Print File`,
          type: 'digital',
          price: printFilePrice,
          quantity: 1,
          variantLabel: 'Digital print artwork',
          formats: ['PDF'],
          illustration: product.illustration,
          image: product.image,
        });
        router.push('/checkout');
      });
      return;
    }

    const printUrl = product.printFile.url;
    const printName = product.printFile.fileName || `${product.slug}-print`;
    requireAuth(async () => {
      if (printUrl.startsWith('r2://')) {
        try {
          const backendBase = getBackendApiBase();
          const { data: sessionData } = await createClient().auth.getSession();
          const token = sessionData.session?.access_token;
          const res = await fetch(
            `${backendBase || '/api'}/downloads/print?slug=${encodeURIComponent(product.slug)}`,
            { headers: token ? { Authorization: `Bearer ${token}` } : {} }
          );
          const data = (await res.json().catch(() => null)) as
            | { downloadUrl?: string; fileName?: string; error?: string }
            | null;
          if (!res.ok || !data?.downloadUrl) {
            showToast(data?.error ?? 'Could not start print file download.');
            return;
          }
          window.open(data.downloadUrl, '_blank', 'noopener,noreferrer');
          showToast(`Downloading ${data.fileName || printName} (one-time link expires in 60s).`);
        } catch {
          showToast('Could not start print file download.');
        }
        return;
      }

      const a = document.createElement('a');
      a.href = printUrl;
      a.download = printName;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      showToast(`Downloading ${printName} to print on your own T-shirt.`);
    });
  };

  const handleWishlist = () => {
    requireAuth(() => {
      toggleItem({
        id: product.id,
        kind: 'product',
        slug: product.slug,
        category: product.categoryLabel,
        title: product.name,
        subtitle: product.shortDescription,
        price: product.price,
        illustration: product.illustration,
        image: product.image,
      });
    });
  };

  let stockText = 'Out of stock';
  let stockTone: 'default' | 'muted' | 'error' = 'error';
  if (!selectedVariant) {
    stockText = 'Not made in this size and colour combination';
    stockTone = 'error';
  } else if (stockCount === 0) {
    stockText = 'Out of stock';
    stockTone = 'error';
  } else if (stockCount <= 3) {
    stockText = `Only ${stockCount} left`;
    stockTone = 'default';
  } else {
    stockText = 'In stock';
    stockTone = 'muted';
  }

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
      {/* Gallery */}
      <div className="lg:sticky lg:top-24 lg:self-start lg:col-span-6">
        <div className="relative overflow-hidden rounded-[10px] border border-line bg-paper">
          <ProductImage
            src={gallery[safeThumbIndex] ?? null}
            alt={product.name}
            type={product.illustration}
            aspectRatio="4/5"
            sizes="(max-width: 1024px) 100vw, 50vw"
            priority
          />

          {gallery.length > 1 && (
            <>
              <button
                type="button"
                aria-label="Previous photo"
                onClick={() =>
                  setActiveThumb((prev) => (prev - 1 + gallery.length) % gallery.length)
                }
                className="absolute left-3 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-line bg-paper/90 text-ink transition-colors hover:border-ink hover:bg-paper cursor-pointer"
              >
                <ChevronLeft className="h-5 w-5" strokeWidth={1.8} aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label="Next photo"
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
                aria-label={`View photo ${idx + 1}`}
                aria-pressed={safeThumbIndex === idx}
                className={cn(
                  'overflow-hidden rounded-[6px] border-2 bg-paper transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold',
                  safeThumbIndex === idx ? 'border-ink' : 'border-line hover:border-ink/60'
                )}
              >
                <ProductImage src={img} alt="" type={product.illustration} aspectRatio="4/5" />
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Details & variants */}
      <div className="lg:col-span-6">
        <p className="text-[14px] font-medium text-muted">{product.categoryLabel}</p>
        <h1 className="font-heading-section mt-2 text-ink">
          {product.name}
        </h1>

        <div className="mt-3 flex items-center gap-4">
          <Price amount={product.price} className="text-[24px]" />
          <StatusText label={stockText} tone={stockTone} />
        </div>

        <p className="mt-4 text-[15px] leading-relaxed text-ink">{product.description}</p>

        {/* Colour selector */}
        <div className="mt-6">
          <p className="mb-2 text-[13px] font-bold text-ink">
            Colour: <span className="font-medium text-muted">{selectedColor}</span>
          </p>
          <div className="flex flex-wrap gap-2">
            {colors.map(({ color, colorHex }) => {
              const active = selectedColor === color;
              const isHex = colorHex.startsWith('#');
              const swatchClass = isHex
                ? 'border-input-border'
                : SWATCH_CLASSES[colorHex] ?? 'bg-placeholder border-input-border';
              return (
                <button
                  key={color}
                  type="button"
                  onClick={() => handleColorSelect(color)}
                  aria-pressed={active}
                  className={cn(
                    'inline-flex h-11 items-center gap-2 rounded-[4px] border px-3.5 text-[13px] font-bold transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink',
                    active
                      ? 'border-ink bg-cream text-ink'
                      : 'border-input-border bg-white text-ink hover:border-ink'
                  )}
                >
                  <span
                    aria-hidden="true"
                    style={isHex ? { backgroundColor: colorHex } : undefined}
                    className={cn('h-3.5 w-3.5 rounded-[2px] border', swatchClass)}
                  />
                  <span>{color}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Size selector + Size chart button */}
        <div className="mt-6">
          <div className="mb-2 flex items-center justify-between">
            <p className="text-[13px] font-bold text-ink">
              Size: <span className="font-medium text-muted">{selectedSize}</span>
            </p>
            <button
              type="button"
              onClick={() => setSizeChartOpen(true)}
              className="inline-flex items-center gap-1.5 text-[13px] font-bold text-gold-text hover:underline underline-offset-4 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
            >
              <Ruler className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
              Size chart
            </button>
          </div>

          <div className="flex flex-wrap gap-2">
            {sizes.map((size) => {
              const active = selectedSize === size;
              const matchForColor = product.variants.find(
                (v) => v.size === size && v.color === selectedColor
              );
              const unavailable = !matchForColor || matchForColor.stock === 0;
              return (
                <button
                  key={size}
                  type="button"
                  onClick={() => handleSizeSelect(size)}
                  aria-pressed={active}
                  className={cn(
                    'min-w-[48px] h-11 rounded-[4px] border px-3 text-[13px] font-bold transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink',
                    active
                      ? 'border-ink bg-ink text-on-dark'
                      : 'border-input-border bg-white text-ink hover:border-ink',
                    unavailable && !active && 'text-muted line-through'
                  )}
                >
                  {size}
                </button>
              );
            })}
          </div>
        </div>

        {/* Quantity + Buy / Order new T-shirt */}
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <QuantityStepper
            value={quantity}
            min={1}
            max={Math.max(1, Math.min(10, stockCount))}
            disabled={!isAvailable}
            onChange={setQuantity}
          />

          <Button
            variant="primary"
            disabled={!isAvailable}
            onClick={handleAddToBag}
            className="flex-1 sm:flex-none"
          >
            <ShoppingBag className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
            {isAvailable ? 'Add to bag' : 'Unavailable'}
          </Button>

          {isAvailable && (
            <Button variant="secondary" onClick={handleOrderNow}>
              Order now
            </Button>
          )}

          <Button variant="secondary" onClick={handleWishlist} aria-pressed={wishlisted}>
            <Heart
              className="h-4 w-4"
              strokeWidth={1.6}
              fill={wishlisted ? 'currentColor' : 'none'}
              aria-hidden="true"
            />
            {wishlisted ? 'Wishlisted' : 'Wishlist'}
          </Button>
        </div>

        {/* DIY Print File option (download & print on your own T-shirt) */}
        {product.printFile && (
          <div className="mt-5 rounded-[8px] border border-line bg-cream p-4">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div className="min-w-0">
                <p className="inline-flex items-center gap-2 text-[14px] font-bold text-ink">
                  <Printer className="h-4 w-4 text-gold-text" strokeWidth={1.7} aria-hidden="true" />
                  Print on your own T-shirt
                  <span className="text-[13px] font-semibold text-gold-text">
                    ({isPaidPrintFile ? formatINR(printFilePrice) : 'Free'})
                  </span>
                </p>
                <p className="mt-1 text-[13px] text-muted">
                  {isPaidPrintFile
                    ? 'Ready-to-print digital artwork unlocked after purchase.'
                    : 'Free ready-to-print digital artwork for your own T-shirt.'}
                </p>
              </div>
              <Button
                type="button"
                variant={isPaidPrintFile ? 'primary' : 'secondary'}
                size="sm"
                onClick={handleDownloadPrintFile}
                className="shrink-0"
              >
                <Download className="h-4 w-4" strokeWidth={1.7} aria-hidden="true" />
                {isPaidPrintFile ? `Buy print (${formatINR(printFilePrice)})` : 'Download print'}
              </Button>
            </div>
          </div>
        )}

        {!isAvailable && (
          <p role="status" className="mt-3 text-[13px] font-medium text-error">
            {selectedVariant
              ? `${selectedSize} in ${selectedColor} is currently out of stock. Select another size or colour to continue.`
              : `${selectedSize} is not available in ${selectedColor}. Select another combination.`}
          </p>
        )}

        <p className="mt-3 text-[13px] text-muted">
          Flat {formatINR(SHIPPING_CONFIG.flatRateInr)} shipping on physical items. Free shipping on physical orders above {formatINR(SHIPPING_CONFIG.freeAboveInr)}.
        </p>

        {/* Product details */}
        <div className="mt-8 space-y-4 border-t border-line pt-6 text-[14px]">
          <div>
            <h2 className="font-bold text-ink">Fabric</h2>
            <p className="mt-1 text-muted">{product.fabricDetails}</p>
          </div>
          <div>
            <h2 className="font-bold text-ink">Fit</h2>
            <p className="mt-1 text-muted">{product.fitDetails}</p>
          </div>
          <div>
            <h2 className="font-bold text-ink">Care</h2>
            <p className="mt-1 text-muted">{product.careInstructions}</p>
          </div>
        </div>
      </div>

      {/* Size chart modal */}
      <Modal
        open={sizeChartOpen}
        onOpenChange={setSizeChartOpen}
        title={`${product.name} — Size chart`}
        description={product.sizeChart.note}
        maxWidthClassName="max-w-[540px]"
      >
        <div className="overflow-x-auto rounded-[6px] border border-line">
          <table className="w-full border-collapse text-left text-[14px] tabular-nums">
            <thead>
              <tr className="border-b border-line bg-cream text-[13px] font-medium text-muted">
                <th className="px-4 py-2.5">Size</th>
                <th className="px-4 py-2.5">Chest ({product.sizeChart.unit})</th>
                <th className="px-4 py-2.5">Waist ({product.sizeChart.unit})</th>
                <th className="px-4 py-2.5">Length ({product.sizeChart.unit})</th>
                {product.sizeChart.rows.some((r) => r.shoulder) && (
                  <th className="px-4 py-2.5">Shoulder ({product.sizeChart.unit})</th>
                )}
              </tr>
            </thead>
            <tbody>
              {product.sizeChart.rows.map((row) => (
                <tr key={row.size} className="border-b border-line last:border-b-0">
                  <td className="px-4 py-2.5 font-semibold text-ink">{row.size}</td>
                  <td className="px-4 py-2.5 text-muted">{row.chest}</td>
                  <td className="px-4 py-2.5 text-muted">{row.waist}</td>
                  <td className="px-4 py-2.5 text-muted">{row.length}</td>
                  {product.sizeChart.rows.some((r) => r.shoulder) && (
                    <td className="px-4 py-2.5 text-muted">{row.shoulder ?? '—'}</td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Modal>
    </div>
  );
}
