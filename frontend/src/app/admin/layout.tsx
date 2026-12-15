import type { Metadata } from 'next';
import { AdminShell } from '@/components/features/admin/AdminShell';

export const metadata: Metadata = {
  title: 'Admin Dashboard',
  description: 'Manage patterns, design files, clothing products, news posts, orders and job enquiries.',
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <AdminShell>{children}</AdminShell>;
}
