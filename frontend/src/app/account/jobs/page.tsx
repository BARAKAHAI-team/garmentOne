'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Badge, type BadgeVariant } from '@/components/ui/Badge';
import { buttonClasses } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import { EmptyState, ErrorState } from '@/components/ui/StateViews';
import { getMyJobOrders } from '@/lib/data';
import { formatDate } from '@/lib/format';
import type { JobOrder, JobOrderStatus } from '@/types';

function jobStatusVariant(status: JobOrderStatus): BadgeVariant {
  if (status === 'Completed') return 'success';
  if (status === 'Under review') return 'gold';
  return 'cream';
}

export default function AccountJobsPage() {
  const [jobs, setJobs] = useState<JobOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retryToken, setRetryToken] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const list = await getMyJobOrders();
        if (!cancelled) setJobs(list);
      } catch {
        if (!cancelled) setError('Could not load your job orders.');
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
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-black tracking-[-0.02em] text-ink">Job orders</h1>
          <p className="mt-1 text-[14px] text-muted">
            Custom pattern making, garment design and consumption enquiries linked to your account.
          </p>
        </div>
        <Link href="/jobs/new" className={buttonClasses({ variant: 'primary', size: 'sm' })}>
          New job enquiry
        </Link>
      </div>

      {error ? (
        <ErrorState message={error} onRetry={() => setRetryToken((t) => t + 1)} />
      ) : loading ? (
        <div className="space-y-3">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      ) : jobs.length === 0 ? (
        <EmptyState
          title="No job orders yet"
          description="Submit a tech pack or measurement brief to request pattern making or garment design."
        />
      ) : (
        <div className="overflow-x-auto rounded-[10px] border border-line bg-paper">
          <table className="w-full min-w-[540px] border-collapse text-left text-[14px] tabular-nums">
            <thead>
              <tr className="border-b border-line bg-cream text-[13px] font-medium text-muted">
                <th className="px-4 py-3">Job ID</th>
                <th className="px-4 py-3">Service</th>
                <th className="px-4 py-3">Submitted</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Details</th>
              </tr>
            </thead>
            <tbody>
              {jobs.map((job) => (
                <tr key={job.id} className="border-b border-line last:border-b-0">
                  <td className="px-4 py-3.5 font-bold text-ink">{job.jobNumber}</td>
                  <td className="px-4 py-3.5 text-ink">{job.service}</td>
                  <td className="px-4 py-3.5 text-muted">{formatDate(job.createdAt)}</td>
                  <td className="px-4 py-3.5">
                    <Badge variant={jobStatusVariant(job.status)}>{job.status}</Badge>
                  </td>
                  <td className="px-4 py-3.5 text-right">
                    <Link
                      href={`/account/jobs/${job.id}`}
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
