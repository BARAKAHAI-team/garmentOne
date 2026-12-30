'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Check, Download, Mail } from 'lucide-react';
import { Button, buttonClasses } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import { ErrorState } from '@/components/ui/StateViews';
import { useToast } from '@/context/ToastProvider';
import { getBackendApiBase } from '@/lib/checkout/client';
import { createClient } from '@/lib/supabase/client';
import {
  getMyEntitlements,
  getMyOrder,
  requestDownloadLinkEmail,
  triggerEntitlementDownload,
  type DownloadableFileLink,
} from '@/lib/data';
import { formatDate, formatINR } from '@/lib/format';
import type { Entitlement, Order } from '@/types';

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

export function CheckoutSuccessClient() {
  const searchParams = useSearchParams();
  const orderNumber = searchParams.get('order') ?? '';
  const { showToast } = useToast();

  const [order, setOrder] = useState<Order | null>(null);
  const [entitlements, setEntitlements] = useState<Entitlement[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyItemId, setBusyItemId] = useState<string | null>(null);
  const [emailingItemId, setEmailingItemId] = useState<string | null>(null);
  const [emailedItemIds, setEmailedItemIds] = useState<Set<string>>(new Set());
  const [readyFilesByItem, setReadyFilesByItem] = useState<Record<string, DownloadableFileLink[]>>({});
  const [downloadedFileIds, setDownloadedFileIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      if (!orderNumber) {
        setLoading(false);
        return;
      }
      setLoading(true);
      setError(null);
      try {
        const [found, myEnts] = await Promise.all([
          getMyOrder(orderNumber),
          getMyEntitlements().catch(() => [] as Entitlement[]),
        ]);
        if (!cancelled) {
          setOrder(found);
          setEntitlements(myEnts);
        }
      } catch {
        if (!cancelled) setError('Could not load order details.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [orderNumber]);

  const handleFileDownload = (file: DownloadableFileLink) => {
    startBrowserDownload(file.downloadUrl, file.fileName);
    setDownloadedFileIds((prev) => {
      const next = new Set(prev);
      next.add(file.id);
      return next;
    });
    showToast(`Downloading ${file.fileName} (one-time link).`);
  };

  const handleDigitalDownload = async (item: Order['items'][number]) => {
    setBusyItemId(item.id);
    try {
      // Match purchased pattern entitlement first (never route patterns to /downloads/print)
      const matchedEnt = entitlements.find(
        (e) => e.patternSlug === item.slug || e.patternId === item.itemId
      );

      if (matchedEnt) {
        const updated = await triggerEntitlementDownload(matchedEnt.id);
        if (!updated) {
          showToast('Download limit reached or link unavailable. Check Account > Downloads.');
          return;
        }
        setEntitlements((prev) => prev.map((e) => (e.id === updated.id ? updated : e)));

        const files = updated.files ?? [];
        if (files.length === 1) {
          handleFileDownload(files[0]);
          return;
        }
        if (files.length > 1) {
          setReadyFilesByItem((prev) => ({ ...prev, [item.id]: files }));
          showToast(`${files.length} files ready below. Each one-time link expires in 60 seconds.`);
          return;
        }
        if (updated.downloadUrl) {
          startBrowserDownload(updated.downloadUrl, updated.fileName || item.title);
          showToast(`Downloading ${updated.fileName || item.title} (one-time link).`);
          return;
        }
        showToast(`No downloadable file attached yet for ${item.title}.`);
        return;
      }

      // Fallback for printable product artwork orders
      const backendBase = getBackendApiBase();
      const qs = `orderNumber=${encodeURIComponent(order?.orderNumber ?? orderNumber)}&slug=${encodeURIComponent(item.slug)}`;
      const { data: sessionData } = await createClient().auth.getSession();
      const token = sessionData.session?.access_token;
      const endpoint = backendBase
        ? `${backendBase}/downloads/print?${qs}`
        : `/api/orders/download-print?${qs}`;

      const res = await fetch(endpoint, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      const data = (await res.json().catch(() => null)) as
        | { downloadUrl?: string; fileName?: string; error?: string }
        | null;
      if (res.ok && data?.downloadUrl) {
        startBrowserDownload(data.downloadUrl, data.fileName || item.title);
        showToast(`Downloading ${data.fileName || item.title} (one-time link).`);
        return;
      }
      showToast(data?.error ?? `Download saved to Account > Downloads for ${item.title}.`);
    } catch {
      showToast(`Could not download ${item.title}. Try from Account > Downloads.`);
    } finally {
      setBusyItemId(null);
    }
  };

  const handleEmailLink = async (item: Order['items'][number]) => {
    setEmailingItemId(item.id);
    try {
      const matchedEnt = entitlements.find(
        (e) => e.patternSlug === item.slug || e.patternId === item.itemId
      );
      const result = await requestDownloadLinkEmail(
        matchedEnt
          ? { entitlementId: matchedEnt.id, orderNumber: order?.orderNumber ?? orderNumber }
          : { orderNumber: order?.orderNumber ?? orderNumber, slug: item.slug }
      );
      if (matchedEnt && typeof result.downloadsUsed === 'number') {
        setEntitlements((prev) =>
          prev.map((e) =>
            e.id === matchedEnt.id ? { ...e, downloadsUsed: result.downloadsUsed! } : e
          )
        );
      }
      setEmailedItemIds((prev) => {
        const next = new Set(prev);
        next.add(item.id);
        return next;
      });
      const mins = Math.round(result.expiresInSeconds / 60);
      showToast(`Download link emailed to ${result.sentTo} (valid for ${mins} mins).`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not email download link.');
    } finally {
      setEmailingItemId(null);
    }
  };

  if (loading) {
    return <Skeleton className="h-64 w-full" />;
  }

  if (error) {
    return <ErrorState message={error} />;
  }

  if (!order) {
    return (
      <div className="rounded-[6px] border border-line bg-white px-6 py-12 text-center">
        <h1 className="text-[28px] font-black text-ink">Order confirmed</h1>
        <p className="mt-2 text-[14px] text-muted">
          View your recent orders and downloads in your account area.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <Link href="/account/orders" className={buttonClasses({ variant: 'primary' })}>
            My orders
          </Link>
          <Link href="/" className={buttonClasses({ variant: 'secondary' })}>
            Back home
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl rounded-[6px] border border-line bg-white p-6 md:p-8">
      <p className="text-[13px] font-bold text-muted">Order placed on {formatDate(order.createdAt)}</p>
      <h1 className="mt-2 text-[32px] font-black leading-[1.1] tracking-[-0.03em] text-ink">
        Order {order.orderNumber} confirmed
      </h1>
      <p className="mt-2 text-[15px] text-muted">
        Total paid: <strong className="text-ink">{formatINR(order.total)}</strong> via {order.paymentMethod}.
      </p>

      <div className="mt-6 divide-y divide-line border-y border-line">
        {order.items.map((item) => {
          const readyFiles = readyFilesByItem[item.id] ?? [];
          return (
            <div key={item.id} className="space-y-3 py-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-[15px] font-bold text-ink">
                    {item.title}
                    {item.quantity > 1 ? ` × ${item.quantity}` : ''}
                  </p>
                  {item.variantLabel && (
                    <p className="text-[13px] text-muted">{item.variantLabel}</p>
                  )}
                  {item.type === 'digital' && (
                    <p className="text-[13px] text-muted">
                      Ready in Account &gt; Downloads (one-time link)
                    </p>
                  )}
                </div>

                {item.type === 'digital' ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      variant="primary"
                      size="sm"
                      disabled={busyItemId === item.id || emailingItemId === item.id}
                      onClick={() => handleDigitalDownload(item)}
                    >
                      <Download className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                      {busyItemId === item.id
                        ? 'Preparing...'
                        : readyFiles.length > 0
                          ? 'Refresh links'
                          : 'Download'}
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={emailingItemId === item.id || busyItemId === item.id}
                      onClick={() => handleEmailLink(item)}
                      title="Having trouble downloading? We will email you a link valid for 10 minutes."
                    >
                      {emailedItemIds.has(item.id) ? (
                        <Check className="h-4 w-4 text-success" strokeWidth={2} aria-hidden="true" />
                      ) : (
                        <Mail className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                      )}
                      {emailingItemId === item.id
                        ? 'Sending...'
                        : emailedItemIds.has(item.id)
                          ? 'Link emailed'
                          : 'Trouble downloading? Email link'}
                    </Button>
                  </div>
                ) : (
                  <span className="text-[13px] font-bold text-ink">Preparing for dispatch</span>
                )}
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

      <div className="mt-6 flex flex-wrap gap-3">
        <Link
          href={`/account/orders/${order.id}`}
          className={buttonClasses({ variant: 'secondary' })}
        >
          View order details
        </Link>
        <Link href="/patterns" className={buttonClasses({ variant: 'ghost' })}>
          Browse more patterns
        </Link>
      </div>
    </div>
  );
}
