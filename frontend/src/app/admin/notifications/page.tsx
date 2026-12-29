'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Bell, CheckCheck, ExternalLink } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button, buttonClasses } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import { EmptyState, ErrorState } from '@/components/ui/StateViews';
import { useToast } from '@/context/ToastProvider';
import {
  adminGetNotifications,
  adminMarkAllNotificationsRead,
  adminMarkNotificationRead,
  type AdminNotification,
} from '@/lib/supabase/adminData';
import { formatDate } from '@/lib/format';
import { cn } from '@/lib/cn';

export default function AdminNotificationsPage() {
  const router = useRouter();
  const { showToast } = useToast();

  const [notifications, setNotifications] = useState<AdminNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await adminGetNotifications();
        if (!cancelled) {
          setNotifications(res.notifications);
          setUnreadCount(res.unreadCount);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Could not load notifications.');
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

  const handleMarkRead = async (id: string) => {
    try {
      await adminMarkNotificationRead(id);
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, isRead: true } : n))
      );
      setUnreadCount((c) => Math.max(0, c - 1));
      window.dispatchEvent(new Event('g1-admin-notifications-updated'));
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not mark as read.');
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await adminMarkAllNotificationsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
      window.dispatchEvent(new Event('g1-admin-notifications-updated'));
      showToast('All notifications marked as read.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not update notifications.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-heading-section text-[28px] text-ink">Notifications</h1>
          <p className="mt-1 text-[14px] text-muted">
            Instant alerts when customers submit custom job forms and upload reference files.
          </p>
        </div>
        {unreadCount > 0 && (
          <Button variant="secondary" size="sm" onClick={handleMarkAllRead}>
            <CheckCheck className="h-4 w-4" aria-hidden="true" />
            Mark all read ({unreadCount})
          </Button>
        )}
      </div>

      {loading && (
        <div className="space-y-3">
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-28 w-full" />
        </div>
      )}

      {!loading && error && (
        <ErrorState
          message={error}
          onRetry={() => setReloadKey((k) => k + 1)}
        />
      )}

      {!loading && !error && notifications.length === 0 && (
        <EmptyState
          title="No notifications yet"
          description="When a customer submits a custom job form on /jobs/new, their details and Cloudinary file links will appear here."
          actionLabel="View job orders"
          onAction={() => router.push('/admin/jobs')}
        />
      )}

      {!loading && !error && notifications.length > 0 && (
        <div className="space-y-4">
          {notifications.map((n) => (
            <div
              key={n.id}
              className={cn(
                'rounded-[6px] border p-5 transition-colors',
                n.isRead ? 'border-line bg-white' : 'border-notice-border bg-gold-tint/35'
              )}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Bell className="h-4 w-4 text-gold-text" aria-hidden="true" />
                    <h2 className="text-[16px] font-bold text-ink">{n.title}</h2>
                    {!n.isRead && <Badge variant="gold">New</Badge>}
                  </div>
                  <p className="mt-1 text-[13px] text-muted">
                    {n.customerName ? `${n.customerName} · ` : ''}
                    {n.customerPhone ? `${n.customerPhone} · ` : ''}
                    {n.customerEmail ? `${n.customerEmail} · ` : ''}
                    {n.createdAt ? formatDate(n.createdAt.slice(0, 10)) : ''}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  {!n.isRead && (
                    <Button variant="secondary" size="sm" onClick={() => handleMarkRead(n.id)}>
                      Mark read
                    </Button>
                  )}
                  <Link
                    href={n.jobOrderId ? `/admin/jobs?job=${encodeURIComponent(n.jobOrderId)}` : '/admin/jobs'}
                    className={buttonClasses({ variant: 'primary', size: 'sm' })}
                  >
                    Manage job
                  </Link>
                </div>
              </div>

              <p className="mt-3 text-[14px] leading-relaxed text-ink">{n.message}</p>

              {n.attachments.length > 0 && (
                <div className="mt-4 border-t border-line pt-3">
                  <p className="text-[12px] font-bold uppercase tracking-wide text-muted">
                    Uploaded files ({n.attachments.length})
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {n.attachments.map((att, idx) => (
                      <a
                        key={`${att.fileName}-${idx}`}
                        href={att.url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-[4px] border border-line bg-paper px-3 py-1.5 text-[13px] font-medium text-ink transition-colors hover:border-ink"
                      >
                        <span>{att.fileName}</span>
                        <ExternalLink className="h-3.5 w-3.5 text-muted" aria-hidden="true" />
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
