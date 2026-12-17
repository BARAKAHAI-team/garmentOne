'use client';
import Link from 'next/link';
import { useState } from 'react';
import { useBag } from '@/context/BagContext';
import { formatINR } from '@/lib/shop';

export default function BagPage() {
  const { bag, loading, setQty, remove } = useBag();
  const [error, setError] = useState('');

  async function run(fn: () => Promise<void>) {
    setError('');
    try { await fn(); } catch (e: any) { setError(e?.message ?? 'Something went wrong.'); }
  }

  if (loading) return <main className="mx-auto max-w-5xl px-4 py-16 text-stone-500">Loading your bag…</main>;

  if (!bag || bag.lines.length === 0)
    return (
      <main className="mx-auto max-w-xl px-4 py-24 text-center">
        <h1 className="text-2xl font-semibold text-stone-900">Your bag is empty</h1>
        <p className="mt-2 text-stone-500">Sign in and add something you love.</p>
        <Link href="/" className="mt-8 inline-block rounded-full bg-stone-900 px-6 py-3 text-sm font-semibold text-white">Continue shopping</Link>
      </main>
    );

  return (
    <main className="mx-auto max-w-5xl px-4 py-10">
      <h1 className="text-3xl font-semibold tracking-tight text-stone-900">Shopping bag</h1>
      <p className="mt-1 text-sm text-stone-500">Step 1 of 2 · Review your items</p>
      {error && <p role="alert" className="mt-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}

      <div className="mt-8 grid gap-10 lg:grid-cols-[1fr_340px]">
        <ul className="divide-y divide-stone-200 border-y border-stone-200">
          {bag.lines.map((l) => (
            <li key={l.variantId} className="flex gap-4 py-6">
              <div className="grid h-28 w-24 shrink-0 place-items-center rounded-lg bg-stone-100 text-xs text-stone-400">
                {l.title.slice(0, 2).toUpperCase()}
              </div>
              <div className="flex flex-1 flex-col justify-between">
                <div className="flex justify-between gap-4">
                  <div>
                    <Link href={l.slug ? `/products/${l.slug}` : '#'} className="font-medium text-stone-900 hover:underline">{l.title}</Link>
                    <p className="mt-1 text-sm text-stone-500">{[l.label, l.size && `Size ${l.size}`, l.color].filter(Boolean).join(' · ')}</p>
                    {l.issue && <p className="mt-1 text-sm font-medium text-red-600">{l.issue}</p>}
                  </div>
                  <p className="font-medium text-stone-900">{formatINR(l.lineTotalPaise)}</p>
                </div>
                <div className="flex items-center justify-between">
                  <div className="inline-flex items-center rounded-full border border-stone-300">
                    <button aria-label="Decrease" disabled={l.quantity <= 1}
                      onClick={() => run(() => setQty(l.variantId, l.quantity - 1))}
                      className="h-9 w-9 text-lg text-stone-700 disabled:opacity-30">−</button>
                    <span className="w-8 text-center text-sm">{l.quantity}</span>
                    <button aria-label="Increase" disabled={l.quantity >= l.stock}
                      onClick={() => run(() => setQty(l.variantId, l.quantity + 1))}
                      className="h-9 w-9 text-lg text-stone-700 disabled:opacity-30">+</button>
                  </div>
                  <button onClick={() => run(() => remove(l.variantId))} className="text-sm text-stone-500 underline underline-offset-4 hover:text-red-600">Remove</button>
                </div>
              </div>
            </li>
          ))}
        </ul>

        <aside className="h-fit rounded-2xl border border-stone-200 bg-stone-50 p-6 lg:sticky lg:top-24">
          <h2 className="text-lg font-semibold text-stone-900">Order summary</h2>
          <dl className="mt-4 space-y-3 text-sm text-stone-600">
            <Row label="Subtotal" value={formatINR(bag.subtotalPaise)} />
            {bag.discountPaise > 0 && <Row label="Discount" value={'− ' + formatINR(bag.discountPaise)} />}
            {bag.taxPaise > 0 && <Row label="Tax" value={formatINR(bag.taxPaise)} />}
            <Row label="Shipping" value={bag.shippingPaise ? formatINR(bag.shippingPaise) : 'Free'} />
          </dl>
          <div className="mt-4 flex justify-between border-t border-stone-200 pt-4 text-base font-semibold text-stone-900">
            <span>Total</span><span>{formatINR(bag.totalPaise)}</span>
          </div>
          {bag.valid ? (
            <Link href="/checkout" className="mt-6 block rounded-full bg-stone-900 py-3.5 text-center text-sm font-semibold text-white transition hover:bg-stone-700">Proceed to checkout</Link>
          ) : (
            <p className="mt-6 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">Fix the highlighted items to continue.</p>
          )}
        </aside>
      </div>
    </main>
  );
}
function Row({ label, value }: { label: string; value: string }) {
  return <div className="flex justify-between"><dt>{label}</dt><dd className="text-stone-900">{value}</dd></div>;
}