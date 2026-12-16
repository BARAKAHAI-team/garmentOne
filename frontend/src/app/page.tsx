import type { Metadata } from 'next';
import Link from 'next/link';
import { Container, Section } from '@/components/layout/Container';
import { buttonClasses } from '@/components/ui/Button';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { Reveal } from '@/components/ui/Reveal';
import { PatternDrawing } from '@/components/graphics/PatternDrawing';
import { HomePatternShowcase } from '@/components/features/home/HomePatternShowcase';
import { HomeShopShowcase } from '@/components/features/home/HomeShopShowcase';
import { HomeJournalShowcase } from '@/components/features/home/HomeJournalShowcase';
import { FabricCalculator } from '@/components/features/calculator/FabricCalculator';
import {
  getPatternCategories,
  getPatterns,
  getPosts,
  getProducts,
} from '@/lib/supabase/serverCatalog';

export const metadata: Metadata = {
  title: 'Garments One | Pattern Blocks, Costing and Apparel Studio',
  description:
    'Ready-to-cut graded garment patterns, woven and knit fabric calculator, custom job orders, studio apparel and trade journal.',
};

const JOB_STEPS = [
  {
    num: '1',
    title: 'Upload brief and reference files',
    detail: 'Attach tech packs, sample photos, fabric GSM and target size range.',
  },
  {
    num: '2',
    title: 'Job ID issued',
    detail: 'Receive a tracking reference linked to your account.',
  },
  {
    num: '3',
    title: 'Pattern master review',
    detail: 'Our drafting team confirms seam allowances, shrinkage and grade rules.',
  },
  {
    num: '4',
    title: 'Approve scope and delivery',
    detail: 'Finalise quotation and receive production CAD files or plotted sheets.',
  },
];

const HERO_SPECS = [
  { label: 'Files', value: 'A0/A4 PDF, AI, CDR, XLSX' },
  { label: 'Print', value: 'Optional 90 GSM brown\u2011sheet' },
  { label: 'Costing', value: 'Woven and knit costing' },
];

export default async function HomePage() {
  const [categories, allPatterns, allProducts, allPosts] = await Promise.all([
    getPatternCategories(),
    getPatterns({ sort: 'featured' }),
    getProducts({ sort: 'featured' }),
    getPosts(),
  ]);

  const featuredProducts = allProducts.slice(0, 3);
  const latestPosts = allPosts.slice(0, 3);

  return (
    <>
      {/* 1. The Cutting Table Hero — calibrated to fit cleanly within calc(100svh - 72px) above the fold */}
      <section className="relative overflow-x-clip bg-ink py-8 text-on-dark lg:flex lg:min-h-[calc(100svh-72px)] lg:items-center lg:py-8">
        <Container>
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-stretch lg:gap-6">
            <div className="flex flex-col justify-between gap-6 lg:col-span-6 lg:py-1">
              <div>
                <h1 className="font-display-hero text-on-dark">
                  <span className="animate-g1-hero-line-1 block">From pattern</span>
                  <span className="animate-g1-hero-line-2 block">to production.</span>
                </h1>

                <p className="animate-g1-hero-sub mt-4 max-w-[52ch] text-[18px] leading-[1.5] text-on-dark-muted lg:text-[19px]">
                  Ready-to-cut blocks, woven and knit consumption costing, custom grading and studio apparel in one workspace.
                </p>

                <div className="animate-g1-hero-cta mt-6 flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:gap-7">
                  <Link
                    href="/patterns"
                    className={buttonClasses({
                      variant: 'primary',
                      size: 'lg',
                      className: 'w-full sm:w-auto',
                    })}
                  >
                    Explore patterns
                  </Link>
                  <Link
                    href="/jobs/new"
                    className="inline-flex min-h-[44px] items-center text-[16px] font-medium text-on-dark underline decoration-on-dark/50 underline-offset-[6px] transition-colors duration-150 hover:decoration-gold focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-gold"
                  >
                    Submit a job order
                  </Link>
                </div>
              </div>

              <dl className="animate-g1-hero-specs grid grid-cols-1 gap-4 border-t border-on-dark-line pt-4 sm:grid-cols-3 sm:gap-6 lg:pt-5">
                {HERO_SPECS.map((spec) => (
                  <div key={spec.label}>
                    <dt className="text-[13px] text-on-dark-muted">{spec.label}</dt>
                    <dd className="mt-1 text-[14px] font-medium text-on-dark tabular-nums">
                      {spec.value}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>

            <div className="lg:col-span-6">
              <PatternDrawing />
            </div>
          </div>
        </Container>
      </section>

      {/* 2. Production Blocks Index & Featured Pattern Grid */}
      <Section tone="cream" hairline={false}>
        <HomePatternShowcase categories={categories} patterns={allPatterns} />
      </Section>

      {/* 3. Fabric Calculator Workbench (Inline header, single link inside tool panel) */}
      <Section tone="cream">
        <Reveal>
          <h2 className="font-heading-section text-ink">
            Fabric consumption and costing calculator
          </h2>
          <div className="mt-8">
            <FabricCalculator compact />
          </div>
        </Reveal>
      </Section>

      {/* 4. Custom Job Orders (Continuous cream surface, no outer box-in-box, Archivo numerals 1-4) */}
      <Section tone="cream">
        <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-12 lg:gap-12">
          <Reveal className="lg:col-span-6">
            <h2 className="font-heading-section text-ink">
              Need bespoke drafting or size grading?
            </h2>
            <p className="mt-4 max-w-[48ch] text-[16px] leading-[1.6] text-muted">
              Send your tech pack, sample measurements or reference photos. Every enquiry gets a tracked Job ID and direct review by our pattern masters.
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-6">
              <Link href="/jobs/new" className={buttonClasses({ variant: 'primary', size: 'lg' })}>
                Submit a job order
              </Link>
              <Link
                href="/account/jobs"
                className="inline-flex min-h-[44px] items-center text-[15px] font-medium text-gold-text underline underline-offset-4 transition-colors duration-150 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
              >
                Track existing job
              </Link>
            </div>
          </Reveal>

          <ol className="divide-y divide-line border-y border-line lg:col-span-6">
            {JOB_STEPS.map((item, idx) => (
              <li key={item.num}>
                <Reveal
                  delayMs={idx * 70}
                  className="group grid grid-cols-12 items-baseline gap-4 py-5 transition-colors duration-150 hover:bg-paper/60"
                >
                  <span className="font-heading-line col-span-2 text-ink tabular-nums transition-colors duration-150 group-hover:text-gold-text">
                    {item.num}
                  </span>
                  <div className="col-span-10">
                    <h3 className="text-[17px] font-semibold text-ink">{item.title}</h3>
                    <p className="mt-1 text-[15px] leading-[1.55] text-muted">{item.detail}</p>
                  </div>
                </Reveal>
              </li>
            ))}
          </ol>
        </div>
      </Section>

      {/* 5. From the Shop (Split header + white cards) */}
      <Section tone="cream">
        <Reveal>
          <SectionHeading
            title="Studio essentials and finished garments"
            description="Combed ring-spun tees, Oxford shirting, cotton kurtas and cutting-room workwear."
            actionLabel="View all products"
            actionHref="/shop"
          />
        </Reveal>

        <div className="mt-10">
          <HomeShopShowcase initialProducts={featuredProducts} />
        </div>
      </Section>

      {/* 6. Industry Journal (No separate visible header; editorial lead layout) */}
      <Section tone="cream">
        <h2 className="sr-only">Industry journal</h2>
        <HomeJournalShowcase initialPosts={latestPosts} />
      </Section>
    </>
  );
}
