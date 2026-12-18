'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AuthGate } from '@/components/features/auth/AuthGate';
import { Button, buttonClasses } from '@/components/ui/Button';
import { Notice } from '@/components/ui/Price';
import { ProductImage } from '@/components/ui/ProductImage';
import { QuantityStepper } from '@/components/ui/QuantityStepper';
import { Skeleton } from '@/components/ui/Skeleton';
import { useBag } from '@/context/BagProvider';
import { useRequireAuth } from '@/context/AuthProvider';
import { SHIPPING_CONFIG } from '@/lib/config';
import { formatINR } from '@/lib/format';

export function BagClient() {
  const router = useRouter();
  const requireAuth = useRequireAuth();
  const {
    items,
    hydrated,
    subtotal,
    physicalSubtotal,
    shipping,
    total,
    hasPhysicalItems,
    removeItem,
    updateQuantity,
  } = useBag();

  const digitalItems = items.filter((i) => i.type === 'digital');
  const physicalItems = items.filter((i) => i.type === 'physical' || i.type === 'print_addon');

  return (
    <AuthGate
      title="Sign in to view your bag"
      description="Sign in to save items in your shopping bag and proceed to checkout."
    >
      {!hydrated ? (
        <div className="space-y-4">
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-28 w-full" />
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-[6px] border border-line bg-white px-6 py-12 text-center">
          <h2 className="text-[20px] font-extrabold text-ink">Your bag is empty</h2>
          <p className="mx-auto mt-2 max-w-md text-[14px] text-muted">
            Browse downloadable garment patterns or finished clothing in the store.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link href="/patterns" className={buttonClasses({ variant: 'primary' })}>
              Explore patterns
            </Link>
            <Link href="/shop" className={buttonClasses({ variant: 'secondary' })}>
              Visit shop
            </Link>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Bag line items */}
          <div className="space-y-8 lg:col-span-8">
            {digitalItems.length > 0 && (
              <section aria-labelledby="bag-digital-heading">
                <h2 id="bag-digital-heading" className="text-[18px] font-extrabold text-ink">
                  Digital downloads ({digitalItems.length})
                </h2>
                <div className="mt-3 divide-y divide-line rounded-[6px] border border-line bg-white">
                  {digitalItems.map((item) => (
                    <div key={item.id} className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center">
                      <div className="w-24 shrink-0 overflow-hidden rounded-[4px] border border-line">
                        <ProductImage src={item.image ?? null} alt={item.title} type={item.illustration} aspectRatio="4/5" />
                      </div>
                      <div className="flex-1">
                        <p className="text-[15px] font-bold text-ink">{item.title}</p>
                        <p className="mt-0.5 text-[13px] text-muted">
                          Digital download{item.formats?.length ? ` (${item.formats.join(', ')})` : ''}
                        </p>
                        <button
                          type="button"
                          onClick={() => removeItem(item.id)}
                          className="mt-2 text-[13px] font-medium text-error hover:underline underline-offset-4 cursor-pointer"
                        >
                          Remove
                        </button>
                      </div>
                      <div className="text-left sm:text-right">
                        <p className="text-[16px] font-extrabold text-ink">{formatINR(item.price)}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {physicalItems.length > 0 && (
              <section aria-labelledby="bag-physical-heading">
                <h2 id="bag-physical-heading" className="text-[18px] font-extrabold text-ink">
                  Physical items ({physicalItems.reduce((s, i) => s + i.quantity, 0)})
                </h2>
                <div className="mt-3 divide-y divide-line rounded-[6px] border border-line bg-white">
                  {physicalItems.map((item) => (
                    <div key={item.id} className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center">
                      <div className="w-24 shrink-0 overflow-hidden rounded-[4px] border border-line">
                        <ProductImage src={item.image ?? null} alt={item.title} type={item.illustration} aspectRatio="4/5" />
                      </div>
                      <div className="flex-1">
                        <p className="text-[15px] font-bold text-ink">{item.title}</p>
                        {item.variantLabel && (
                          <p className="mt-0.5 text-[13px] text-muted">{item.variantLabel}</p>
                        )}
                        <div className="mt-3 flex flex-wrap items-center gap-4">
                          <QuantityStepper
                            value={item.quantity}
                            onChange={(qty) => updateQuantity(item.id, qty)}
                            label={item.title}
                          />
                          <button
                            type="button"
                            onClick={() => removeItem(item.id)}
                            className="text-[13px] font-medium text-error hover:underline underline-offset-4 cursor-pointer"
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                      <div className="text-left sm:text-right">
                        <p className="text-[16px] font-extrabold text-ink">
                          {formatINR(item.price * item.quantity)}
                        </p>
                        {item.quantity > 1 && (
                          <p className="text-[12px] text-muted">{formatINR(item.price)} each</p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </div>

          {/* Summary */}
          <aside className="lg:col-span-4">
            <div className="rounded-[6px] border border-line bg-white p-6">
              <h2 className="text-[18px] font-extrabold text-ink">Order summary</h2>

              <dl className="mt-4 space-y-3 border-b border-line pb-4 text-[14px]">
                <div className="flex justify-between">
                  <dt className="text-muted">Subtotal</dt>
                  <dd className="font-bold text-ink">{formatINR(subtotal)}</dd>
                </div>

                {hasPhysicalItems && (
                  <div className="flex justify-between">
                    <dt className="text-muted">Shipping</dt>
                    <dd className="font-bold text-ink">
                      {shipping === 0 ? 'Free' : formatINR(shipping)}
                    </dd>
                  </div>
                )}
              </dl>

              <div className="mt-4 flex items-center justify-between">
                <span className="text-[15px] font-bold text-ink">Total</span>
                <span className="text-[20px] font-black text-ink">{formatINR(total)}</span>
              </div>

              {hasPhysicalItems && (
                <Notice className="mt-4">
                  A delivery address is required at checkout for physical garments or printed brown-sheet patterns.
                  {physicalSubtotal < SHIPPING_CONFIG.freeAboveInr &&
                    ` Add ${formatINR(SHIPPING_CONFIG.freeAboveInr - physicalSubtotal)} more in physical items for free shipping.`}
                </Notice>
              )}

              <div className="mt-5">
                <Button
                  variant="primary"
                  className="w-full"
                  onClick={() => requireAuth(() => router.push('/checkout'))}
                >
                  Checkout
                </Button>
              </div>
            </div>
          </aside>
        </div>
      )}
    </AuthGate>
  );
}
