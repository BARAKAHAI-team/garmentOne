'use client';
// @refresh reset

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { PincodeHint } from './PincodeHint';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { CheckCircle2, ShieldCheck, Trash2 } from 'lucide-react';
import { AuthGate } from '@/components/features/auth/AuthGate';
import { Button, buttonClasses } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Notice } from '@/components/ui/Price';
import { QuantityStepper } from '@/components/ui/QuantityStepper';
import { Skeleton } from '@/components/ui/Skeleton';
import { useAuth } from '@/context/AuthProvider';
import { useBag } from '@/context/BagProvider';
import { useToast } from '@/context/ToastProvider';
import { publicEnv } from '@/lib/env';
import { sendPhoneOtp, verifyPhoneOtp } from '@/lib/auth/phone';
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

function normalizePhoneDigits(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  return digits.length >= 10 ? digits.slice(-10) : digits;
}

function CheckoutContent() {
  const router = useRouter();
  const { user, updateProfile } = useAuth();
  const {
    items,
    hydrated,
    subtotal,
    shipping,
    total,
    hasPhysicalItems,
    clearBag,
    ensureSynced,
    removeItem,
    updateQuantity,
  } = useBag();
  const { showToast } = useToast();

  const [addresses, setAddresses] = useState<Address[]>([]);
  const [addressesLoaded, setAddressesLoaded] = useState(false);
  const [selectedAddressId, setSelectedAddressId] = useState<string>('new');
  const [sameRecipientAsContact, setSameRecipientAsContact] = useState(true);
  const [saveNewAddress, setSaveNewAddress] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [verifying, setVerifying] = useState(false);

  // Inline mobile OTP verification for users without a verified phone (e.g. Google sign-in)
  const [verifiedPhoneDigits, setVerifiedPhoneDigits] = useState<string>('');
  const [otpChallengeToken, setOtpChallengeToken] = useState<string>('');
  const [otpPanelOpen, setOtpPanelOpen] = useState(false);
  const [otpCodeInput, setOtpCodeInput] = useState('');
  const [devOtpCode, setDevOtpCode] = useState('');
  const [otpError, setOtpError] = useState<string | null>(null);
  const [sendingOtp, setSendingOtp] = useState(false);
  const [verifyingOtp, setVerifyingOtp] = useState(false);

  const loadingAddresses = hasPhysicalItems && !addressesLoaded;

  const contactForm = useForm<z.infer<typeof contactSchema>>({
    resolver: zodResolver(contactSchema),
    defaultValues: {
      name: user?.name && user.name !== 'Member' ? user.name : '',
      phone: user?.phone ?? '',
      email: user?.email ?? '',
    },
  });

  const watchedPhone =
    useWatch({ control: contactForm.control, name: 'phone' }) ?? '';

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
      name: user.name && user.name !== 'Member' ? user.name : '',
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

  const currentPhoneDigits = normalizePhoneDigits(watchedPhone);
  const effectiveVerifiedDigits =
    verifiedPhoneDigits || normalizePhoneDigits(user?.phone ?? '');
  const isPhoneVerified =
    currentPhoneDigits.length === 10 && currentPhoneDigits === effectiveVerifiedDigits;

  const handleSendCheckoutOtp = async () => {
    if (currentPhoneDigits.length !== 10) {
      contactForm.setError('phone', { message: 'Enter a valid 10-digit mobile number.' });
      return;
    }
    contactForm.clearErrors('phone');
    setSendingOtp(true);
    setOtpError(null);
    try {
      const res = await sendPhoneOtp(currentPhoneDigits);
      setOtpChallengeToken(res.challengeToken);
      setDevOtpCode(res.devOtp ?? '');
      setOtpCodeInput('');
      setOtpPanelOpen(true);
      showToast(`OTP sent to +91 ${currentPhoneDigits}.`);
    } catch (err) {
      setOtpError(err instanceof Error ? err.message : 'Could not send OTP.');
      showToast(err instanceof Error ? err.message : 'Could not send OTP.');
    } finally {
      setSendingOtp(false);
    }
  };

  const handleVerifyCheckoutOtp = async () => {
    const clean = otpCodeInput.trim();
    if (!/^\d{6}$/.test(clean)) {
      setOtpError('Enter the 6-digit OTP code.');
      return;
    }
    setVerifyingOtp(true);
    setOtpError(null);
    try {
      const res = await verifyPhoneOtp({
        phone: currentPhoneDigits,
        otp: clean,
        challengeToken: otpChallengeToken,
        linkOnly: true,
      });
      const formatted = res.mode === 'linked' ? res.phone : `+91 ${currentPhoneDigits}`;
      await updateProfile({ phone: formatted });
      setVerifiedPhoneDigits(currentPhoneDigits);
      contactForm.setValue('phone', formatted, { shouldValidate: true });
      if (!addressForm.getValues('phone')) {
        addressForm.setValue('phone', formatted);
      }
      setOtpPanelOpen(false);
      setOtpChallengeToken('');
      setDevOtpCode('');
      setOtpError(null);
      showToast('Mobile number verified.');
    } catch (err) {
      setOtpError(err instanceof Error ? err.message : 'Incorrect OTP. Please try again.');
    } finally {
      setVerifyingOtp(false);
    }
  };

  const handlePayWithRazorpay = async () => {
    const contactValid = await contactForm.trigger();
    if (!contactValid) return;

    if (!isPhoneVerified) {
      setOtpError('Verify your mobile number via OTP to continue.');
      if (!otpPanelOpen && currentPhoneDigits.length === 10) {
        void handleSendCheckoutOtp();
      }
      showToast('Please verify your mobile number via OTP before payment.');
      return;
    }

    let chosenAddress: Address | undefined;
    if (hasPhysicalItems) {
      if (selectedAddressId === 'new') {
        if (sameRecipientAsContact) {
          const contactVals = contactForm.getValues();
          addressForm.setValue('fullName', contactVals.name);
          addressForm.setValue('phone', contactVals.phone);
        }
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
        await ensureSynced();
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
        name: 'Garment One Private Limited – R&D',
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
            await ensureSynced();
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
            <div>
              <div className="flex items-end gap-2">
                <div className="flex-1">
                  <Input
                    label="Phone / WhatsApp"
                    placeholder="10-digit mobile number"
                    error={contactForm.formState.errors.phone?.message}
                    {...contactForm.register('phone')}
                  />
                </div>
                {isPhoneVerified ? (
                  <span className="mb-0.5 inline-flex h-11 shrink-0 items-center gap-1.5 rounded-[6px] border border-line bg-cream px-3 text-[13px] font-semibold text-ink">
                    <CheckCircle2 className="h-4 w-4 text-gold-text" strokeWidth={2} />
                    Verified
                  </span>
                ) : (
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled={sendingOtp}
                    onClick={() => void handleSendCheckoutOtp()}
                    className="mb-0.5 h-11 shrink-0"
                  >
                    {sendingOtp ? 'Sending...' : otpPanelOpen ? 'Resend OTP' : 'Verify'}
                  </Button>
                )}
              </div>
            </div>

            {!isPhoneVerified && otpPanelOpen && (
              <div className="space-y-3 rounded-[8px] border border-line bg-cream p-4 sm:col-span-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[13px] font-bold text-ink">
                    Verify +91 {currentPhoneDigits} with OTP
                  </p>
                  {devOtpCode && (
                    <div className="flex items-center gap-2 rounded-[4px] border border-notice-border bg-notice-bg px-2.5 py-1 text-[12px] text-notice-text">
                      <span>
                        Testing OTP: <strong className="tracking-wider text-ink">{devOtpCode}</strong>
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setOtpCodeInput(devOtpCode);
                          setOtpError(null);
                        }}
                        className="rounded border border-ink/30 bg-paper px-2 py-0.5 text-[11px] font-semibold text-ink cursor-pointer"
                      >
                        Fill
                      </button>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    placeholder="Enter 6-digit OTP"
                    value={otpCodeInput}
                    onChange={(e) => {
                      setOtpCodeInput(e.target.value.replace(/\D/g, '').slice(0, 6));
                      setOtpError(null);
                    }}
                    className="h-10 w-44 rounded-[6px] border border-input-border bg-paper px-3 text-[15px] font-semibold tracking-[0.15em] text-ink tabular-nums focus:border-ink focus:outline-none"
                  />
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    disabled={verifyingOtp}
                    onClick={handleVerifyCheckoutOtp}
                    className="h-10"
                  >
                    {verifyingOtp ? 'Verifying...' : 'Confirm OTP'}
                  </Button>
                </div>

                {otpError && (
                  <p role="alert" className="text-[12px] font-medium text-error">
                    {otpError}
                  </p>
                )}

                <div className="flex items-start gap-2 text-[12px] leading-[1.5] text-muted">
                  <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-gold-text" />
                  <p>
                    Your mobile number is collected only for account verification and order-related communication. We never make unsolicited calls or send spam.{' '}
                    <Link href="/privacy" className="font-semibold text-gold-text underline underline-offset-2">
                      Privacy Policy
                    </Link>
                  </p>
                </div>
              </div>
            )}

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
                    <label className="flex cursor-pointer items-center gap-2 text-[13px] font-medium text-ink sm:col-span-2">
                      <input
                        type="checkbox"
                        checked={sameRecipientAsContact}
                        onChange={(e) => setSameRecipientAsContact(e.target.checked)}
                        className="h-4 w-4 accent-ink"
                      />
                      <span>Use same name and phone as contact details above</span>
                    </label>
                    {!sameRecipientAsContact && (
                      <>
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
                      </>
                    )}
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
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[18px] font-extrabold text-ink">Order summary</h2>
            <Link
              href="/bag"
              className="text-[13px] font-medium text-gold-text underline underline-offset-4 hover:text-ink"
            >
              Edit bag
            </Link>
          </div>

          <ul className="mt-4 divide-y divide-line border-b border-line pb-3">
            {items.map((item) => (
              <li key={item.id} className="flex items-start justify-between gap-4 py-3 text-[14px]">
                <div className="min-w-0 flex-1">
                  <p className="font-bold text-ink">
                    {item.title}
                    {item.quantity > 1 ? ` × ${item.quantity}` : ''}
                  </p>
                  {item.variantLabel && (
                    <p className="text-[12px] text-muted">{item.variantLabel}</p>
                  )}
                  <div className="mt-2 flex flex-wrap items-center gap-3">
                    {item.type !== 'digital' && (
                      <QuantityStepper
                        value={item.quantity}
                        min={1}
                        max={20}
                        onChange={(qty) => updateQuantity(item.id, qty)}
                        label={item.title}
                      />
                    )}
                    <button
                      type="button"
                      onClick={() => removeItem(item.id)}
                      className="inline-flex items-center gap-1 text-[12px] font-medium text-error hover:underline underline-offset-2 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Remove
                    </button>
                  </div>
                </div>
                <span className="shrink-0 font-bold text-ink">
                  {formatINR(item.price * item.quantity)}
                </span>
              </li>
            ))}
          </ul>

          <div className="mt-3 flex flex-wrap items-center gap-4 border-b border-line pb-3 text-[13px]">
            <Link
              href="/shop"
              className="font-semibold text-gold-text underline underline-offset-4 hover:text-ink"
            >
              + Add products
            </Link>
            <Link
              href="/patterns"
              className="font-semibold text-gold-text underline underline-offset-4 hover:text-ink"
            >
              + Add patterns
            </Link>
          </div>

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
