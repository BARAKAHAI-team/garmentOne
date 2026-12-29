'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { Button, buttonClasses } from '@/components/ui/Button';
import { Notice } from '@/components/ui/Price';
import { Skeleton } from '@/components/ui/Skeleton';
import { ErrorState } from '@/components/ui/StateViews';
import { useAuth } from '@/context/AuthProvider';
import {
  getAdminDashboardStats,
  type AdminDashboardStats,
} from '@/lib/supabase/adminData';
import { formatDate, formatINR } from '@/lib/format';

export default function AdminDashboardPage() {
  const { user } = useAuth();

  const [stats, setStats] = useState<AdminDashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await getAdminDashboardStats();
        if (!cancelled) setStats(res);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Could not load dashboard metrics.');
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

  const isEmptyCatalog =
    stats &&
    stats.schemaReady &&
    stats.patternsCount === 0 &&
    stats.productsCount === 0 &&
    stats.postsCount === 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-black tracking-[-0.02em] text-ink">Admin dashboard</h1>
          <p className="mt-1 text-[14px] text-muted">
            Signed in as <strong className="text-ink">{user?.email || user?.phone}</strong>. Manage all storefront content and orders dynamically.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link href="/admin/patterns" className={buttonClasses({ variant: 'primary', size: 'sm' })}>
            <Plus className="h-4 w-4" strokeWidth={1.8} aria-hidden="true" />
            Add pattern
          </Link>
          <Link href="/admin/products" className={buttonClasses({ variant: 'secondary', size: 'sm' })}>
            <Plus className="h-4 w-4" strokeWidth={1.8} aria-hidden="true" />
            Add product
          </Link>
        </div>
      </div>

      {error ? (
        <ErrorState message={error} onRetry={() => setReloadKey((k) => k + 1)} />
      ) : loading || !stats ? (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-5">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-24 w-full" />
          ))}
        </div>
      ) : (
        <>
          {!stats.schemaReady && (
            <Notice>
              <strong>Database setup needed:</strong> Run <code>supabase/schema.sql</code> in your Supabase SQL Editor, then click check again.
              {stats.schemaError && (
                <p className="mt-1.5 font-mono text-[12px] text-notice-text">{stats.schemaError}</p>
              )}
              <div className="mt-3">
                <Button size="sm" variant="secondary" onClick={() => setReloadKey((k) => k + 1)}>
                  Check again
                </Button>
              </div>
            </Notice>
          )}

          {isEmptyCatalog && (
            <Notice>
              <strong>No catalog items yet:</strong> Add patterns, products and journal posts from the sidebar, or run <code>supabase/seed.sql</code> in Supabase SQL Editor.
            </Notice>
          )}

          {/* Metric cards */}
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
            {[
              { label: 'Patterns', count: stats.patternsCount, href: '/admin/patterns' },
              { label: 'Products', count: stats.productsCount, href: '/admin/products' },
              { label: 'News & Blogs', count: stats.postsCount, href: '/admin/journal' },
              { label: 'Orders', count: stats.ordersCount, href: '/admin/orders' },
              { label: 'Job Orders', count: stats.jobsCount, href: '/admin/jobs' },
            ].map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="rounded-[10px] border border-line bg-paper p-4 transition-colors duration-150 hover:border-ink"
              >
                <p className="text-[13px] font-medium text-muted">{item.label}</p>
                <p className="mt-1.5 text-[28px] font-semibold leading-none text-ink tabular-nums">
                  {item.count}
                </p>
              </Link>
            ))}
          </div>

          {/* Quick studio actions */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {[
              {
                title: 'Patterns and design files',
                desc: 'Create patterns, set free/paid pricing, upload thumbnails and private PDF/AI/CDR/XLSX files.',
                href: '/admin/patterns',
              },
              {
                title: 'Store products and variants',
                desc: 'Add apparel, upload product photos, configure sizes, colours, stock counts and size charts.',
                href: '/admin/products',
              },
              {
                title: 'News and industry journal',
                desc: 'Publish guides, pattern-room checklists and sourcing updates with cover images.',
                href: '/admin/journal',
              },
            ].map((card) => (
              <Link
                key={card.href}
                href={card.href}
                className="group flex flex-col justify-between rounded-[10px] border border-line bg-paper p-5 transition-colors duration-150 hover:border-ink"
              >
                <div>
                  <h2 className="text-[17px] font-semibold text-ink">{card.title}</h2>
                  <p className="mt-1.5 text-[14px] leading-relaxed text-muted">{card.desc}</p>
                </div>
                <span className="mt-4 text-[14px] font-medium text-gold-text underline underline-offset-4 group-hover:text-ink">
                  Open manager
                </span>
              </Link>
            ))}
          </div>

          {/* Recent activity */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="rounded-[10px] border border-line bg-paper p-5">
              <div className="flex items-center justify-between">
                <h2 className="text-[17px] font-semibold text-ink">Recent orders</h2>
                <Link href="/admin/orders" className="text-[14px] font-medium text-gold-text underline underline-offset-4 hover:text-ink">
                  View all
                </Link>
              </div>
              {stats.recentOrders.length === 0 ? (
                <p className="mt-4 text-[14px] text-muted">No orders recorded in Supabase yet.</p>
              ) : (
                <ul className="mt-4 divide-y divide-line text-[14px] tabular-nums">
                  {stats.recentOrders.map((o) => (
                    <li key={o.id} className="flex items-center justify-between py-2.5">
                      <div>
                        <p className="font-semibold text-ink">{o.orderNumber}</p>
                        <p className="text-[13px] text-muted">
                          {formatDate(o.createdAt)}, {o.status}
                        </p>
                      </div>
                      <span className="font-semibold text-ink">{formatINR(o.total)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="rounded-[10px] border border-line bg-paper p-5">
              <div className="flex items-center justify-between">
                <h2 className="text-[17px] font-semibold text-ink">Recent job enquiries</h2>
                <Link href="/admin/jobs" className="text-[14px] font-medium text-gold-text underline underline-offset-4 hover:text-ink">
                  View all
                </Link>
              </div>
              {stats.recentJobs.length === 0 ? (
                <p className="mt-4 text-[13px] text-muted">No job enquiries recorded in Supabase yet.</p>
              ) : (
                <ul className="mt-4 divide-y divide-line text-[13px]">
                  {stats.recentJobs.map((j) => (
                    <li key={j.id} className="py-2.5">
                      <Link
                        href={`/admin/jobs?job=${encodeURIComponent(j.id)}`}
                        className="flex items-center justify-between gap-3 transition-colors hover:text-gold-text"
                      >
                        <div>
                          <p className="font-bold text-ink">{j.jobNumber}</p>
                          <p className="text-[12px] text-muted">
                            {j.service}, {j.name}
                          </p>
                        </div>
                        <div className="text-right">
                          <span className="font-bold text-gold-text">{j.status}</span>
                        </div>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
