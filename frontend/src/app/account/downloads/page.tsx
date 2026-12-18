'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import { EmptyState, ErrorState } from '@/components/ui/StateViews';
import { useToast } from '@/context/ToastProvider';
import { getMyEntitlements, triggerEntitlementDownload } from '@/lib/data';
import { formatDate } from '@/lib/format';
import type { Entitlement } from '@/types';

export default function AccountDownloadsPage() {
  const { showToast } = useToast();
  const [entitlements, setEntitlements] = useState<Entitlement[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [retryToken, setRetryToken] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const list = await getMyEntitlements();
        if (!cancelled) setEntitlements(list);
      } catch {
        if (!cancelled) setError('Could not load downloads.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [retryToken]);

  const handleDownload = async (ent: Entitlement) => {
    setBusyId(ent.id);
    try {
      const updated = await triggerEntitlementDownload(ent.id);
      if (!updated) {
        showToast('Download limit reached for this file.');
        return;
      }
      setEntitlements((prev) => prev.map((e) => (e.id === updated.id ? updated : e)));
      if (updated.downloadUrl) {
        window.open(updated.downloadUrl, '_blank', 'noopener,noreferrer');
        showToast(`Downloading ${ent.title}.`);
      } else {
        showToast(`Recorded download for ${ent.title}. Upload source files in Admin > Patterns.`);
      }
    } catch {
      showToast('Download failed. Try again.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[28px] font-black tracking-[-0.02em] text-ink">Downloads</h1>
        <p className="mt-1 text-[14px] text-muted">
          Free and purchased digital pattern files linked to your account.
        </p>
      </div>

      {error ? (
        <ErrorState message={error} onRetry={() => setRetryToken((t) => t + 1)} />
      ) : loading ? (
        <div className="space-y-3">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      ) : entitlements.length === 0 ? (
        <EmptyState
          title="No downloads yet"
          description="Claim a free template or purchase a pattern kit to access files here."
        />
      ) : (
        <div className="divide-y divide-line rounded-[6px] border border-line bg-white">
          {entitlements.map((ent) => {
            const remaining = Math.max(0, ent.maxDownloads - ent.downloadsUsed);
            return (
              <div
                key={ent.id}
                className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center"
              >
                <div>
                  <h2 className="text-[16px] font-extrabold text-ink">
                    <Link
                      href={`/patterns/${ent.category}/${ent.patternSlug}`}
                      className="hover:text-gold-text"
                    >
                      {ent.title}
                    </Link>
                  </h2>
                  <p className="mt-1 text-[13px] text-muted tabular-nums">
                    Formats: {ent.formats.join(', ')}; added {formatDate(ent.acquiredAt)};{' '}
                    {ent.source === 'free' ? 'Free resource' : 'Purchased'}
                  </p>
                  <p className="mt-1 text-[13px] font-bold text-ink">
                    {remaining} of {ent.maxDownloads} downloads left
                  </p>
                </div>

                <Button
                  variant="primary"
                  size="sm"
                  disabled={remaining === 0 || busyId === ent.id}
                  onClick={() => handleDownload(ent)}
                >
                  <Download className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                  {busyId === ent.id ? 'Preparing...' : remaining === 0 ? 'Limit reached' : 'Download'}
                </Button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
