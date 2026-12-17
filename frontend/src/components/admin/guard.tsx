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
        <h1>Administration</h1>
        <Alert message={error} />
        <p className="muted">
          {token
            ? 'This account does not have administrator access.'
            : 'Sign in with an administrator account to continue.'}
        </p>
        {token ? (
          <Button onClick={signOut}>Sign out</Button>
        ) : (
          <Button asChild>
            <Link href={'/sign-in?next=' + encodeURIComponent(path)}>Sign in</Link>
          </Button>
        )}
        <Link className="text-link" href="/">
          Back to home
        </Link>
      </div>
    );
  return <div className="shell studio">{children}</div>;
}
