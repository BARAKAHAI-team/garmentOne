'use client';

import { useEffect, useState } from 'react';
import { Control, FieldValues, useWatch } from 'react-hook-form';
import { shippingRequest } from '@/lib/shipping/api';

/** Shows whether Shadowfax delivers to the typed PIN code. */
export function PincodeHint<T extends FieldValues>({ control }: { control: Control<T> }) {
  const watched = useWatch({ control: control as unknown as Control<FieldValues>, name: 'pinCode' });
  const pinCode = String(watched ?? '').trim();
  const [result, setResult] = useState<{ pinCode: string; serviceable: boolean } | null>(null);

  useEffect(() => {
    if (!/^\d{6}$/.test(pinCode)) return;
    let cancelled = false;
    shippingRequest<{ serviceable: boolean }>(`/serviceability?pincode=${pinCode}`)
      .then((r) => {
        if (!cancelled) setResult({ pinCode, serviceable: r.serviceable });
      })
      .catch(() => {
        // A courier outage must not block checkout.
      });
    return () => {
      cancelled = true;
    };
  }, [pinCode]);

  if (!result || result.pinCode !== pinCode) return null;
  return (
    <p className="sm:col-span-2 text-[13px] font-medium text-muted" role="status">
      {result.serviceable
        ? `Delivery is available to ${pinCode}.`
        : `Delivery is not available to ${pinCode} yet.`}
    </p>
  );
}