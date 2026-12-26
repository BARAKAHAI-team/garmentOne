import type { Metadata } from 'next';
import { Container } from '@/components/layout/Container';
import { Breadcrumbs } from '@/components/ui/Breadcrumbs';
import { JobOrderFormClient } from '@/components/features/jobs/JobOrderFormClient';

export const metadata: Metadata = {
  title: 'Custom Job Orders',
  description:
    'Upload tech packs, sketches and size charts to request pattern making, garment design or fabric consumption studies.',
};

export default function NewJobOrderPage() {
  return (
    <div className="bg-cream py-12 md:py-16">
      <Container>
        <Breadcrumbs items={[{ label: 'Home', href: '/' }, { label: 'Custom Job Orders' }]} />

        <div className="mb-8 max-w-2xl">
          <h1 className="font-heading-section text-[clamp(2rem,1.4rem+1.6vw,3rem)] text-ink">
            Custom job orders
          </h1>
          <p className="mt-3 text-[15px] text-muted">
            Upload tech packs, sketches and size charts to get a quote for pattern making, garment design or consumption analysis.
          </p>
        </div>

        <JobOrderFormClient />
      </Container>
    </div>
  );
}
