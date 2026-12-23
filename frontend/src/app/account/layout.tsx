import type { Metadata } from 'next';
import { AccountShell } from '@/components/features/account/AccountShell';

export const metadata: Metadata = {
  title: 'Account',
  description:
    'Manage your Garment One Private Limited – R&D profile, orders, downloads, wishlist, addresses and job enquiries.',
};

export default function AccountLayout({ children }: { children: React.ReactNode }) {
  return <AccountShell>{children}</AccountShell>;
}
