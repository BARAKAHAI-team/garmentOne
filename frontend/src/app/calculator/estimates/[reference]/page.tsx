'use client';

import * as React from 'react';
import { useParams } from 'next/navigation';
import { Container } from '@/components/layout/Container';
import { Breadcrumbs } from '@/components/ui/Breadcrumbs';
import { Button } from '@/components/ui/Button';
import { useAuth } from '@/context/AuthProvider';
import { downloadEstimateReport, getMyEstimate } from '@/lib/calculator/api';
import { formatMetres, formatMoneyINR } from '@/lib/calculator/format';
import type { StoredEstimate } from '@/lib/calculator/types';
import { formatDate } from '@/lib/format';
import { createClient, isSupabaseConfigured } from '@/lib/supabase/client';

export default function EstimateDetailPage() {
  const params = useParams<{ reference: string }>();
  const refParam = decodeURIComponent(String(params?.reference ?? ''));
  const { status, openLogin } = useAuth();

  const [estimate, setEstimate] = React.useState<StoredEstimate | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [downloading, setDownloading] = React.useState<'pdf' | 'xlsx' | null>(null);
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
        const est = await getMyEstimate(refParam, token);
        if (active) setEstimate(est);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Estimate not found.');
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [refParam, status]);

  const handleDownload = async (kind: 'pdf' | 'xlsx') => {
    if (!estimate) return;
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
    setDownloading(kind);
    try {
      await downloadEstimateReport(estimate.id, kind, estimate.reference_no, token);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Download failed.');
    } finally {
      setDownloading(null);
    }
  };

  return (
    <div className="bg-cream py-10 md:py-14">
      <Container>
        <Breadcrumbs
          items={[
            { label: 'Home', href: '/' },
            { label: 'Calculator', href: '/calculator' },
            { label: 'Saved estimates', href: '/calculator/estimates' },
            { label: refParam },
          ]}
        />

        {status !== 'authenticated' ? (
          <div className="rounded-[10px] border border-line bg-paper p-8">
            <h1 className="text-[22px] font-semibold text-ink">Sign in required</h1>
            <p className="mt-2 text-[14px] text-muted">
              Sign in to view this costing consumption estimate.
            </p>
            <Button type="button" variant="primary" className="mt-4" onClick={() => openLogin()}>
              Sign in
            </Button>
          </div>
        ) : loading ? (
          <div className="rounded-[10px] border border-line bg-paper p-8 text-[15px] text-muted">
            Loading estimate...
          </div>
        ) : error || !estimate ? (
          <div className="rounded-[10px] border border-error/40 bg-error-tint p-6 text-[14px] text-error">
            {error ?? 'Estimate not found.'}
          </div>
        ) : (
          <div className="space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-4 rounded-[10px] border border-line bg-paper p-6">
              <div>
                <h1 className="font-heading-section text-[clamp(1.75rem,1.25rem+1.5vw,2.5rem)] text-ink tabular-nums">
                  {estimate.reference_no}
                </h1>
                <p className="mt-1 text-[14px] text-muted tabular-nums">
                  Saved {formatDate(estimate.created_at)}
                </p>
              </div>
              <div className="flex flex-wrap gap-3">
                <Button
                  type="button"
                  variant="primary"
                  disabled={downloading !== null}
                  onClick={() => void handleDownload('pdf')}
                >
                  {downloading === 'pdf' ? 'Preparing PDF...' : 'Download PDF'}
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  disabled={downloading !== null}
                  onClick={() => void handleDownload('xlsx')}
                >
                  {downloading === 'xlsx' ? 'Preparing Excel...' : 'Download Excel'}
                </Button>
              </div>
            </div>

            <div className="overflow-x-auto rounded-[10px] border border-line bg-paper">
              <table className="w-full text-left text-[14px] tabular-nums">
                <thead>
                  <tr className="border-b border-line bg-cream text-[13px] text-muted">
                    <th className="px-5 py-3 font-medium">Line</th>
                    <th className="px-5 py-3 text-right font-medium">Quantity</th>
                    <th className="px-5 py-3 text-right font-medium">Total m</th>
                    <th className="px-5 py-3 text-right font-medium">Line total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {estimate.lines.map((line) => (
                    <tr key={line.id}>
                      <td className="px-5 py-3 font-medium text-ink">{line.label}</td>
                      <td className="px-5 py-3 text-right text-ink">{line.quantity} pcs</td>
                      <td className="px-5 py-3 text-right text-ink">
                        {formatMetres(line.result.order?.total_m ?? 0)} m
                      </td>
                      <td className="px-5 py-3 text-right font-semibold text-ink">
                        {formatMoneyINR(line.result.order?.line_total ?? 0)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </Container>
    </div>
  );
}
