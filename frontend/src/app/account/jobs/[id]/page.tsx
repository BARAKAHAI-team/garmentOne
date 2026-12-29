'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { ExternalLink, FileText } from 'lucide-react';
import { Badge, type BadgeVariant } from '@/components/ui/Badge';
import { buttonClasses } from '@/components/ui/Button';
import { Notice } from '@/components/ui/Price';
import { Skeleton } from '@/components/ui/Skeleton';
import { ErrorState } from '@/components/ui/StateViews';
import { getMyJobOrder } from '@/lib/data';
import { buildWhatsAppUrl } from '@/lib/env';
import { formatDate, formatFileSize } from '@/lib/format';
import type { JobOrder, JobOrderStatus } from '@/types';

function jobStatusVariant(status: JobOrderStatus): BadgeVariant {
  if (status === 'Completed') return 'success';
  if (status === 'Under review') return 'gold';
  return 'cream';
}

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

  const whatsappUrl = buildWhatsAppUrl(
    `Hi Garments One! Following up on my custom job ${job.jobNumber} (${job.service}, status: ${job.status}).`
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Link
            href="/account/jobs"
            className="text-[13px] font-bold text-muted hover:text-ink hover:underline underline-offset-4"
          >
            Back to job orders
          </Link>
          <div className="mt-1 flex flex-wrap items-center gap-2.5">
            <h1 className="text-[28px] font-black tracking-[-0.02em] text-ink">
              {job.jobNumber}
            </h1>
            <Badge variant={jobStatusVariant(job.status)}>{job.status}</Badge>
          </div>
          <p className="mt-1 text-[14px] text-muted">
            {job.service}, submitted {formatDate(job.createdAt)}
          </p>
        </div>

        <a
          href={whatsappUrl}
          target="_blank"
          rel="noreferrer"
          className={buttonClasses({ variant: 'secondary', size: 'sm' })}
        >
          Follow up on WhatsApp
        </a>
      </div>

      {job.notes && <Notice>{job.notes}</Notice>}

      <div className="space-y-5 rounded-[6px] border border-line bg-white p-6">
        <div>
          <h2 className="text-[15px] font-extrabold text-ink">Requirement brief</h2>
          <p className="mt-2 whitespace-pre-line text-[14px] leading-relaxed text-ink">
            {job.description}
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 border-t border-line pt-4 text-[14px] sm:grid-cols-3">
          <div>
            <p className="text-[13px] font-medium text-muted">Contact</p>
            <p className="mt-1 font-medium text-ink">{job.name}</p>
          </div>
          <div>
            <p className="text-[13px] font-medium text-muted">Phone or WhatsApp</p>
            <p className="mt-1 font-medium text-ink tabular-nums">{job.phone}</p>
          </div>
          <div>
            <p className="text-[13px] font-medium text-muted">Email</p>
            <p className="mt-1 font-medium text-ink">{job.email}</p>
          </div>
        </div>

        <div className="border-t border-line pt-4">
          <h2 className="text-[15px] font-extrabold text-ink">Uploaded files</h2>
          {job.attachments.length === 0 ? (
            <p className="mt-2 text-[14px] text-muted">No files attached to this enquiry.</p>
          ) : (
            <ul className="mt-3 divide-y divide-line rounded-[4px] border border-line">
              {job.attachments.map((file, idx) => (
                <li
                  key={`${file.name}-${idx}`}
                  className="flex items-center justify-between gap-3 px-4 py-3 text-[14px]"
                >
                  <span className="flex min-w-0 items-center gap-2 font-medium text-ink">
                    <FileText className="h-4 w-4 shrink-0 text-muted" strokeWidth={1.5} aria-hidden="true" />
                    <span className="truncate">{file.name}</span>
                  </span>
                  <div className="flex shrink-0 items-center gap-3">
                    <span className="text-[13px] text-muted">{formatFileSize(file.sizeBytes)}</span>
                    {file.url && (
                      <a
                        href={file.url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-[13px] font-bold text-gold-text hover:underline"
                      >
                        Open
                        <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                      </a>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
