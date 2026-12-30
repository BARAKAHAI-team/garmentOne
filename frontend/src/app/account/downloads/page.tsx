'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Check, Download, Mail } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import { EmptyState, ErrorState } from '@/components/ui/StateViews';
import { useToast } from '@/context/ToastProvider';
import {
  getMyEntitlements,
  requestDownloadLinkEmail,
  triggerEntitlementDownload,
  type DownloadableFileLink,
} from '@/lib/data';
import { formatDate } from '@/lib/format';
import type { Entitlement } from '@/types';

function formatFileSize(bytes: number): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function startBrowserDownload(url: string, fileName?: string) {
  const link = document.createElement('a');
  link.href = url;
  if (fileName) link.download = fileName;
  link.rel = 'noopener noreferrer';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export default function AccountDownloadsPage() {
  const { showToast } = useToast();
  const [entitlements, setEntitlements] = useState<Entitlement[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [emailingId, setEmailingId] = useState<string | null>(null);
  const [emailedIds, setEmailedIds] = useState<Set<string>>(new Set());
  const [retryToken, setRetryToken] = useState(0);
  const [readyFilesByEnt, setReadyFilesByEnt] = useState<Record<string, DownloadableFileLink[]>>({});
  const [downloadedFileIds, setDownloadedFileIds] = useState<Set<string>>(new Set());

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

  const handleFileDownload = (file: DownloadableFileLink) => {
    startBrowserDownload(file.downloadUrl, file.fileName);
    setDownloadedFileIds((prev) => {
      const next = new Set(prev);
      next.add(file.id);
      return next;
    });
    showToast(`Downloading ${file.fileName} (one-time link).`);
  };

  const handleDownload = async (ent: Entitlement) => {
    setBusyId(ent.id);
    try {
      const updated = await triggerEntitlementDownload(ent.id);
      if (!updated) {
        showToast('Download limit reached for this file.');
        return;
      }
      setEntitlements((prev) => prev.map((e) => (e.id === updated.id ? updated : e)));

      const files = updated.files ?? [];
      if (files.length === 1) {
        handleFileDownload(files[0]);
        return;
      }
      if (files.length > 1) {
        setReadyFilesByEnt((prev) => ({ ...prev, [ent.id]: files }));
        showToast(`${files.length} files ready below. Each one-time link expires in 60s.`);
        return;
      }
      if (updated.downloadUrl) {
        startBrowserDownload(updated.downloadUrl, updated.fileName || ent.title);
        showToast(`Downloading ${ent.title} (one-time link expires in 60s).`);
      } else {
        showToast(`No downloadable file attached yet for ${ent.title}.`);
      }
    } catch {
      showToast('Download failed. Try again.');
    } finally {
      setBusyId(null);
    }
  };

  const handleEmailLink = async (ent: Entitlement) => {
    setEmailingId(ent.id);
    try {
      const result = await requestDownloadLinkEmail({ entitlementId: ent.id });
      if (typeof result.downloadsUsed === 'number') {
        setEntitlements((prev) =>
          prev.map((e) => (e.id === ent.id ? { ...e, downloadsUsed: result.downloadsUsed! } : e))
        );
      }
      setEmailedIds((prev) => {
        const next = new Set(prev);
        next.add(ent.id);
        return next;
      });
      const mins = Math.round(result.expiresInSeconds / 60);
      showToast(`Download link emailed to ${result.sentTo} (valid for ${mins} mins).`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not email download link.');
    } finally {
      setEmailingId(null);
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
            const readyFiles = readyFilesByEnt[ent.id] ?? [];
            return (
              <div key={ent.id} className="space-y-3 p-5">
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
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
                      Added {formatDate(ent.acquiredAt)} &middot;{' '}
                      {ent.source === 'free' ? 'Free resource' : 'Purchased'}
                    </p>
                    <p className="mt-1 text-[13px] font-bold text-ink">
                      {remaining} of {ent.maxDownloads} downloads left
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      variant="primary"
                      size="sm"
                      disabled={remaining === 0 || busyId === ent.id || emailingId === ent.id}
                      onClick={() => handleDownload(ent)}
                    >
                      <Download className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                      {busyId === ent.id
                        ? 'Preparing...'
                        : remaining === 0
                          ? 'Limit reached'
                          : readyFiles.length > 0
                            ? 'Refresh links'
                            : 'Download'}
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={remaining === 0 || emailingId === ent.id || busyId === ent.id}
                      onClick={() => handleEmailLink(ent)}
                      title="Having trouble downloading? We will email you a link valid for 10 minutes."
                    >
                      {emailedIds.has(ent.id) ? (
                        <Check className="h-4 w-4 text-success" strokeWidth={2} aria-hidden="true" />
                      ) : (
                        <Mail className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                      )}
                      {emailingId === ent.id
                        ? 'Sending...'
                        : emailedIds.has(ent.id)
                          ? 'Link emailed'
                          : 'Trouble downloading? Email link'}
                    </Button>
                  </div>
                </div>

                {readyFiles.length > 0 && (
                  <div className="space-y-2 rounded-[8px] border border-line bg-cream/60 p-3">
                    <p className="text-[12px] font-semibold text-muted">
                      One-time links expire in 60 seconds — click each file to download:
                    </p>
                    {readyFiles.map((file) => {
                      const done = downloadedFileIds.has(file.id);
                      return (
                        <div
                          key={file.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-[6px] border border-line bg-paper px-3 py-2"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-[13px] font-semibold text-ink">
                              {file.fileName}
                            </p>
                            {file.sizeBytes > 0 && (
                              <p className="text-[11px] text-muted tabular-nums">
                                {formatFileSize(file.sizeBytes)}
                              </p>
                            )}
                          </div>
                          <Button
                            variant={done ? 'secondary' : 'primary'}
                            size="sm"
                            disabled={done}
                            onClick={() => handleFileDownload(file)}
                          >
                            {done ? (
                              <>
                                <Check className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
                                Downloaded
                              </>
                            ) : (
                              <>
                                <Download className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />
                                Download
                              </>
                            )}
                          </Button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
