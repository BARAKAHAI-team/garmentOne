'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { shippingRequest } from '@/lib/shipping/api';

export function ShadowfaxPanel({ orderId }: { orderId: string }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [labelUrl, setLabelUrl] = useState('');

  const run = async (action: () => Promise<string>) => {
    setBusy(true);
    setMessage('');
    try {
      setMessage(await action());
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Request failed.');
    } finally {
      setBusy(false);
    }
  };

  const path = `/admin/orders/${orderId}`;

  const actions: Array<[string, () => Promise<string>]> = [
    [
      'Create shipment',
      async () => {
        const s = await shippingRequest<{ tracking_number: string }>(`${path}/shipment`, 'POST');
        return `Shipment created. AWB ${s.tracking_number}`;
      },
    ],
    [
      'Get label',
      async () => {
        const r = await shippingRequest<{ labelUrl: string }>(`${path}/label`, 'POST');
        setLabelUrl(r.labelUrl);
        return 'Label is ready.';
      },
    ],
    [
      'Refresh tracking',
      async () => {
        const r = await shippingRequest<{ shipment: { sfx_status_display: string | null } }>(
          `${path}/track`,
          'POST'
        );
        return `Status: ${r.shipment.sfx_status_display ?? 'Unknown'}`;
      },
    ],
    [
      'Cancel shipment',
      async () => {
        const r = await shippingRequest<{ message?: string }>(`${path}/cancel`, 'POST');
        return r.message ?? 'Cancellation requested.';
      },
    ],
    [
      'Book return',
      async () => {
        const r = await shippingRequest<{ awb_number: string }>(`${path}/return`, 'POST', {
          reason: 'Customer return',
        });
        return `Return booked. AWB ${r.awb_number}`;
      },
    ],
  ];

  return (
    <div className="space-y-2 rounded-[10px] border border-line bg-cream p-3">
      <p className="text-[13px] font-semibold text-ink">Shadowfax</p>
      <div className="flex flex-wrap gap-2">
        {actions.map(([label, action]) => (
          <Button
            key={label}
            type="button"
            variant="secondary"
            size="sm"
            disabled={busy}
            onClick={() => run(action)}
          >
            {label}
          </Button>
        ))}
      </div>
      {message && <p className="text-[13px] text-muted">{message}</p>}
      {labelUrl && (
        <a
          href={labelUrl}
          target="_blank"
          rel="noreferrer"
          className="text-[13px] font-medium text-gold-text underline"
        >
          Open shipping label (PDF)
        </a>
      )}
    </div>
  );
}