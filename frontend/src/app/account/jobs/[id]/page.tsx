'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { FileText } from 'lucide-react';
import { Notice } from '@/components/ui/Price';
import { Skeleton } from '@/components/ui/Skeleton';
import { ErrorState } from '@/components/ui/StateViews';
import { getMyJobOrder } from '@/lib/data';
import { formatDate, formatFileSize } from '@/lib/format';
import type { JobOrder } from '@/types';

export default function AccountJobDetailPage() {
  const params = useParams<{ id: string }>();
  const [job, setJob] = useState<JobOrder | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const found = await getMyJobOrder(params.id);
        if (!cancelled) setJob(found);
      } catch {
        if (!cancelled) setError('Could not load job order.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [params.id]);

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

  if (!job) {
    return (
      <div className="rounded-[6px] border border-line bg-white p-8 text-center">
        <h1 className="text-[20px] font-extrabold text-ink">Job order not found</h1>
        <Link
          href="/account/jobs"
          className="mt-4 inline-block text-[14px] font-bold text-gold-text underline underline-offset-4"
        >
          Back to job orders
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/account/jobs"
          className="text-[13px] font-bold text-muted hover:text-ink hover:underline underline-offset-4"
        >
          Back to job orders
        </Link>
        <h1 className="mt-1 text-[28px] font-black tracking-[-0.02em] text-ink">
          {job.jobNumber}
        </h1>
        <p className="mt-1 text-[14px] text-muted">
          {job.service} · Submitted {formatDate(job.createdAt)} · Status:{' '}
          <strong className="text-ink">{job.status}</strong>
        </p>
      </div>

      {job.notes && <Notice>{job.notes}</Notice>}

      <div className="rounded-[6px] border border-line bg-white p-6 space-y-5">
        <div>
          <h2 className="text-[15px] font-extrabold text-ink">Requirement brief</h2>
          <p className="mt-2 text-[14px] leading-relaxed text-ink">{job.description}</p>
        </div>

        <div className="grid grid-cols-1 gap-4 border-t border-line pt-4 text-[14px] sm:grid-cols-3">
          <div>
            <p className="text-[12px] font-bold uppercase text-muted">Contact</p>
            <p className="mt-1 font-medium text-ink">{job.name}</p>
          </div>
          <div>
            <p className="text-[12px] font-bold uppercase text-muted">Phone / WhatsApp</p>
            <p className="mt-1 font-medium text-ink">{job.phone}</p>
          </div>
          <div>
            <p className="text-[12px] font-bold uppercase text-muted">Email</p>
            <p className="mt-1 font-medium text-ink">{job.email}</p>
          </div>
        </div>

        <div className="border-t border-line pt-4">
          <h2 className="text-[15px] font-extrabold text-ink">Uploaded files</h2>
          {job.attachments.length === 0 ? (
            <p className="mt-2 text-[14px] text-muted">No files attached to this enquiry.</p>
          ) : (
            <ul className="mt-3 divide-y divide-line rounded-[4px] border border-line">
              {job.attachments.map((file) => (
                <li
                  key={file.name}
                  className="flex items-center justify-between gap-3 px-4 py-3 text-[14px]"
                >
                  <span className="flex items-center gap-2 font-medium text-ink">
                    <FileText className="h-4 w-4 text-muted" strokeWidth={1.5} aria-hidden="true" />
                    {file.name}
                  </span>
                  <span className="text-[13px] text-muted">{formatFileSize(file.sizeBytes)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
