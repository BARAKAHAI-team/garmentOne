'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ArrowRight, Database, Newspaper, Package, Plus, Scissors } from 'lucide-react';
import { Button, buttonClasses } from '@/components/ui/Button';
import { Notice } from '@/components/ui/Price';
import { Skeleton } from '@/components/ui/Skeleton';
import { ErrorState } from '@/components/ui/StateViews';
import { useAuth } from '@/context/AuthProvider';
import { useToast } from '@/context/ToastProvider';
import {
  getAdminDashboardStats,
  seedStarterCatalogToSupabase,
  type AdminDashboardStats,
} from '@/lib/supabase/adminData';
import { formatDate, formatINR } from '@/lib/format';

export default function AdminDashboardPage() {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [stats, setStats] = useState<AdminDashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [seeding, setSeeding] = useState(false);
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

  const handleSeed = async () => {
    setSeeding(true);
    try {
      const result = await seedStarterCatalogToSupabase();
      showToast(
        `Imported ${result.patterns} patterns, ${result.products} products and ${result.posts} posts to Supabase.`
      );
      setReloadKey((k) => k + 1);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Seed import failed.');
    } finally {
      setSeeding(false);
    }
  };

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
            Signed in as <strong className="text-ink">{user?.email}</strong>. Manage all storefront content and orders dynamically.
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
            <div className="rounded-[6px] border border-notice-border bg-cream-warm p-5 shadow-[var(--shadow-card)]">
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div>
                  <h2 className="flex items-center gap-2 text-[16px] font-extrabold text-ink">
                    <Database className="h-4 w-4 text-gold-text" strokeWidth={1.7} aria-hidden="true" />
                    Import starter catalog into Supabase
                  </h2>
                  <p className="mt-1 text-[13px] text-muted">
                    Your Supabase tables are empty. Import the 12 patterns, 9 clothing products and 6 journal posts so you can edit or replace them immediately.
                  </p>
                </div>
                <Button variant="primary" size="sm" disabled={seeding} onClick={handleSeed}>
                  {seeding ? 'Importing...' : 'Import starter data'}
                </Button>
              </div>
            </div>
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
                className="rounded-[6px] border border-line bg-white p-4 shadow-[var(--shadow-card)] transition-all duration-150 hover:-translate-y-0.5 hover:border-ink/40"
              >
                <p className="text-[12px] font-bold text-muted">{item.label}</p>
                <p className="mt-1.5 text-[28px] font-black leading-none text-ink">{item.count}</p>
              </Link>
            ))}
          </div>

          {/* Quick studio actions */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {[
              {
                title: 'Patterns & Design Files',
                desc: 'Create patterns, set free/paid pricing, upload thumbnails and private PDF/AI/CDR/XLSX files.',
                href: '/admin/patterns',
                icon: Scissors,
              },
              {
                title: 'Store Products & Variants',
                desc: 'Add apparel, upload product photos, configure sizes, colours, stock counts and size charts.',
                href: '/admin/products',
                icon: Package,
              },
              {
                title: 'News & Industry Blog',
                desc: 'Publish guides, pattern-room checklists and sourcing updates with cover images.',
                href: '/admin/journal',
                icon: Newspaper,
              },
            ].map((card) => {
              const Icon = card.icon;
              return (
                <Link
                  key={card.href}
                  href={card.href}
                  className="group flex flex-col justify-between rounded-[6px] border border-line bg-white p-5 shadow-[var(--shadow-card)] transition-all duration-150 hover:-translate-y-0.5 hover:border-ink/40"
                >
                  <div>
                    <div className="flex h-10 w-10 items-center justify-center rounded-[6px] border border-notice-border bg-gold-tint text-gold-text">
                      <Icon className="h-5 w-5" strokeWidth={1.7} aria-hidden="true" />
                    </div>
                    <h2 className="mt-4 text-[16px] font-extrabold text-ink">{card.title}</h2>
                    <p className="mt-1.5 text-[13px] leading-relaxed text-muted">{card.desc}</p>
                  </div>
                  <span className="mt-4 inline-flex items-center gap-1 text-[13px] font-bold text-gold-text group-hover:text-ink">
                    <span>Open manager</span>
                    <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" strokeWidth={1.75} aria-hidden="true" />
                  </span>
                </Link>
              );
            })}
          </div>

          {/* Recent activity */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="rounded-[6px] border border-line bg-white p-5 shadow-[var(--shadow-card)]">
              <div className="flex items-center justify-between">
                <h2 className="text-[16px] font-extrabold text-ink">Recent orders</h2>
                <Link href="/admin/orders" className="text-[13px] font-bold text-gold-text hover:underline">
                  View all
                </Link>
              </div>
              {stats.recentOrders.length === 0 ? (
                <p className="mt-4 text-[13px] text-muted">No orders recorded in Supabase yet.</p>
              ) : (
                <ul className="mt-4 divide-y divide-line text-[13px]">
                  {stats.recentOrders.map((o) => (
                    <li key={o.id} className="flex items-center justify-between py-2.5">
                      <div>
                        <p className="font-bold text-ink">{o.orderNumber}</p>
                        <p className="text-[12px] text-muted">
                          {formatDate(o.createdAt)} · {o.status}
                        </p>
                      </div>
                      <span className="font-extrabold text-ink">{formatINR(o.total)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="rounded-[6px] border border-line bg-white p-5 shadow-[var(--shadow-card)]">
              <div className="flex items-center justify-between">
                <h2 className="text-[16px] font-extrabold text-ink">Recent job enquiries</h2>
                <Link href="/admin/jobs" className="text-[13px] font-bold text-gold-text hover:underline">
                  View all
                </Link>
              </div>
              {stats.recentJobs.length === 0 ? (
                <p className="mt-4 text-[13px] text-muted">No job enquiries recorded in Supabase yet.</p>
              ) : (
                <ul className="mt-4 divide-y divide-line text-[13px]">
                  {stats.recentJobs.map((j) => (
                    <li key={j.id} className="flex items-center justify-between py-2.5">
                      <div>
                        <p className="font-bold text-ink">{j.jobNumber}</p>
                        <p className="text-[12px] text-muted">
                          {j.service} · {j.name}
                        </p>
                      </div>
                      <span className="font-bold text-gold-text">{j.status}</span>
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
