'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Skeleton } from '@/components/ui/Skeleton';
import { EmptyState, ErrorState } from '@/components/ui/StateViews';
import { getMyOrders } from '@/lib/data';
import { formatDate, formatINR } from '@/lib/format';
import type { Order } from '@/types';

export default function AccountOrdersPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retryToken, setRetryToken] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const list = await getMyOrders();
        if (!cancelled) setOrders(list);
      } catch {
        if (!cancelled) setError('Could not load your orders.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [retryToken]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[28px] font-black tracking-[-0.02em] text-ink">Orders</h1>
        <p className="mt-1 text-[14px] text-muted">
          Track physical shipments and review past pattern and store orders.
        </p>
      </div>

      {error ? (
        <ErrorState message={error} onRetry={() => setRetryToken((t) => t + 1)} />
      ) : loading ? (
        <div className="space-y-3">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      ) : orders.length === 0 ? (
        <EmptyState
          title="No orders yet"
          description="Patterns and garments you purchase will appear here."
        />
      ) : (
        <div className="overflow-x-auto rounded-[10px] border border-line bg-paper">
          <table className="w-full min-w-[540px] border-collapse text-left text-[14px] tabular-nums">
            <thead>
              <tr className="border-b border-line bg-cream text-[13px] font-medium text-muted">
                <th className="px-4 py-3">Order</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Items</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Total</th>
                <th className="px-4 py-3 text-right">Details</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((order) => (
                <tr key={order.id} className="border-b border-line last:border-b-0">
                  <td className="px-4 py-3.5 font-bold text-ink">{order.orderNumber}</td>
                  <td className="px-4 py-3.5 text-muted">{formatDate(order.createdAt)}</td>
                  <td className="px-4 py-3.5 text-muted">
                    {order.items.length} {order.items.length === 1 ? 'item' : 'items'}
                  </td>
                  <td className="px-4 py-3.5 font-medium text-ink">{order.status}</td>
                  <td className="px-4 py-3.5 text-right font-extrabold text-ink">
                    {formatINR(order.total)}
                  </td>
                  <td className="px-4 py-3.5 text-right">
                    <Link
                      href={`/account/orders/${order.id}`}
                      className="font-bold text-gold-text hover:underline underline-offset-4"
                    >
                      View
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
