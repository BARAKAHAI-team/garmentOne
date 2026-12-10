'use client';

import { useEffect, useRef } from 'react';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import { useAuth } from '@/context/AuthProvider';

export function AuthGate({
  title = 'Sign in required',
  description = 'Sign in with your mobile number or Google account to continue.',
  autoPrompt = true,
  children,
}: {
  title?: string;
  description?: string;
  autoPrompt?: boolean;
  children: React.ReactNode;
}) {
  const { status, openLogin } = useAuth();
  const promptedRef = useRef(false);

  useEffect(() => {
    if (autoPrompt && status === 'unauthenticated' && !promptedRef.current) {
      promptedRef.current = true;
      openLogin();
    }
  }, [autoPrompt, openLogin, status]);

  if (status === 'loading') {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }

  if (status === 'unauthenticated') {
    return (
      <div className="mx-auto max-w-lg rounded-[6px] border border-line bg-white p-8 text-center">
        <h2 className="text-[22px] font-black tracking-[-0.02em] text-ink">{title}</h2>
        <p className="mt-2 text-[14px] leading-relaxed text-muted">{description}</p>
        <div className="mt-6">
          <Button variant="primary" onClick={() => openLogin()}>
            Sign in to continue
          </Button>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
