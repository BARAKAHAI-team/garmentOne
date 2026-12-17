'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { useSession } from '@/components/session';
import { Button } from '@/components/ui/button';
import { Alert, Loading } from '@/components/ui/feedback';

export default function Guard({ children }: { children: ReactNode }) {
  const path = usePathname();
  const { token, profile, loading, error, signOut } = useSession();
  if (loading) return <Loading />;
  if (!token || !profile || profile.role !== 'admin')
    return (
      <div className="auth-card stack panel">
        <h2>Journal admin</h2>
        <Alert message={error} />
        <p className="muted">
          {token
            ? 'This account does not have administrator access.'
            : 'Sign in with an administrator account to manage the journal.'}
        </p>
        {token ? (
          <Button onClick={signOut}>Sign out</Button>
        ) : (
          <Button asChild>
            <Link href={'/sign-in?next=' + encodeURIComponent(path)}>Sign in</Link>
          </Button>
        )}
        <Link className="text-link" href="/journal">
          Back to journal
        </Link>
      </div>
    );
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
    <div className="shell studio">
      <div className="studio-top">
        <b>Journal admin</b>
        <small>{profile.name || 'Administrator'}</small>
      </div>
      <nav aria-label="Journal management" className="studio-nav">
        {sections.map(([route, name]) => (
          <Link key={name} href={base + route} aria-current={active === route ? 'page' : undefined}>
            {name}
          </Link>
        ))}
      </nav>
      {children}
    </div>
  );
}
