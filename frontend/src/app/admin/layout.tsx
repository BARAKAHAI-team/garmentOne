import { Suspense, type ReactNode } from 'react';
import Guard from '@/components/admin/guard';
import { Loading } from '@/components/ui/feedback';
import './admin.css';

export const metadata = { title: 'Admin', robots: { index: false, follow: false } };

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<Loading />}>
      <Guard>{children}</Guard>
    </Suspense>
  );
}
