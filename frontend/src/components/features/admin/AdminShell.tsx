'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Suspense } from 'react';
import {
  ArrowUpRight,
  ClipboardList,
  FileText,
  LayoutDashboard,
  Newspaper,
  Package,
  Scissors,
} from 'lucide-react';
import { Container } from '@/components/layout/Container';
import { AdminGate } from './AdminGate';
import { cn } from '@/lib/cn';

const ADMIN_NAV = [
  { href: '/admin', label: 'Overview', icon: LayoutDashboard, exact: true },
  { href: '/admin/patterns', label: 'Patterns & Files', icon: Scissors, exact: false },
  { href: '/admin/products', label: 'Products', icon: Package, exact: false },
  { href: '/admin/journal', label: 'News & Blogs', icon: Newspaper, exact: false },
  { href: '/admin/orders', label: 'Orders', icon: ClipboardList, exact: false },
  { href: '/admin/jobs', label: 'Job Orders', icon: FileText, exact: false },
];

function AdminNavLinks() {
  const pathname = usePathname();
  return (
    <nav aria-label="Admin navigation" className="flex gap-1 overflow-x-auto pb-2 lg:flex-col lg:pb-0">
      {ADMIN_NAV.map((item) => {
        const Icon = item.icon;
        const active = item.exact
          ? pathname === item.href
          : pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              'flex items-center gap-2.5 whitespace-nowrap rounded-[6px] px-3.5 py-2.5 text-[14px] font-bold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink',
              active
                ? 'border border-notice-border bg-gold-tint text-ink'
                : 'border border-transparent text-muted hover:bg-cream hover:text-ink'
            )}
          >
            <Icon className="h-4 w-4 shrink-0" strokeWidth={1.7} aria-hidden="true" />
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

export function AdminShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-[70vh] bg-cream/40 py-[36px] md:py-[48px]">
      <Container>
        <AdminGate>
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
            <aside className="lg:col-span-3">
              <div className="rounded-[6px] border border-line bg-white p-4 shadow-[var(--shadow-card)]">
                <p className="mb-3 px-2 text-[11px] font-extrabold uppercase tracking-[0.1em] text-gold-text">
                  Admin Studio
                </p>
                <Suspense fallback={<div className="h-48 rounded-[4px] bg-placeholder" />}>
                  <AdminNavLinks />
                </Suspense>

                <div className="mt-4 hidden border-t border-line pt-3 lg:block">
                  <Link
                    href="/"
                    className="inline-flex items-center gap-1.5 px-2 py-1 text-[13px] font-bold text-muted transition-colors hover:text-ink"
                  >
                    <span>View storefront</span>
                    <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.7} aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </aside>

            <div className="lg:col-span-9">
              <Suspense fallback={<div className="h-64 rounded-[6px] bg-placeholder" />}>
                {children}
              </Suspense>
            </div>
          </div>
        </AdminGate>
      </Container>
    </div>
  );
}
