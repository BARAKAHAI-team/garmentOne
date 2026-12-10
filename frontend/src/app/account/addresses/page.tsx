'use client';

import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Skeleton } from '@/components/ui/Skeleton';
import { EmptyState, ErrorState } from '@/components/ui/StateViews';
import { useToast } from '@/context/ToastProvider';
import {
  deleteAddress,
  getMyAddresses,
  saveAddress,
  setDefaultAddress,
} from '@/lib/data';
import type { Address } from '@/types';

const addressSchema = z.object({
  fullName: z.string().trim().min(2, 'Recipient name is required.'),
  phone: z.string().trim().min(10, 'Phone number is required.'),
  line1: z.string().trim().min(4, 'Address line 1 is required.'),
  line2: z.string().trim().optional(),
  city: z.string().trim().min(2, 'City is required.'),
  state: z.string().trim().min(2, 'State is required.'),
  pinCode: z.string().trim().regex(/^\d{6}$/, 'Enter a valid 6-digit PIN code.'),
  isDefault: z.boolean().optional(),
});

type AddressFormValues = z.infer<typeof addressSchema>;

export default function AccountAddressesPage() {
  const { showToast } = useToast();
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Address | null>(null);
  const [saving, setSaving] = useState(false);
  const [retryToken, setRetryToken] = useState(0);

  const form = useForm<AddressFormValues>({
    resolver: zodResolver(addressSchema),
    defaultValues: {
      fullName: '',
      phone: '',
      line1: '',
      line2: '',
      city: '',
      state: '',
      pinCode: '',
      isDefault: false,
    },
  });

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const list = await getMyAddresses();
        if (!cancelled) setAddresses(list);
      } catch {
        if (!cancelled) setError('Could not load addresses.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [retryToken]);

  const openNewModal = () => {
    setEditing(null);
    form.reset({
      fullName: '',
      phone: '',
      line1: '',
      line2: '',
      city: '',
      state: '',
      pinCode: '',
      isDefault: addresses.length === 0,
    });
    setModalOpen(true);
  };

  const openEditModal = (addr: Address) => {
    setEditing(addr);
    form.reset({
      fullName: addr.fullName,
      phone: addr.phone,
      line1: addr.line1,
      line2: addr.line2 ?? '',
      city: addr.city,
      state: addr.state,
      pinCode: addr.pinCode,
      isDefault: Boolean(addr.isDefault),
    });
    setModalOpen(true);
  };

  const onSubmit = async (values: AddressFormValues) => {
    setSaving(true);
    try {
      const updated = await saveAddress({
        id: editing?.id,
        fullName: values.fullName,
        phone: values.phone,
        line1: values.line1,
        line2: values.line2,
        city: values.city,
        state: values.state,
        pinCode: values.pinCode,
        isDefault: values.isDefault,
      });
      setAddresses(updated);
      setModalOpen(false);
      showToast(editing ? 'Address updated.' : 'Address added.');
    } catch {
      showToast('Could not save address.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    const updated = await deleteAddress(id);
    setAddresses(updated);
    showToast('Address removed.');
  };

  const handleSetDefault = async (id: string) => {
    const updated = await setDefaultAddress(id);
    setAddresses(updated);
    showToast('Default delivery address updated.');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-black tracking-[-0.02em] text-ink">Addresses</h1>
          <p className="mt-1 text-[14px] text-muted">
            Delivery addresses for garments and printed brown-sheet patterns.
          </p>
        </div>
        <Button variant="primary" size="sm" onClick={openNewModal}>
          Add address
        </Button>
      </div>

      {error ? (
        <ErrorState message={error} onRetry={() => setRetryToken((t) => t + 1)} />
      ) : loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Skeleton className="h-36 w-full" />
          <Skeleton className="h-36 w-full" />
        </div>
      ) : addresses.length === 0 ? (
        <EmptyState
          title="No saved addresses"
          description="Add a shipping address for faster checkout."
          actionLabel="Add address"
          onAction={openNewModal}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {addresses.map((addr) => (
            <div
              key={addr.id}
              className="flex flex-col justify-between rounded-[6px] border border-line bg-white p-5"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[15px] font-extrabold text-ink">{addr.fullName}</p>
                  {addr.isDefault && (
                    <span className="text-[12px] font-bold text-gold-text">Default</span>
                  )}
                </div>
                <p className="mt-1 text-[14px] leading-relaxed text-muted">
                  {addr.line1}
                  {addr.line2 ? `, ${addr.line2}` : ''}
                  <br />
                  {addr.city}, {addr.state} — {addr.pinCode}
                  <br />
                  {addr.phone}
                </p>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-line pt-3 text-[13px]">
                <button
                  type="button"
                  onClick={() => openEditModal(addr)}
                  className="font-bold text-ink hover:underline underline-offset-4 cursor-pointer"
                >
                  Edit
                </button>
                {!addr.isDefault && (
                  <button
                    type="button"
                    onClick={() => handleSetDefault(addr.id)}
                    className="font-bold text-gold-text hover:underline underline-offset-4 cursor-pointer"
                  >
                    Set default
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleDelete(addr.id)}
                  className="ml-auto font-medium text-error hover:underline underline-offset-4 cursor-pointer"
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        onOpenChange={setModalOpen}
        title={editing ? 'Edit address' : 'Add delivery address'}
        maxWidthClassName="max-w-[540px]"
      >
        <form onSubmit={form.handleSubmit(onSubmit)} noValidate className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="Recipient name"
              error={form.formState.errors.fullName?.message}
              {...form.register('fullName')}
            />
            <Input
              label="Phone number"
              error={form.formState.errors.phone?.message}
              {...form.register('phone')}
            />
          </div>
          <Input
            label="Address line 1"
            error={form.formState.errors.line1?.message}
            {...form.register('line1')}
          />
          <Input
            label="Address line 2 (optional)"
            {...form.register('line2')}
          />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Input
              label="City"
              error={form.formState.errors.city?.message}
              {...form.register('city')}
            />
            <Input
              label="State"
              error={form.formState.errors.state?.message}
              {...form.register('state')}
            />
            <Input
              label="PIN code"
              maxLength={6}
              inputMode="numeric"
              error={form.formState.errors.pinCode?.message}
              {...form.register('pinCode')}
            />
          </div>
          <label className="flex cursor-pointer items-center gap-2 text-[14px] font-medium text-ink">
            <input
              type="checkbox"
              className="h-4 w-4 accent-ink"
              {...form.register('isDefault')}
            />
            Set as default delivery address
          </label>
          <div className="flex justify-end gap-3 pt-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={saving}>
              {saving ? 'Saving...' : 'Save address'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
