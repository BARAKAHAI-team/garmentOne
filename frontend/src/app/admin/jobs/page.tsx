'use client';

import { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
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
  { value: 'Quoted', label: 'Quoted' },
  { value: 'In production', label: 'In production' },
  { value: 'Completed', label: 'Completed' },
];

export default function AdminJobsPage() {
  const { showToast } = useToast();

  const [jobs, setJobs] = useState<AdminJobOrderRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [editing, setEditing] = useState<AdminJobOrderRow | null>(null);
  const [status, setStatus] = useState<JobOrderStatus>('Submitted');
  const [quotedAmount, setQuotedAmount] = useState('');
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
    setQuotedAmount(job.quotedAmountInr != null ? String(job.quotedAmountInr) : '');
    setNotes(job.notes ?? '');
  };

  const handleDownloadAttachment = async (path: string) => {
    try {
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
        quotedAmountInr: quotedAmount.trim() ? Number(quotedAmount) : undefined,
        notes: notes.trim() || undefined,
      });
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
          Review client briefs, download attached tech packs, send quotes and update status.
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
        <div className="divide-y divide-line rounded-[6px] border border-line bg-white shadow-[var(--shadow-card)]">
          {jobs.map((job) => (
            <div
              key={job.id}
              className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center"
            >
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-[15px] font-extrabold text-ink">{job.jobNumber}</h2>
                  <Badge variant={job.status === 'Completed' ? 'success' : 'gold'}>
                    {job.status}
                  </Badge>
                </div>
                <p className="mt-1 text-[13px] text-muted">
                  {job.service} · {job.name} ({job.phone}) · {formatDate(job.createdAt)}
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
              <p className="font-bold text-ink">
                {editing.service} · {editing.name}
              </p>
              <p className="text-muted">
                {editing.phone} · {editing.email}
              </p>
              <p className="mt-2 whitespace-pre-line text-ink">{editing.description}</p>
            </div>

            {editing.attachmentPaths.length > 0 && (
              <div>
                <p className="mb-2 text-[13px] font-bold text-ink">Attachments</p>
                <ul className="divide-y divide-line rounded-[4px] border border-line">
                  {editing.attachmentPaths.map((att) => (
                    <li
                      key={att.storagePath}
                      className="flex items-center justify-between gap-3 px-3 py-2 text-[13px]"
                    >
                      <span>
                        {att.name} ({formatFileSize(att.sizeBytes)})
                      </span>
                      <button
                        type="button"
                        onClick={() => handleDownloadAttachment(att.storagePath)}
                        className="inline-flex items-center gap-1 font-bold text-gold-text hover:underline cursor-pointer"
                      >
                        <Download className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />
                        Download
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Select
                label="Job status"
                value={status}
                onChange={(e) => setStatus(e.target.value as JobOrderStatus)}
                options={STATUS_OPTIONS}
              />
              <Input
                label="Quoted amount (₹)"
                type="number"
                min={0}
                value={quotedAmount}
                onChange={(e) => setQuotedAmount(e.target.value)}
              />
            </div>

            <Textarea
              label="Internal / client-visible notes"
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
