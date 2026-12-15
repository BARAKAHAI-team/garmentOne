'use client';

import Link from 'next/link';
import { Button, buttonClasses } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import { useAuth } from '@/context/AuthProvider';

export function AdminGate({ children }: { children: React.ReactNode }) {
  const { user, status, isAdmin, openLogin, logout } = useAuth();

  if (status === 'loading') {
    return (
      <div className="space-y-4 py-8">
        <Skeleton className="h-9 w-64" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }

  if (status === 'unauthenticated') {
    return (
      <div className="mx-auto my-8 max-w-lg rounded-[6px] border border-line bg-white p-8 text-center shadow-[var(--shadow-card)]">
        <h1 className="text-[24px] font-black tracking-[-0.02em] text-ink">Admin sign in</h1>
        <p className="mt-2 text-[14px] text-muted">
          Sign in with your administrator Google account to manage patterns, products, news posts, orders and jobs.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <Button variant="primary" onClick={() => openLogin()}>
            Sign in
          </Button>
          <Link href="/" className={buttonClasses({ variant: 'secondary' })}>
            Back to store
          </Link>
        </div>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="mx-auto my-8 max-w-lg rounded-[6px] border border-line bg-white p-8 text-center shadow-[var(--shadow-card)]">
        <h1 className="text-[24px] font-black tracking-[-0.02em] text-ink">
          Admin access required
        </h1>
        <p className="mt-2 text-[14px] text-muted">
          Signed in as <strong className="text-ink">{user?.email || user?.phone}</strong>. This area is restricted to administrators.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link href="/" className={buttonClasses({ variant: 'primary' })}>
            Return to storefront
          </Link>
          <Button variant="secondary" onClick={logout}>
            Sign out
          </Button>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
