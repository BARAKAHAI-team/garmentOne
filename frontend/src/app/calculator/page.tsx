import type { Metadata } from 'next';
import Link from 'next/link';
import { Container } from '@/components/layout/Container';
import { Breadcrumbs } from '@/components/ui/Breadcrumbs';
import { FabricCalculator } from '@/components/features/calculator/FabricCalculator';

export const metadata: Metadata = {
  title: 'Fabric Consumption Calculator',
  description:
    'Estimate woven meterage or knitted fabric weight, total fabric cost and cost per garment including cutting wastage.',
};

export default function CalculatorPage() {
  return (
    <div className="bg-cream py-12 md:py-16">
      <Container>
        <Breadcrumbs items={[{ label: 'Home', href: '/' }, { label: 'Calculator' }]} />

        <div className="mb-8 max-w-2xl">
          <h1 className="font-heading-section text-[clamp(2rem,1.4rem+1.6vw,3rem)] text-ink">
            Fabric consumption calculator
          </h1>
          <p className="mt-3 text-[15px] text-muted">
            Calculate total woven meterage or knitted kilogram requirement and fabric cost per piece before placing a fabric order.
          </p>
        </div>

        <FabricCalculator />

        <div className="mt-14 grid grid-cols-1 gap-8 border-t border-line pt-10 md:grid-cols-2">
          <div>
            <h2 className="text-[18px] font-semibold text-ink">Formula used</h2>
            <p className="mt-2 text-[14px] leading-relaxed text-muted">
              Total fabric = Quantity × Base consumption per piece × (1 + Wastage % / 100). Total cost = Total fabric × Rate. Cost per garment = Total cost / Quantity.
            </p>
          </div>
          <div>
            <h2 className="text-[18px] font-semibold text-ink">Need a marker study?</h2>
            <p className="mt-2 text-[14px] leading-relaxed text-muted">
              For exact CAD marker efficiency across your size ratio and fabric width, submit your pattern and order split through a custom job enquiry.
            </p>
            <Link
              href="/jobs/new"
              className="mt-3 inline-block text-[14px] font-medium text-gold-text underline underline-offset-4 hover:text-ink"
            >
              Request a consumption study
            </Link>
          </div>
        </div>
      </Container>
    </div>
  );
}
