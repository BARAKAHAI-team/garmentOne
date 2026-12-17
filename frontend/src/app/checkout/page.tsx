'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { FormEvent, useEffect, useState } from 'react';
import { useBag } from '@/context/BagContext';
import { createCheckout, CheckoutPayload, formatINR, loadRazorpay, verifyPayment } from '@/lib/shop';
import { supabase } from '@/lib/supabase'; // ⚠ Check path

const field = 'w-full rounded-lg border border-stone-300 bg-white px-4 py-3 text-sm text-stone-900 outline-none transition focus:border-stone-900 focus:ring-2 focus:ring-stone-900/10';

export default function CheckoutPage() {
  const router = useRouter();
  const { bag, loading, refresh } = useBag();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState({ name: '', email: '', phone: '', line1: '', line2: '', city: '', state: '', pincode: '' });

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      if (data.user?.email) setForm((f) => ({ ...f, email: f.email || data.user!.email! }));
    });
  }, []);

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setError(''); setBusy(true);
    try {
      if (!(await loadRazorpay()) || !window.Razorpay) throw new Error('Could not load the payment window. Check your connection.');

      const payload: CheckoutPayload = {
        customer: { name: form.name, email: form.email, phone: form.phone },
        address: { line1: form.line1, line2: form.line2, city: form.city, state: form.state, pincode: form.pincode },
      };
      const order = await createCheckout(payload); // server recalculates everything

      const rzp = new window.Razorpay({
        key: order.keyId,
        amount: order.amountPaise,
        currency: 'INR',
        order_id: order.razorpayOrderId,
        name: 'Garments One',
        description: `Order ${order.orderNo}`,
        prefill: { name: form.name, email: form.email, contact: form.phone },
        theme: { color: '#1c1917' },
        modal: { ondismiss: () => { setBusy(false); setError('Payment was cancelled. Your bag is saved.'); } },
        handler: async (r: any) => {
          try {
            await verifyPayment(r);
          } catch {
            // Even if verify fails, the webhook may still confirm; success page will poll.
          }
          await refresh();
          router.push(`/checkout/success?order=${order.orderNo}`);
        },
      });
      rzp.on('payment.failed', (r: any) => {
        setBusy(false);
        setError(r?.error?.description ?? 'Payment failed. Please try again.');
      });
      rzp.open();
    } catch (err: any) {
      setBusy(false);
      if (err?.message === 'LOGIN_REQUIRED') return router.push('/login');
      setError(err?.message ?? 'Something went wrong.');
      refresh();
    }
  }

  if (loading) return <main className="mx-auto max-w-5xl px-4 py-16 text-stone-500">Loading…</main>;
  if (!bag || !bag.lines.length)
    return (
      <main className="mx-auto max-w-xl px-4 py-24 text-center">
        <p className="text-stone-600">Your bag is empty.</p>
        <Link href="/" className="mt-6 inline-block rounded-full bg-stone-900 px-6 py-3 text-sm font-semibold text-white">Continue shopping</Link>
      </main>
    );

  return (
    <main className="mx-auto max-w-5xl px-4 py-10">
      <Link href="/bag" className="text-sm text-stone-500 hover:text-stone-900">← Back to bag</Link>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight text-stone-900">Checkout</h1>
      <p className="mt-1 text-sm text-stone-500">Step 2 of 2 · Delivery details and payment</p>

      <form onSubmit={onSubmit} className="mt-8 grid gap-10 lg:grid-cols-[1fr_360px]">
        <div className="space-y-10">
          <section>
            <h2 className="text-lg font-semibold text-stone-900">Contact</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <input required placeholder="Full name" autoComplete="name" className={field + ' sm:col-span-2'} value={form.name} onChange={set('name')} />
              <input required type="email" placeholder="Email" autoComplete="email" className={field} value={form.email} onChange={set('email')} />
              <input required inputMode="numeric" maxLength={10} placeholder="Mobile (10 digits)" autoComplete="tel-national" className={field} value={form.phone} onChange={set('phone')} />
            </div>
          </section>
          <section>
            <h2 className="text-lg font-semibold text-stone-900">Shipping address</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <input required placeholder="Address line 1" autoComplete="address-line1" className={field + ' sm:col-span-2'} value={form.line1} onChange={set('line1')} />
              <input placeholder="Apartment, landmark (optional)" autoComplete="address-line2" className={field + ' sm:col-span-2'} value={form.line2} onChange={set('line2')} />
              <input required placeholder="City" autoComplete="address-level2" className={field} value={form.city} onChange={set('city')} />
              <input required placeholder="State" autoComplete="address-level1" className={field} value={form.state} onChange={set('state')} />
              <input required inputMode="numeric" maxLength={6} placeholder="Pincode" autoComplete="postal-code" className={field} value={form.pincode} onChange={set('pincode')} />
            </div>
          </section>
          <section>
            <h2 className="text-lg font-semibold text-stone-900">Payment</h2>
            <p className="mt-2 rounded-lg border border-stone-200 bg-stone-50 p-4 text-sm text-stone-600">
              You'll pay securely through Razorpay: UPI, cards, netbanking and wallets. We never see or store your card details.
            </p>
          </section>
        </div>

        <aside className="h-fit rounded-2xl border border-stone-200 bg-stone-50 p-6 lg:sticky lg:top-24">
          <h2 className="text-lg font-semibold text-stone-900">Order summary</h2>
          <ul className="mt-4 space-y-3 text-sm">
            {bag.lines.map((l) => (
              <li key={l.variantId} className="flex justify-between gap-3">
                <span className="text-stone-600">{l.title} <span className="text-stone-400">× {l.quantity}</span>
                  <span className="block text-xs text-stone-400">{[l.label, l.size, l.color].filter(Boolean).join(' · ')}</span></span>
                <span className="text-stone-900">{formatINR(l.lineTotalPaise)}</span>
              </li>
            ))}
          </ul>
          <dl className="mt-4 space-y-2 border-t border-stone-200 pt-4 text-sm text-stone-600">
            <div className="flex justify-between"><dt>Subtotal</dt><dd>{formatINR(bag.subtotalPaise)}</dd></div>
            {bag.discountPaise > 0 && <div className="flex justify-between"><dt>Discount</dt><dd>− {formatINR(bag.discountPaise)}</dd></div>}
            {bag.taxPaise > 0 && <div className="flex justify-between"><dt>Tax</dt><dd>{formatINR(bag.taxPaise)}</dd></div>}
            <div className="flex justify-between"><dt>Shipping</dt><dd>{bag.shippingPaise ? formatINR(bag.shippingPaise) : 'Free'}</dd></div>
          </dl>
          <div className="mt-4 flex justify-between border-t border-stone-200 pt-4 text-base font-semibold text-stone-900">
            <span>Total</span><span>{formatINR(bag.totalPaise)}</span>
          </div>
          {error && <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
          <button type="submit" disabled={busy || !bag.valid}
            className="mt-6 w-full rounded-full bg-stone-900 py-3.5 text-sm font-semibold text-white transition hover:bg-stone-700 disabled:cursor-not-allowed disabled:bg-stone-300">
            {busy ? 'Opening secure payment…' : `Pay ${formatINR(bag.totalPaise)}`}
          </button>
          <p className="mt-3 text-center text-xs text-stone-400">🔒 Secured by Razorpay · Test mode</p>
        </aside>
      </form>
    </main>
  );
}