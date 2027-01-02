'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Download, MapPin, Package, ShieldCheck, User as UserIcon } from 'lucide-react';
import { Button, buttonClasses } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { useAuth } from '@/context/AuthProvider';
import { useToast } from '@/context/ToastProvider';
import { getMyAddresses, getMyEntitlements, getMyOrders } from '@/lib/data';
import type { Address } from '@/types';

const profileSchema = z.object({
  name: z.string().trim().min(2, 'Enter your full name.'),
  email: z
    .string()
    .trim()
    .refine(
      (v) => v === '' || /^\S+@\S+\.\S+$/.test(v),
      'Enter a valid email address.'
    ),
  phone: z
    .string()
    .trim()
    .refine(
      (v) => v === '' || v.replace(/\D/g, '').length >= 10,
      'Enter a valid 10-digit mobile number.'
    ),
});

type ProfileValues = z.infer<typeof profileSchema>;

export default function AccountProfilePage() {
  const { user, isAdmin, updateProfile, logout } = useAuth();
  const { showToast } = useToast();
  const [saving, setSaving] = useState(false);
  const [defaultAddress, setDefaultAddress] = useState<Address | null>(null);
  const [orderCount, setOrderCount] = useState<number>(0);
  const [downloadCount, setDownloadCount] = useState<number>(0);
  const [summaryLoaded, setSummaryLoaded] = useState(false);

  const form = useForm<ProfileValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      name: user?.name ?? '',
      email: user?.email ?? '',
      phone: user?.phone ?? '',
    },
  });

  useEffect(() => {
    if (!user) return;
    form.reset({
      name: user.name,
      email: user.email,
      phone: user.phone,
    });
  }, [user, form]);

  useEffect(() => {
    if (!user) return;
    let active = true;
    Promise.all([getMyAddresses(), getMyOrders(), getMyEntitlements()])
      .then(([addrs, orders, entitlements]) => {
        if (!active) return;
        const def = addrs.find((a) => a.isDefault) ?? addrs[0] ?? null;
        setDefaultAddress(def);
        setOrderCount(orders.length);
        setDownloadCount(entitlements.length);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setSummaryLoaded(true);
      });
    return () => {
      active = false;
    };
  }, [user]);

  const onSubmit = async (values: ProfileValues) => {
    setSaving(true);
    try {
      await updateProfile(values);
      showToast('Profile saved to your account.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not update profile.');
    } finally {
      setSaving(false);
    }
  };

  const isGoogle = user?.provider === 'google';
  const initials = (user?.name ?? 'G')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('');

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[28px] font-black tracking-[-0.02em] text-ink">Profile</h1>
        <p className="mt-1 text-[14px] text-muted">
          Manage your identity, contact details and saved delivery preferences.
        </p>
      </div>

      {/* Identity overview card */}
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-[6px] border border-line bg-white p-6">
        <div className="flex items-center gap-4">
          {user?.avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={user.avatarUrl}
              alt={user.name}
              referrerPolicy="no-referrer"
              className="h-14 w-14 rounded-full border border-line object-cover"
            />
          ) : (
            <div className="flex h-14 w-14 items-center justify-center rounded-full border border-line bg-cream text-[18px] font-bold text-ink">
              {initials || <UserIcon className="h-6 w-6 text-ink" strokeWidth={1.5} />}
            </div>
          )}

          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-[18px] font-extrabold text-ink">{user?.name}</h2>
              {isAdmin && (
                <span className="inline-flex items-center gap-1 rounded-[4px] border border-gold-text/30 bg-gold-tint px-2 py-0.5 text-[12px] font-semibold text-gold-text">
                  <ShieldCheck className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />
                  Admin
                </span>
              )}
            </div>
            <p className="mt-0.5 text-[14px] text-muted">{user?.email || user?.phone}</p>
            <p className="mt-1 text-[12px] text-muted">
              Signed in via {isGoogle ? 'Google account' : 'Phone OTP'}
            </p>
          </div>
        </div>

        <Button type="button" variant="danger-text" onClick={logout}>
          Sign out
        </Button>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Editable contact details */}
        <form
          onSubmit={form.handleSubmit(onSubmit)}
          noValidate
          className="space-y-4 rounded-[6px] border border-line bg-white p-6 lg:col-span-7"
        >
          <div>
            <h2 className="text-[17px] font-extrabold text-ink">Contact details</h2>
            <p className="mt-0.5 text-[13px] text-muted">
              Pre-filled automatically during checkout and custom pattern job requests.
            </p>
          </div>

          <Input
            label="Full name"
            error={form.formState.errors.name?.message}
            {...form.register('name')}
          />
          <Input
            label="Email address"
            type="email"
            disabled={isGoogle}
            placeholder={isGoogle ? undefined : 'Add email for receipts & download links'}
            helperText={
              isGoogle
                ? 'Email is linked to your Google sign-in.'
                : 'Optional — auto-filled when you submit a custom job or order.'
            }
            error={form.formState.errors.email?.message}
            {...form.register('email')}
          />
          <Input
            label="Phone / WhatsApp"
            placeholder="10-digit Indian mobile number"
            error={form.formState.errors.phone?.message}
            {...form.register('phone')}
          />

          <div className="pt-2">
            <Button type="submit" variant="primary" disabled={saving}>
              {saving ? 'Saving...' : 'Save profile'}
            </Button>
          </div>
        </form>

        {/* Account quick summary cards */}
        <div className="space-y-4 lg:col-span-5">
          <div className="rounded-[6px] border border-line bg-white p-5">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2 text-[15px] font-extrabold text-ink">
                <MapPin className="h-4 w-4 text-ink" strokeWidth={1.6} aria-hidden="true" />
                Default delivery address
              </div>
              <Link
                href="/account/addresses"
                className="text-[13px] font-medium text-gold-text underline underline-offset-4 hover:text-ink"
              >
                Manage
              </Link>
            </div>

            {!summaryLoaded ? (
              <p className="mt-3 text-[13px] text-muted">Loading...</p>
            ) : defaultAddress ? (
              <div className="mt-3 text-[13px] text-muted">
                <p className="font-semibold text-ink tabular-nums">
                  {defaultAddress.fullName}, {defaultAddress.phone}
                </p>
                <p className="mt-1">
                  {defaultAddress.line1}
                  {defaultAddress.line2 ? `, ${defaultAddress.line2}` : ''},{' '}
                  {defaultAddress.city}, {defaultAddress.state} — {defaultAddress.pinCode}
                </p>
              </div>
            ) : (
              <div className="mt-3">
                <p className="text-[13px] text-muted">
                  No delivery address saved yet.
                </p>
                <Link
                  href="/account/addresses"
                  className={buttonClasses({ variant: 'secondary', size: 'sm', className: 'mt-3' })}
                >
                  Add delivery address
                </Link>
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <Link
              href="/account/orders"
              className="rounded-[6px] border border-line bg-white p-4 transition-colors duration-150 hover:border-ink"
            >
              <div className="flex items-center gap-2 text-[13px] font-semibold text-muted">
                <Package className="h-4 w-4 text-ink" strokeWidth={1.6} aria-hidden="true" />
                Orders
              </div>
              <p className="mt-2 text-[22px] font-black text-ink tabular-nums">
                {summaryLoaded ? orderCount : '—'}
              </p>
            </Link>

            <Link
              href="/account/downloads"
              className="rounded-[6px] border border-line bg-white p-4 transition-colors duration-150 hover:border-ink"
            >
              <div className="flex items-center gap-2 text-[13px] font-semibold text-muted">
                <Download className="h-4 w-4 text-ink" strokeWidth={1.6} aria-hidden="true" />
                Downloads
              </div>
              <p className="mt-2 text-[22px] font-black text-ink tabular-nums">
                {summaryLoaded ? downloadCount : '—'}
              </p>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
