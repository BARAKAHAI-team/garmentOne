'use client';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { fetchOrderStatus, formatINR, OrderStatus } from '@/lib/shop';

function Inner() {
  const orderNo = useSearchParams().get('order') ?? '';
  const [order, setOrder] = useState<OrderStatus | null>(null);
  const [tries, setTries] = useState(0);

  useEffect(() => {
    if (!orderNo || order?.status === 'paid' || order?.status === 'failed' || tries > 10) return;
    const t = setTimeout(async () => {
      try { setOrder(await fetchOrderStatus(orderNo)); } catch { /* retry */ }
      setTries((n) => n + 1);
    }, tries === 0 ? 0 : 2000);
    return () => clearTimeout(t);
  }, [orderNo, order, tries]);

  const paid = order?.status === 'paid';
  const failed = order?.status === 'failed';

  return (
    <main className="mx-auto max-w-lg px-4 py-24 text-center">
      <div className={`mx-auto grid h-16 w-16 place-items-center rounded-full text-2xl ${paid ? 'bg-emerald-100 text-emerald-700' : failed ? 'bg-red-100 text-red-700' : 'bg-stone-100 text-stone-500'}`}>
        {paid ? '✓' : failed ? '!' : '…'}
      </div>
      <h1 className="mt-6 text-2xl font-semibold text-stone-900">
        {paid ? 'Thank you, your order is confirmed' : failed ? 'Payment failed' : 'Confirming your payment…'}
      </h1>
      <p className="mt-2 text-stone-500">
        {paid && order && `Order ${order.orderNo} · ${formatINR(order.totalPaise)}. A confirmation will be sent to ${order.customerEmail}.`}
        {failed && 'You have not been charged for this order. Please try again.'}
        {!paid && !failed && 'This usually takes a few seconds. Please do not close this page.'}
      </p>
      {!paid && !failed && tries > 10 && (
        <p className="mt-4 text-sm text-stone-500">Taking longer than usual. If you were charged, your order will be confirmed automatically shortly.</p>
      )}
      <Link href={failed ? '/checkout' : '/'} className="mt-8 inline-block rounded-full bg-stone-900 px-6 py-3 text-sm font-semibold text-white">
        {failed ? 'Try again' : 'Continue shopping'}
      </Link>
    </main>
  );
}
export default function SuccessPage() {
  return <Suspense fallback={null}><Inner /></Suspense>;
}