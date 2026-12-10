import type { Metadata } from 'next';
import Link from 'next/link';
import { Container, Section } from '@/components/layout/Container';
import { Breadcrumbs } from '@/components/ui/Breadcrumbs';
import { FabricCalculator } from '@/components/features/calculator/FabricCalculator';

export const metadata: Metadata = {
  title: 'Fabric Consumption Calculator',
  description:
    'Estimate woven meterage or knitted fabric weight, total fabric cost and cost per garment including cutting wastage.',
};

export default function CalculatorPage() {
  return (
    <>
      <div className="py-[44px] md:py-[64px]">
        <Container>
          <Breadcrumbs items={[{ label: 'Home', href: '/' }, { label: 'Calculator' }]} />

          <div className="mb-8 max-w-2xl">
            <h1 className="text-[32px] font-black leading-[1.1] tracking-[-0.03em] text-ink md:text-[40px]">
              Fabric consumption calculator
            </h1>
            <p className="mt-3 text-[15px] text-muted">
              Calculate total woven meterage or knitted kilogram requirement and fabric cost per piece before placing a fabric order.
            </p>
          </div>

          <FabricCalculator />
        </Container>
      </div>

      <Section tone="cream">
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="rounded-[6px] border border-line bg-white p-6">
            <h2 className="text-[18px] font-extrabold text-ink">Formula used</h2>
            <p className="mt-2 text-[14px] leading-relaxed text-muted">
              Total fabric = Quantity × Base consumption per piece × (1 + Wastage % / 100). Total cost = Total fabric × Rate. Cost per garment = Total cost / Quantity.
            </p>
          </div>
          <div className="rounded-[6px] border border-line bg-white p-6">
            <h2 className="text-[18px] font-extrabold text-ink">Need a marker study?</h2>
            <p className="mt-2 text-[14px] leading-relaxed text-muted">
              For exact CAD marker efficiency across your size ratio and fabric width, submit your pattern and order split through a custom job enquiry.
            </p>
            <Link
              href="/jobs/new"
              className="mt-4 inline-block text-[14px] font-bold text-gold-text hover:underline underline-offset-4"
            >
              Request a consumption study
            </Link>
          </div>
        </div>
      </Section>
    </>
  );
}
