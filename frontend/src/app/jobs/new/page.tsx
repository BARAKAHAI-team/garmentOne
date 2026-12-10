import type { Metadata } from 'next';
import { Container } from '@/components/layout/Container';
import { Breadcrumbs } from '@/components/ui/Breadcrumbs';
import { JobOrderFormClient } from '@/components/features/jobs/JobOrderFormClient';

export const metadata: Metadata = {
  title: 'Custom Job Orders',
  description:
    'Upload tech packs, sketches and size charts to request pattern making, grading or fabric consumption studies.',
};

export default function NewJobOrderPage() {
  return (
    <div className="py-[44px] md:py-[64px]">
      <Container>
        <Breadcrumbs items={[{ label: 'Home', href: '/' }, { label: 'Custom Job Orders' }]} />

        <div className="mb-8 max-w-2xl">
          <h1 className="text-[32px] font-black leading-[1.1] tracking-[-0.03em] text-ink md:text-[40px]">
            Custom job orders
          </h1>
          <p className="mt-3 text-[15px] text-muted">
            Upload tech packs, sketches and size charts to get a quote for pattern making, grading or consumption analysis.
          </p>
        </div>

        <JobOrderFormClient />
      </Container>
    </div>
  );
}
