import type { Metadata } from 'next';
import { Container } from '@/components/layout/Container';
import { Breadcrumbs } from '@/components/ui/Breadcrumbs';
import CheckoutClient from '@/components/features/bag/CheckoutClient';

export const metadata: Metadata = {
  title: 'Checkout',
  description: 'Confirm contact, delivery address and payment for your Garment One Private Limited – R&D order.',
};

export default function CheckoutPage() {
  return (
    <div className="py-[44px] md:py-[64px]">
      <Container>
        <Breadcrumbs
          items={[
            { label: 'Home', href: '/' },
            { label: 'Bag', href: '/bag' },
            { label: 'Checkout' },
          ]}
        />
        <h1 className="mb-8 text-[32px] font-black leading-[1.1] tracking-[-0.03em] text-ink md:text-[40px]">
          Checkout
        </h1>
        <CheckoutClient />
      </Container>
    </div>
  );
}
