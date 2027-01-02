'use client';

import { useEffect, useState } from 'react';
import { ShadowfaxPanel } from '@/components/features/admin/ShadowfaxPanel';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Select } from '@/components/ui/Select';
import { Skeleton } from '@/components/ui/Skeleton';
import { EmptyState, ErrorState } from '@/components/ui/StateViews';
import { useToast } from '@/context/ToastProvider';
import { adminGetOrders, adminUpdateOrderStatus } from '@/lib/supabase/adminData';
import { formatDate, formatINR } from '@/lib/format';
import type { Order, OrderStatus } from '@/types';

const STATUS_OPTIONS: Array<{ value: OrderStatus; label: string }> = [
  { value: 'Placed', label: 'Placed' },
  { value: 'Packed', label: 'Packed' },
  { value: 'Shipped', label: 'Shipped' },
  { value: 'Delivered', label: 'Delivered' },
];

export default function AdminOrdersPage() {
  const { showToast } = useToast();

  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [editing, setEditing] = useState<Order | null>(null);
  const [status, setStatus] = useState<OrderStatus>('Placed');
  const [carrier, setCarrier] = useState('Shadowfax');
  const [trackingNumber, setTrackingNumber] = useState('');
  const [trackingUrl, setTrackingUrl] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const list = await adminGetOrders();
        if (!cancelled) setOrders(list);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Could not load orders.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  const openManage = (order: Order) => {
    setEditing(order);
    setStatus(order.status);
    setCarrier(order.shipment?.carrier ?? 'Shadowfax');
    setTrackingNumber(order.shipment?.trackingNumber ?? '');
    setTrackingUrl(order.shipment?.trackingUrl ?? '');
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    try {
      await adminUpdateOrderStatus(
        editing.id,
        status,
        trackingNumber.trim()
          ? { carrier, trackingNumber, trackingUrl }
          : undefined
      );
      showToast(`Order ${editing.orderNumber} updated.`);
      setEditing(null);
      setReloadKey((k) => k + 1);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Update failed.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[28px] font-black tracking-[-0.02em] text-ink">Orders</h1>
        <p className="mt-1 text-[14px] text-muted">
          Review customer orders and update dispatch / Shadowfax tracking status.
        </p>
      </div>

      {error ? (
        <ErrorState message={error} onRetry={() => setReloadKey((k) => k + 1)} />
      ) : loading ? (
        <div className="space-y-3">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      ) : orders.length === 0 ? (
        <EmptyState
          title="No orders in Supabase yet"
          description="Customer orders placed after checkout integration will appear here."
        />
      ) : (
        <div className="overflow-x-auto rounded-[10px] border border-line bg-paper">
          <table className="w-full min-w-[600px] border-collapse text-left text-[14px] tabular-nums">
            <thead>
              <tr className="border-b border-line bg-cream text-[13px] font-medium text-muted">
                <th className="px-4 py-3">Order</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Items</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Total</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((order) => (
                <tr key={order.id} className="border-b border-line last:border-b-0">
                  <td className="px-4 py-3.5 font-bold text-ink">{order.orderNumber}</td>
                  <td className="px-4 py-3.5 text-muted">{formatDate(order.createdAt)}</td>
                  <td className="px-4 py-3.5 text-muted">
                    {order.items.map((i) => i.title).join(', ')}
                  </td>
                  <td className="px-4 py-3.5">
                    <Badge variant={order.status === 'Delivered' ? 'success' : 'gold'}>
                      {order.status}
                    </Badge>
                  </td>
                  <td className="px-4 py-3.5 text-right font-extrabold text-ink">
                    {formatINR(order.total)}
                  </td>
                  <td className="px-4 py-3.5 text-right">
                    <Button variant="secondary" size="sm" onClick={() => openManage(order)}>
                      Manage
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal
        open={Boolean(editing)}
        onOpenChange={(open) => {
          if (!open) setEditing(null);
        }}
        title={editing ? `Order ${editing.orderNumber}` : 'Manage order'}
      >
        {editing && (
          <form onSubmit={handleSave} className="space-y-4">
            <Select
              label="Fulfillment status"
              value={status}
              onChange={(e) => setStatus(e.target.value as OrderStatus)}
              options={STATUS_OPTIONS}
            />
            <Input
              label="Courier carrier"
              value={carrier}
              onChange={(e) => setCarrier(e.target.value)}
            />
            <Input
              label="Tracking number"
              placeholder="e.g. SF7849201482IN"
              value={trackingNumber}
              onChange={(e) => setTrackingNumber(e.target.value)}
            />
            <Input
              label="Tracking URL (optional)"
              placeholder="https://tracker.shadowfax.in/..."
              value={trackingUrl}
              onChange={(e) => setTrackingUrl(e.target.value)}
            />
            <div className="flex justify-end gap-3 pt-2">
              <Button type="button" variant="secondary" onClick={() => setEditing(null)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" disabled={saving}>
                {saving ? 'Saving...' : 'Update order'}
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
