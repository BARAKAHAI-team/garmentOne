'use client';

import { useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Download, ExternalLink, Paperclip } from 'lucide-react';
import { Badge, type BadgeVariant } from '@/components/ui/Badge';
import { Button, buttonClasses } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { Select } from '@/components/ui/Select';
import { Skeleton } from '@/components/ui/Skeleton';
import { EmptyState, ErrorState } from '@/components/ui/StateViews';
import { Textarea } from '@/components/ui/Textarea';
import { useToast } from '@/context/ToastProvider';
import {
  adminGetJobOrders,
  adminUpdateJobOrder,
  getAdminSignedUrl,
  type AdminJobOrderRow,
} from '@/lib/supabase/adminData';
import { formatDate, formatFileSize } from '@/lib/format';
import type { JobOrderStatus } from '@/types';

const STATUS_OPTIONS: Array<{ value: JobOrderStatus; label: string }> = [
  { value: 'Submitted', label: 'Submitted' },
  { value: 'Under review', label: 'Under review' },
  { value: 'Completed', label: 'Completed' },
];

function jobStatusVariant(status: JobOrderStatus): BadgeVariant {
  if (status === 'Completed') return 'success';
  if (status === 'Under review') return 'gold';
  return 'cream';
}

function buildCustomerWhatsAppReply(job: AdminJobOrderRow): string {
  const digits = job.phone.replace(/\D/g, '');
  const normalized = digits.length === 10 ? `91${digits}` : digits;
  const msg = `Hi ${job.name}, regarding your Garments One custom job ${job.jobNumber} (${job.service}) — current status: ${job.status}.`;
  return `https://wa.me/${normalized}?text=${encodeURIComponent(msg)}`;
}

export default function AdminJobsPage() {
  const searchParams = useSearchParams();
  const focusJobId = searchParams.get('job');
  const { showToast } = useToast();

  const [jobs, setJobs] = useState<AdminJobOrderRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [editing, setEditing] = useState<AdminJobOrderRow | null>(null);
  const [autoOpenedId, setAutoOpenedId] = useState<string | null>(null);
  const [status, setStatus] = useState<JobOrderStatus>('Submitted');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const list = await adminGetJobOrders();
        if (!cancelled) setJobs(list);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Could not load job orders.');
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

  const openManage = (job: AdminJobOrderRow) => {
    setEditing(job);
    setStatus(job.status);
    setNotes(job.notes ?? '');
  };

  useEffect(() => {
    if (!focusJobId || loading || jobs.length === 0 || autoOpenedId === focusJobId) return;
    const match = jobs.find((j) => j.id === focusJobId || j.jobNumber === focusJobId);
    if (match) {
      openManage(match);
      setAutoOpenedId(focusJobId);
    }
  }, [focusJobId, loading, jobs, autoOpenedId]);

  const handleDownloadAttachment = async (path: string) => {
    try {
      if (/^https?:\/\//i.test(path)) {
        window.open(path, '_blank', 'noopener,noreferrer');
        return;
      }
      const url = await getAdminSignedUrl('job-attachments', path);
      window.open(url, '_blank', 'noopener,noreferrer');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not open attachment.');
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    try {
      await adminUpdateJobOrder(editing.id, {
        status,
        notes: notes.trim() || undefined,
      });
      window.dispatchEvent(new Event('g1-admin-notifications-updated'));
      showToast(`Job ${editing.jobNumber} updated.`);
      setEditing(null);
      setReloadKey((k) => k + 1);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not update job.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[28px] font-black tracking-[-0.02em] text-ink">
          Custom Job Orders
        </h1>
        <p className="mt-1 text-[14px] text-muted">
          Review client briefs, open uploaded reference files and update status.
        </p>
      </div>

      {error ? (
        <ErrorState message={error} onRetry={() => setReloadKey((k) => k + 1)} />
      ) : loading ? (
        <div className="space-y-3">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      ) : jobs.length === 0 ? (
        <EmptyState
          title="No custom job enquiries yet"
          description="Enquiries submitted on /jobs/new by signed-in users will appear here."
        />
      ) : (
        <div className="divide-y divide-line rounded-[10px] border border-line bg-paper">
          {jobs.map((job) => (
            <div
              key={job.id}
              className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-[15px] font-extrabold text-ink">{job.jobNumber}</h2>
                  <Badge variant={jobStatusVariant(job.status)}>{job.status}</Badge>
                  {job.attachmentPaths.length > 0 && (
                    <span className="inline-flex items-center gap-1 text-[12px] font-medium text-muted">
                      <Paperclip className="h-3.5 w-3.5" aria-hidden="true" />
                      {job.attachmentPaths.length}
                    </span>
                  )}
                </div>
                <p className="mt-1 text-[13px] text-muted tabular-nums">
                  {job.service}, {job.name} ({job.phone}), {formatDate(job.createdAt)}
                </p>
                <p className="mt-1 line-clamp-2 text-[13px] text-ink">{job.description}</p>
              </div>

              <Button variant="secondary" size="sm" onClick={() => openManage(job)}>
                Review
              </Button>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={Boolean(editing)}
        onOpenChange={(open) => {
          if (!open) setEditing(null);
        }}
        title={editing ? `Job ${editing.jobNumber}` : 'Review job'}
        maxWidthClassName="max-w-[600px]"
      >
        {editing && (
          <form onSubmit={handleSave} className="space-y-4">
            <div className="rounded-[6px] border border-line bg-cream p-4 text-[13px]">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-bold text-ink">
                    {editing.service}, {editing.name}
                  </p>
                  <p className="text-muted tabular-nums">
                    {editing.phone}, {editing.email}
                  </p>
                </div>
                {editing.phone.replace(/\D/g, '').length >= 10 && (
                  <a
                    href={buildCustomerWhatsAppReply(editing)}
                    target="_blank"
                    rel="noreferrer"
                    className={buttonClasses({ variant: 'secondary', size: 'sm' })}
                  >
                    WhatsApp customer
                  </a>
                )}
              </div>
              <p className="mt-2 whitespace-pre-line text-ink">{editing.description}</p>
            </div>

            {editing.attachmentPaths.length > 0 && (
              <div>
                <p className="mb-2 text-[13px] font-bold text-ink">Attachments</p>
                <ul className="divide-y divide-line rounded-[4px] border border-line">
                  {editing.attachmentPaths.map((att, idx) => {
                    const isHttpUrl = /^https?:\/\//i.test(att.storagePath);
                    return (
                      <li
                        key={`${att.storagePath}-${idx}`}
                        className="flex items-center justify-between gap-3 px-3 py-2 text-[13px]"
                      >
                        <span className="min-w-0 truncate">
                          {att.name} ({formatFileSize(att.sizeBytes)})
                        </span>
                        {isHttpUrl ? (
                          <a
                            href={att.storagePath}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex shrink-0 items-center gap-1 font-bold text-gold-text hover:underline"
                          >
                            <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />
                            Open
                          </a>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleDownloadAttachment(att.storagePath)}
                            className="inline-flex shrink-0 items-center gap-1 font-bold text-gold-text hover:underline cursor-pointer"
                          >
                            <Download className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />
                            Download
                          </button>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}

            <Select
              label="Job status"
              value={status}
              onChange={(e) => setStatus(e.target.value as JobOrderStatus)}
              options={STATUS_OPTIONS}
            />

            <Textarea
              label="Client-visible notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />

            <div className="flex justify-end gap-3 pt-2">
              <Button type="button" variant="secondary" onClick={() => setEditing(null)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" disabled={saving}>
                {saving ? 'Saving...' : 'Update job'}
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
