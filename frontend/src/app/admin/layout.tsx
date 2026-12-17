import { Suspense, type ReactNode } from 'react';
import './admin.css';
export const metadata = { title: 'Journal admin', robots: { index: false, follow: false } };
export default function AdminLayout({ children }: { children: ReactNode }) {
  return <Suspense>{children}</Suspense>;
}
