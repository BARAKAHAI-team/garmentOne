'use client';
// @refresh reset

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { AuthGate } from '@/components/features/auth/AuthGate';
import { Button, buttonClasses } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Notice } from '@/components/ui/Price';
import { Skeleton } from '@/components/ui/Skeleton';
import { useAuth } from '@/context/AuthProvider';
import { useBag } from '@/context/BagProvider';
import { useToast } from '@/context/ToastProvider';
import {
  createCheckoutOrderSession,
  loadRazorpayCheckoutScript,
  verifyRazorpayPayment,
} from '@/lib/checkout/client';
import {
  getMyAddresses,
  saveAddress,
  savePreviewOrder,
} from '@/lib/data';
import { formatINR } from '@/lib/format';
import { cn } from '@/lib/cn';
import type { Address } from '@/types';

const contactSchema = z.object({
  name: z.string().trim().min(2, 'Enter your full name.'),
  phone: z.string().trim().min(10, 'Enter a valid mobile number.'),
  email: z.string().trim().email('Enter a valid email address.'),
});

const addressSchema = z.object({
  fullName: z.string().trim().min(2, 'Recipient name is required.'),
  phone: z.string().trim().min(10, 'Recipient phone is required.'),
  line1: z.string().trim().min(4, 'Street / unit address is required.'),
  line2: z.string().trim().optional(),
  city: z.string().trim().min(2, 'City is required.'),
  state: z.string().trim().min(2, 'State is required.'),
  pinCode: z.string().trim().regex(/^\d{6}$/, 'Enter a valid 6-digit PIN code.'),
});

function CheckoutContent() {
  const router = useRouter();
  const { user } = useAuth();
  const { items, hydrated, subtotal, shipping, total, hasPhysicalItems, clearBag, ensureSynced } = useBag();
  const { showToast } = useToast();

  const [addresses, setAddresses] = useState<Address[]>([]);
  const [addressesLoaded, setAddressesLoaded] = useState(false);
  const [selectedAddressId, setSelectedAddressId] = useState<string>('new');
  const [saveNewAddress, setSaveNewAddress] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const loadingAddresses = hasPhysicalItems && !addressesLoaded;

  const contactForm = useForm<z.infer<typeof contactSchema>>({
    resolver: zodResolver(contactSchema),
    defaultValues: {
      name: user?.name ?? '',
      phone: user?.phone ?? '',
      email: user?.email ?? '',
    },
  });

  const addressForm = useForm<z.infer<typeof addressSchema>>({
    resolver: zodResolver(addressSchema),
    defaultValues: {
      fullName: user?.name ?? '',
      phone: user?.phone ?? '',
      line1: '',
      line2: '',
      city: '',
      state: '',
      pinCode: '',
    },
  });

  useEffect(() => {
    void loadRazorpayCheckoutScript();
    const resetSubmitting = () => {
      setSubmitting(false);
      setVerifying(false);
    };
    window.addEventListener('pageshow', resetSubmitting);
    return () => window.removeEventListener('pageshow', resetSubmitting);
  }, []);

  useEffect(() => {
    if (!user) return;
    contactForm.reset({
      name: user.name,
      phone: user.phone,
      email: user.email,
    });
  }, [user, contactForm]);

  useEffect(() => {
    if (!hasPhysicalItems) return;
    let cancelled = false;
    const load = async () => {
      try {
        const list = await getMyAddresses();
        if (!cancelled) {
          setAddresses(list);
          const def = list.find((a) => a.isDefault) ?? list[0];
          setSelectedAddressId(def ? def.id : 'new');
        }
      } finally {
        if (!cancelled) setAddressesLoaded(true);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [hasPhysicalItems]);

  if (!hydrated) {
    return <Skeleton className="h-64 w-full" />;
  }

  if (items.length === 0) {
    return (
      <div className="rounded-[6px] border border-line bg-white px-6 py-12 text-center">
        <h2 className="text-[20px] font-extrabold text-ink">No items to check out</h2>
        <p className="mt-2 text-[14px] text-muted">Add patterns or garments to your bag first.</p>
        <div className="mt-6 flex justify-center gap-3">
          <Link href="/patterns" className={buttonClasses({ variant: 'primary' })}>
            Browse patterns
          </Link>
          <Link href="/shop" className={buttonClasses({ variant: 'secondary' })}>
            Browse shop
          </Link>
        </div>
      </div>
    );
  }

  const handlePayWithRazorpay = async () => {
    const contactValid = await contactForm.trigger();
    if (!contactValid) return;

    let chosenAddress: Address | undefined;
    if (hasPhysicalItems) {
      if (selectedAddressId === 'new') {
        const addrValid = await addressForm.trigger();
        if (!addrValid) return;
        const vals = addressForm.getValues();
        chosenAddress = {
          id: `addr-checkout-${Date.now()}`,
          fullName: vals.fullName,
          phone: vals.phone,
          line1: vals.line1,
          line2: vals.line2,
          city: vals.city,
          state: vals.state,
          pinCode: vals.pinCode,
        };
      } else {
        chosenAddress = addresses.find((a) => a.id === selectedAddressId);
        if (!chosenAddress) {
          showToast('Select a delivery address.');
          return;
        }
      }
    }

    if (!user) return;

    setSubmitting(true);
    try {
      await ensureSynced();

      if (hasPhysicalItems && selectedAddressId === 'new' && chosenAddress && saveNewAddress) {
        try {
          const updatedList = await saveAddress({
            fullName: chosenAddress.fullName,
            phone: chosenAddress.phone,
            line1: chosenAddress.line1,
            line2: chosenAddress.line2,
            city: chosenAddress.city,
            state: chosenAddress.state,
            pinCode: chosenAddress.pinCode,
            isDefault: addresses.length === 0,
          });
          setAddresses(updatedList);
        } catch {
          // Proceed with checkout even if saving address fails
        }
      }

      const contact = contactForm.getValues();
      const session = await createCheckoutOrderSession({
        contact,
        shippingAddress: chosenAddress,
        items,
      });

      // Zero-rupee / free-only order completed directly on the server
      if (!session.razorpayOrderId || session.amountPaise === 0) {
        if (!session.persistedInSupabase) {
          savePreviewOrder({
            user,
            contact,
            items,
            shippingAddress: chosenAddress,
            orderNumber: session.orderNumber,
            paymentMethod: 'Razorpay',
            paymentId: `free_${session.orderNumber}`,
          });
        }
        clearBag();
        router.push(`/checkout/success?order=${encodeURIComponent(session.orderNumber)}`);
        return;
      }

      const loaded = await loadRazorpayCheckoutScript();
      if (!loaded || !window.Razorpay) {
        throw new Error('Could not load the Razorpay checkout modal. Check your connection.');
      }

      const rzp = new window.Razorpay({
        key: session.keyId,
        amount: session.amountPaise,
        currency: 'INR',
        order_id: session.razorpayOrderId,
        name: 'Garments One',
        description: `Order ${session.orderNumber}`,
        prefill: {
          name: contact.name,
          email: contact.email,
          contact: contact.phone,
        },
        theme: { color: '#171717' },
        modal: {
          ondismiss: () => {
            setSubmitting(false);
            showToast('Payment was cancelled. Your bag is saved.');
          },
        },
        handler: async (response: {
          razorpay_order_id?: string;
          razorpay_payment_id?: string;
          razorpay_signature?: string;
        }) => {
          setVerifying(true);
          try {
            if (
              response.razorpay_order_id &&
              response.razorpay_payment_id &&
              response.razorpay_signature
            ) {
              await verifyRazorpayPayment({
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
                orderNumber: session.orderNumber,
              });
            }
            if (!session.persistedInSupabase) {
              savePreviewOrder({
                user,
                contact,
                items,
                shippingAddress: chosenAddress,
                orderNumber: session.orderNumber,
                paymentMethod: 'Razorpay',
                paymentId: response.razorpay_payment_id ?? undefined,
              });
            }
            clearBag();
            router.push(`/checkout/success?order=${encodeURIComponent(session.orderNumber)}`);
          } catch (verifyErr) {
            setVerifying(false);
            showToast(
              verifyErr instanceof Error
                ? verifyErr.message
                : 'Payment received, verifying order status.'
            );
          }
        },
      });

      rzp.on('payment.failed', (res: unknown) => {
        setSubmitting(false);
        setVerifying(false);
        const desc =
          (res as { error?: { description?: string } })?.error?.description ??
          'Payment failed. Please try again.';
        showToast(desc);
      });

      rzp.open();
      setSubmitting(false);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Could not complete checkout. Try again.'
      );
      setSubmitting(false);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
      <div className="space-y-6 lg:col-span-7">
        {/* Contact details */}
        <section className="rounded-[6px] border border-line bg-white p-6">
          <h2 className="text-[18px] font-extrabold text-ink">Contact details</h2>
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="Full name"
              error={contactForm.formState.errors.name?.message}
              {...contactForm.register('name')}
            />
            <Input
              label="Phone / WhatsApp"
              error={contactForm.formState.errors.phone?.message}
              {...contactForm.register('phone')}
            />
            <div className="sm:col-span-2">
              <Input
                label="Email address"
                type="email"
                error={contactForm.formState.errors.email?.message}
                {...contactForm.register('email')}
              />
            </div>
          </div>
        </section>

        {/* Delivery address only when bag has physical or print items */}
        {hasPhysicalItems && (
          <section className="rounded-[6px] border border-line bg-white p-6">
            <h2 className="text-[18px] font-extrabold text-ink">Delivery address</h2>

            {loadingAddresses ? (
              <div className="mt-4 space-y-3">
                <Skeleton className="h-20 w-full" />
                <Skeleton className="h-20 w-full" />
              </div>
            ) : (
              <div className="mt-4 space-y-4">
                {addresses.length > 0 && (
                  <div className="space-y-2.5">
                    {addresses.map((addr) => (
                      <label
                        key={addr.id}
                        className={cn(
                          'flex cursor-pointer items-start gap-3 rounded-[4px] border p-4 transition-colors duration-150',
                          selectedAddressId === addr.id
                            ? 'border-ink bg-cream'
                            : 'border-line bg-white hover:border-ink'
                        )}
                      >
                        <input
                          type="radio"
                          name="delivery-address"
                          checked={selectedAddressId === addr.id}
                          onChange={() => setSelectedAddressId(addr.id)}
                          className="mt-1 h-4 w-4 accent-ink"
                        />
                        <div className="text-[14px]">
                          <p className="font-semibold text-ink tabular-nums">
                            {addr.fullName}, {addr.phone}
                          </p>
                          <p className="mt-0.5 text-muted">
                            {addr.line1}
                            {addr.line2 ? `, ${addr.line2}` : ''}, {addr.city}, {addr.state} — {addr.pinCode}
                          </p>
                        </div>
                      </label>
                    ))}

                    <label
                      className={cn(
                        'flex cursor-pointer items-center gap-3 rounded-[4px] border p-4 text-[14px] font-bold transition-colors duration-150',
                        selectedAddressId === 'new'
                          ? 'border-ink bg-cream'
                          : 'border-line bg-white hover:border-ink'
                      )}
                    >
                      <input
                        type="radio"
                        name="delivery-address"
                        checked={selectedAddressId === 'new'}
                        onChange={() => setSelectedAddressId('new')}
                        className="h-4 w-4 accent-ink"
                      />
                      <span>Use a new delivery address</span>
                    </label>
                  </div>
                )}

                {selectedAddressId === 'new' && (
                  <div className="grid grid-cols-1 gap-4 pt-2 sm:grid-cols-2">
                    <Input
                      label="Recipient name"
                      error={addressForm.formState.errors.fullName?.message}
                      {...addressForm.register('fullName')}
                    />
                    <Input
                      label="Recipient phone"
                      error={addressForm.formState.errors.phone?.message}
                      {...addressForm.register('phone')}
                    />
                    <div className="sm:col-span-2">
                      <Input
                        label="Address line 1"
                        placeholder="Unit / street / building"
                        error={addressForm.formState.errors.line1?.message}
                        {...addressForm.register('line1')}
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <Input
                        label="Address line 2 (optional)"
                        placeholder="Landmark / area"
                        {...addressForm.register('line2')}
                      />
                    </div>
                    <Input
                      label="City"
                      error={addressForm.formState.errors.city?.message}
                      {...addressForm.register('city')}
                    />
                    <Input
                      label="State"
                      error={addressForm.formState.errors.state?.message}
                      {...addressForm.register('state')}
                    />
                    <Input
                      label="PIN code"
                      maxLength={6}
                      inputMode="numeric"
                      placeholder="6-digit PIN"
                      error={addressForm.formState.errors.pinCode?.message}
                      {...addressForm.register('pinCode')}
                    />
                    <label className="sm:col-span-2 flex cursor-pointer items-center gap-2.5 pt-1 text-[13px] font-medium text-ink">
                      <input
                        type="checkbox"
                        checked={saveNewAddress}
                        onChange={(e) => setSaveNewAddress(e.target.checked)}
                        className="h-4 w-4 accent-ink"
                      />
                      <span>Save this address to my account for future orders</span>
                    </label>
                  </div>
                )}
              </div>
            )}
          </section>
        )}
      </div>

      {/* Summary + Razorpay stub */}
      <aside className="lg:col-span-5">
        <div className="rounded-[6px] border border-line bg-white p-6">
          <h2 className="text-[18px] font-extrabold text-ink">Order summary</h2>

          <ul className="mt-4 divide-y divide-line border-b border-line pb-3">
            {items.map((item) => (
              <li key={item.id} className="flex items-start justify-between gap-4 py-3 text-[14px]">
                <div>
                  <p className="font-bold text-ink">
                    {item.title}
                    {item.quantity > 1 ? ` × ${item.quantity}` : ''}
                  </p>
                  {item.variantLabel && (
                    <p className="text-[12px] text-muted">{item.variantLabel}</p>
                  )}
                </div>
                <span className="shrink-0 font-bold text-ink">
                  {formatINR(item.price * item.quantity)}
                </span>
              </li>
            ))}
          </ul>

          <dl className="mt-4 space-y-2.5 border-b border-line pb-4 text-[14px]">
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
            <span className="text-[15px] font-bold text-ink">Total payable</span>
            <span className="text-[22px] font-black text-ink">{formatINR(total)}</span>
          </div>

          <Notice className="mt-4">
            Razorpay test checkout is enabled. Payments are created and verified server-side without live card charges.
          </Notice>

          <div className="mt-5">
            <Button
              variant="primary"
              className="w-full"
              disabled={submitting || verifying}
              onClick={handlePayWithRazorpay}
            >
              {verifying
                ? 'Verifying payment...'
                : submitting
                  ? 'Opening Razorpay...'
                  : 'Pay with Razorpay'}
            </Button>
          </div>
        </div>
      </aside>
    </div>
  );
}

export default function CheckoutClient() {
  return (
    <AuthGate
      title="Sign in to check out"
      description="An account is needed so digital downloads and shipment tracking are saved to your profile."
    >
      <CheckoutContent />
    </AuthGate>
  );
}
