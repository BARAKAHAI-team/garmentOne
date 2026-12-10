'use client';

import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { useAuth } from '@/context/AuthProvider';
import { useToast } from '@/context/ToastProvider';

const profileSchema = z.object({
  name: z.string().trim().min(2, 'Enter your full name.'),
  email: z.string().trim().email('Enter a valid email address.'),
  phone: z.string().trim().min(10, 'Enter a valid mobile number.'),
});

type ProfileValues = z.infer<typeof profileSchema>;

export default function AccountProfilePage() {
  const { user, updateProfile, logout } = useAuth();
  const { showToast } = useToast();
  const [saving, setSaving] = useState(false);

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

  const onSubmit = async (values: ProfileValues) => {
    setSaving(true);
    await new Promise((r) => setTimeout(r, 220));
    // TODO(integration): Persist profile update via PATCH /api/me
    updateProfile(values);
    setSaving(false);
    showToast('Profile updated.');
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[28px] font-black tracking-[-0.02em] text-ink">Profile</h1>
        <p className="mt-1 text-[14px] text-muted">
          Contact details used for orders, downloads and custom job enquiries.
        </p>
      </div>

      <form
        onSubmit={form.handleSubmit(onSubmit)}
        noValidate
        className="max-w-xl space-y-4 rounded-[6px] border border-line bg-white p-6"
      >
        <Input
          label="Full name"
          error={form.formState.errors.name?.message}
          {...form.register('name')}
        />
        <Input
          label="Email address"
          type="email"
          error={form.formState.errors.email?.message}
          {...form.register('email')}
        />
        <Input
          label="Phone / WhatsApp"
          error={form.formState.errors.phone?.message}
          {...form.register('phone')}
        />

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <Button type="submit" variant="primary" disabled={saving}>
            {saving ? 'Saving...' : 'Save changes'}
          </Button>
          <Button type="button" variant="danger-text" onClick={logout}>
            Sign out
          </Button>
        </div>
      </form>
    </div>
  );
}
