'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Copy, ExternalLink } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import { ErrorState } from '@/components/ui/StateViews';
import { useToast } from '@/context/ToastProvider';
import { getMyOrder } from '@/lib/data';
import { formatDate, formatINR } from '@/lib/format';
import { cn } from '@/lib/cn';
import type { Order, OrderStatus } from '@/types';

const STATUS_STEPS: OrderStatus[] = ['Placed', 'Packed', 'Shipped', 'Delivered'];

export default function AccountOrderDetailPage() {
  const params = useParams<{ id: string }>();
  const { showToast } = useToast();

  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const found = await getMyOrder(params.id);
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
  }, [params.id]);

  const copyTracking = async (num: string) => {
    try {
      await navigator.clipboard.writeText(num);
      showToast('Tracking number copied.');
    } catch {
      showToast('Copy failed.');
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-44 w-full" />
      </div>
    );
  }

  if (error) {
    return <ErrorState message={error} />;
  }

  if (!order) {
    return (
      <div className="rounded-[6px] border border-line bg-white p-8 text-center">
        <h1 className="text-[20px] font-extrabold text-ink">Order not found</h1>
        <Link
          href="/account/orders"
          className="mt-4 inline-block text-[14px] font-bold text-gold-text underline underline-offset-4"
        >
          Back to orders
        </Link>
      </div>
    );
  }

  const currentStepIdx = STATUS_STEPS.indexOf(order.status);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link
            href="/account/orders"
            className="text-[13px] font-bold text-muted hover:text-ink hover:underline underline-offset-4"
          >
            Back to orders
          </Link>
          <h1 className="mt-1 text-[28px] font-black tracking-[-0.02em] text-ink">
            Order {order.orderNumber}
          </h1>
          <p className="mt-1 text-[14px] text-muted">
            Placed on {formatDate(order.createdAt)} · Status: <strong className="text-ink">{order.status}</strong>
          </p>
        </div>
      </div>

      {/* 4-step flat horizontal status line */}
      <div className="rounded-[6px] border border-line bg-white p-6">
        <h2 className="text-[15px] font-extrabold text-ink">Order progress</h2>
        <div className="mt-5 grid grid-cols-4 gap-0">
          {STATUS_STEPS.map((step, idx) => {
            const completed = idx <= currentStepIdx;
            const prevCompleted = idx > 0 && idx <= currentStepIdx;
            const nextCompleted = idx < STATUS_STEPS.length - 1 && idx + 1 <= currentStepIdx;
            return (
              <div key={step} className="flex flex-col items-center text-center">
                <div className="flex w-full items-center">
                  <div
                    className={cn(
                      'h-[2px] flex-1',
                      idx === 0 ? 'bg-transparent' : prevCompleted ? 'bg-ink' : 'bg-line'
                    )}
                  />
                  <div
                    className={cn(
                      'h-3.5 w-3.5 shrink-0 border-2',
                      completed ? 'border-ink bg-ink' : 'border-line bg-line'
                    )}
                    style={{ borderRadius: '2px' }}
                    aria-hidden="true"
                  />
                  <div
                    className={cn(
                      'h-[2px] flex-1',
                      idx === STATUS_STEPS.length - 1
                        ? 'bg-transparent'
                        : nextCompleted
                          ? 'bg-ink'
                          : 'bg-line'
                    )}
                  />
                </div>
                <span
                  className={cn(
                    'mt-2 text-[12px] sm:text-[13px]',
                    completed ? 'font-bold text-ink' : 'font-medium text-muted'
                  )}
                >
                  {step}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Shipment tracking (when shipped) */}
      {order.shipment && (
        <div className="rounded-[6px] border border-line bg-cream p-5">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-[15px] font-extrabold text-ink">
                Shipment · {order.shipment.carrier}
              </h2>
              <p className="mt-1 text-[14px] text-muted">
                Tracking number:{' '}
                <strong className="font-mono text-ink">{order.shipment.trackingNumber}</strong>
              </p>
              {order.shipment.estimatedDelivery && (
                <p className="mt-0.5 text-[13px] text-muted">
                  Estimated delivery: {formatDate(order.shipment.estimatedDelivery)}
                </p>
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => copyTracking(order.shipment!.trackingNumber)}
              >
                <Copy className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                Copy number
              </Button>
              {order.shipment.trackingUrl && (
                <a
                  href={order.shipment.trackingUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex h-10 items-center gap-1.5 rounded-[4px] bg-gold px-4 text-[13px] font-bold text-ink transition-colors duration-150 hover:bg-gold-hover"
                >
                  Track shipment
                  <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                </a>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Items */}
      <div className="rounded-[6px] border border-line bg-white p-6">
        <h2 className="text-[16px] font-extrabold text-ink">Items</h2>
        <div className="mt-4 divide-y divide-line">
          {order.items.map((item) => (
            <div key={item.id} className="flex items-start justify-between gap-4 py-3 text-[14px]">
              <div>
                <p className="font-bold text-ink">
                  {item.title}
                  {item.quantity > 1 ? ` × ${item.quantity}` : ''}
                </p>
                {item.variantLabel && <p className="text-[13px] text-muted">{item.variantLabel}</p>}
                {item.formats && (
                  <p className="text-[13px] text-muted">
                    Digital formats: {item.formats.join(', ')}
                  </p>
                )}
              </div>
              <span className="font-bold text-ink">{formatINR(item.price * item.quantity)}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Address & Payment summary */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        {order.shippingAddress && (
          <div className="rounded-[6px] border border-line bg-white p-6">
            <h2 className="text-[16px] font-extrabold text-ink">Delivery address</h2>
            <p className="mt-3 text-[14px] font-bold text-ink">{order.shippingAddress.fullName}</p>
            <p className="mt-1 text-[14px] text-muted">
              {order.shippingAddress.line1}
              {order.shippingAddress.line2 ? `, ${order.shippingAddress.line2}` : ''}
              <br />
              {order.shippingAddress.city}, {order.shippingAddress.state} —{' '}
              {order.shippingAddress.pinCode}
              <br />
              {order.shippingAddress.phone}
            </p>
          </div>
        )}

        <div className="rounded-[6px] border border-line bg-white p-6">
          <h2 className="text-[16px] font-extrabold text-ink">Payment summary</h2>
          <dl className="mt-3 space-y-2 text-[14px]">
            <div className="flex justify-between">
              <dt className="text-muted">Method</dt>
              <dd className="font-medium text-ink">{order.paymentMethod}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted">Subtotal</dt>
              <dd className="font-medium text-ink">{formatINR(order.subtotal)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted">Shipping</dt>
              <dd className="font-medium text-ink">
                {order.shipping === 0 ? 'Free' : formatINR(order.shipping)}
              </dd>
            </div>
            <div className="flex justify-between border-t border-line pt-2 font-extrabold text-ink">
              <dt>Total paid</dt>
              <dd>{formatINR(order.total)}</dd>
            </div>
          </dl>
        </div>
      </div>
    </div>
  );
}
