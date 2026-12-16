'use client';

import { Suspense } from 'react';
import dynamic from 'next/dynamic';
import { ToastProvider } from '@/context/ToastProvider';
import { AuthProvider } from '@/context/AuthProvider';
import { BagProvider } from '@/context/BagProvider';
import { WishlistProvider } from '@/context/WishlistProvider';

const LoginModal = dynamic(
  () => import('@/components/features/auth/LoginModal').then((m) => m.LoginModal)
);

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <ToastProvider>
      <AuthProvider>
        <BagProvider>
          <WishlistProvider>
            {children}
            <Suspense fallback={null}>
              <LoginModal />
            </Suspense>
          </WishlistProvider>
        </BagProvider>
      </AuthProvider>
    </ToastProvider>
  );
}
