'use client';

import * as React from 'react';
import Link from 'next/link';
import { Container } from '@/components/layout/Container';
import { Breadcrumbs } from '@/components/ui/Breadcrumbs';
import { Button } from '@/components/ui/Button';
import { useAuth } from '@/context/AuthProvider';
import { listMyEstimates } from '@/lib/calculator/api';
import { formatMetres, formatMoneyINR } from '@/lib/calculator/format';
import type { StoredEstimate } from '@/lib/calculator/types';
import { formatDate } from '@/lib/format';
import { createClient, isSupabaseConfigured } from '@/lib/supabase/client';

export default function SavedEstimatesPage() {
  const { status, openLogin } = useAuth();
  const [items, setItems] = React.useState<StoredEstimate[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (status !== 'authenticated') {
      return;
    }

    let active = true;
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        let token: string | null = null;
        if (isSupabaseConfigured()) {
          const sb = createClient();
          const { data } = await sb.auth.getSession();
          token = data.session?.access_token ?? null;
          if (!token) {
            const refreshed = await sb.auth.refreshSession().catch(() => null);
            token = refreshed?.data.session?.access_token ?? null;
          }
        }
        const res = await listMyEstimates(token);
        if (active) setItems(res.items);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Could not load estimates.');
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [status]);

  return (
    <div className="bg-cream py-10 md:py-14">
      <Container>
        <Breadcrumbs
          items={[
            { label: 'Home', href: '/' },
            { label: 'Calculator', href: '/calculator' },
            { label: 'Saved estimates' },
          ]}
        />

        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-heading-section text-[clamp(2rem,1.4rem+1.6vw,3rem)] text-ink">
              Saved consumption estimates
            </h1>
            <p className="mt-2 text-[15px] text-muted">
              Version-pinned costing estimates with deterministic PDF and Excel report downloads.
            </p>
          </div>
          <Link
            href="/calculator"
            className="inline-flex min-h-[44px] items-center rounded-[10px] border border-ink px-5 text-[14px] font-medium text-ink transition-colors duration-150 hover:bg-ink hover:text-paper"
          >
            New estimate
          </Link>
        </div>

        {status !== 'authenticated' ? (
          <div className="rounded-[10px] border border-line bg-paper p-8">
            <p className="text-[16px] font-semibold text-ink">Sign in to view saved estimates</p>
            <p className="mt-1.5 text-[14px] text-muted">
              Your saved consumption reports are tied to your account.
            </p>
            <Button type="button" variant="primary" className="mt-4" onClick={() => openLogin()}>
              Sign in
            </Button>
          </div>
        ) : loading ? (
          <div className="rounded-[10px] border border-line bg-paper p-8 text-[15px] text-muted">
            Loading saved estimates...
          </div>
        ) : error ? (
          <div className="rounded-[10px] border border-error/40 bg-error-tint p-6 text-[14px] text-error">
            {error}
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-[10px] border border-line bg-paper p-8">
            <p className="text-[16px] font-semibold text-ink">No saved estimates yet</p>
            <p className="mt-1 text-[14px] text-muted">
              Calculate a garment line and click Review and download to save your first costing report.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-line rounded-[10px] border border-line bg-paper">
            {items.map((est) => (
              <Link
                key={est.id}
                href={`/calculator/estimates/${encodeURIComponent(est.reference_no)}`}
                className="flex flex-wrap items-center justify-between gap-4 px-5 py-4 transition-colors duration-150 hover:bg-cream"
              >
                <div>
                  <p className="text-[16px] font-semibold text-ink tabular-nums">
                    {est.reference_no}
                  </p>
                  <p className="mt-0.5 text-[13px] text-muted tabular-nums">
                    {formatDate(est.created_at)}
                    {est.meta.style_name ? `, Style ${est.meta.style_name}` : ''}
                    {est.meta.buyer ? `, ${est.meta.buyer}` : ''}
                  </p>
                </div>
                <div className="text-right tabular-nums">
                  <p className="text-[15px] font-semibold text-ink">
                    {formatMoneyINR(est.totals.estimate_total ?? 0)}
                  </p>
                  <p className="text-[13px] text-muted">
                    {formatMetres(est.totals.total_m ?? 0)} m total
                  </p>
                </div>
              </Link>
            ))}
          </div>
        )}
      </Container>
    </div>
  );
}
