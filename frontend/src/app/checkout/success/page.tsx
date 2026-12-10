import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Container } from '@/components/layout/Container';
import { Skeleton } from '@/components/ui/Skeleton';
import { CheckoutSuccessClient } from '@/components/features/bag/CheckoutSuccessClient';

export const metadata: Metadata = {
  title: 'Order Confirmed',
  description: 'Order confirmation and digital file download access.',
};

export default function CheckoutSuccessPage() {
  return (
    <div className="py-[44px] md:py-[64px]">
      <Container>
        <Suspense fallback={<Skeleton className="mx-auto h-64 max-w-2xl" />}>
          <CheckoutSuccessClient />
        </Suspense>
      </Container>
    </div>
  );
}
