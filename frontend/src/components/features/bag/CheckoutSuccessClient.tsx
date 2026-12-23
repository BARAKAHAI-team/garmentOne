'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { Button, buttonClasses } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import { ErrorState } from '@/components/ui/StateViews';
import { useToast } from '@/context/ToastProvider';
import { getMyOrder } from '@/lib/data';
import { formatDate, formatINR } from '@/lib/format';
import type { Order } from '@/types';

export function CheckoutSuccessClient() {
  const searchParams = useSearchParams();
  const orderNumber = searchParams.get('order') ?? '';
  const { showToast } = useToast();

  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      if (!orderNumber) {
        setLoading(false);
        return;
      }
      setLoading(true);
      setError(null);
      try {
        const found = await getMyOrder(orderNumber);
        if (!cancelled) setOrder(found);
      } catch {
        if (!cancelled) setError('Could not load order details.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [orderNumber]);

  const handleDigitalDownload = async (item: Order['items'][number]) => {
    try {
      const res = await fetch(
        `/api/orders/download-print?orderNumber=${encodeURIComponent(order?.orderNumber ?? orderNumber)}&slug=${encodeURIComponent(item.slug)}`
      );
      const data = (await res.json().catch(() => null)) as
        | { downloadUrl?: string; fileName?: string; error?: string }
        | null;
      if (res.ok && data?.downloadUrl) {
        const a = document.createElement('a');
        a.href = data.downloadUrl;
        a.download = data.fileName || `${item.slug}-print`;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        showToast(`Downloading ${data.fileName || item.title}.`);
        return;
      }
      showToast(data?.error ?? `Download saved to Account > Downloads for ${item.title}.`);
    } catch {
      showToast(`Could not download ${item.title}. Try from Account > Downloads.`);
    }
  };

  if (loading) {
    return <Skeleton className="h-64 w-full" />;
  }

  if (error) {
    return <ErrorState message={error} />;
  }

  if (!order) {
    return (
      <div className="rounded-[6px] border border-line bg-white px-6 py-12 text-center">
        <h1 className="text-[28px] font-black text-ink">Order confirmed</h1>
        <p className="mt-2 text-[14px] text-muted">
          View your recent orders and downloads in your account area.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <Link href="/account/orders" className={buttonClasses({ variant: 'primary' })}>
            My orders
          </Link>
          <Link href="/" className={buttonClasses({ variant: 'secondary' })}>
            Back home
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl rounded-[6px] border border-line bg-white p-6 md:p-8">
      <p className="text-[13px] font-bold text-muted">Order placed on {formatDate(order.createdAt)}</p>
      <h1 className="mt-2 text-[32px] font-black leading-[1.1] tracking-[-0.03em] text-ink">
        Order {order.orderNumber} confirmed
      </h1>
      <p className="mt-2 text-[15px] text-muted">
        Total paid: <strong className="text-ink">{formatINR(order.total)}</strong> via {order.paymentMethod}.
      </p>

      <div className="mt-6 divide-y divide-line border-y border-line">
        {order.items.map((item) => (
          <div key={item.id} className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-[15px] font-bold text-ink">
                {item.title}
                {item.quantity > 1 ? ` × ${item.quantity}` : ''}
              </p>
              {item.variantLabel && (
                <p className="text-[13px] text-muted">{item.variantLabel}</p>
              )}
              {item.formats && (
                <p className="text-[13px] text-muted">Formats: {item.formats.join(', ')}</p>
              )}
            </div>

            {item.type === 'digital' ? (
              <Button
                variant="primary"
                size="sm"
                onClick={() => handleDigitalDownload(item)}
              >
                <Download className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                Download
              </Button>
            ) : (
              <span className="text-[13px] font-bold text-ink">Preparing for dispatch</span>
            )}
          </div>
        ))}
      </div>

      <div className="mt-6 flex flex-wrap gap-3">
        <Link
          href={`/account/orders/${order.id}`}
          className={buttonClasses({ variant: 'secondary' })}
        >
          View order details
        </Link>
        <Link href="/patterns" className={buttonClasses({ variant: 'ghost' })}>
          Browse more patterns
        </Link>
      </div>
    </div>
  );
}
