import type { Metadata } from 'next';
import { Container } from '@/components/layout/Container';
import { Breadcrumbs } from '@/components/ui/Breadcrumbs';
import { BagClient } from '@/components/features/bag/BagClient';

export const metadata: Metadata = {
  title: 'Shopping Bag',
  description: 'Review your digital patterns and clothing items before checkout.',
};

export default function BagPage() {
  return (
    <div className="py-[44px] md:py-[64px]">
      <Container>
        <Breadcrumbs items={[{ label: 'Home', href: '/' }, { label: 'Bag' }]} />
        <h1 className="mb-8 text-[32px] font-black leading-[1.1] tracking-[-0.03em] text-ink md:text-[40px]">
          Shopping bag
        </h1>
        <BagClient />
      </Container>
    </div>
  );
}
