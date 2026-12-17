'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ChevronRight } from 'lucide-react';
import { useSession } from '@/components/session';

export default function JournalAdminLayout({ children }: { children: ReactNode }) {
  const path = usePathname();
  const { profile } = useSession();
  const base = '/admin/journal';
  const sections = [
    ['', 'Articles'],
    ['/comments', 'Comments'],
    ['/media', 'Media'],
    ['/topics', 'Categories & tags'],
    ['/rates', 'Market rates'],
  ];
  const active = sections.slice(1).find(([url]) => path === base + url)?.[0] ?? '';
  return (
    <>
      <div className="studio-top">
        <nav aria-label="Breadcrumb" className="flex items-center gap-3">
          <Link href="/admin" className="text-link">
            Admin
          </Link>
          <ChevronRight size={16} aria-hidden />
          <b>Journal</b>
        </nav>
        <small>{profile?.name || 'Administrator'}</small>
      </div>
      <nav aria-label="Journal management" className="studio-nav">
        {sections.map(([route, name]) => (
          <Link key={name} href={base + route} aria-current={active === route ? 'page' : undefined}>
            {name}
          </Link>
        ))}
      </nav>
      {children}
    </>
  );
}
