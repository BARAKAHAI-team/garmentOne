import type { Metadata } from 'next';
import Link from 'next/link';
import { Container, Section } from '@/components/layout/Container';
import { buttonClasses } from '@/components/ui/Button';
import { SectionHeading } from '@/components/ui/SectionHeading';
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

const PLATFORM_AREAS = [
  {
    title: 'Patterns and digital kits',
    description: 'Download graded A0 and A4 blocks, AI and CDR vectors and Excel measurement specs.',
    linkLabel: 'Explore downloads',
    href: '/patterns',
  },
  {
    title: 'Fabric calculator',
    description: 'Estimate woven meterage or knitted weight and per-garment fabric cost.',
    linkLabel: 'Open calculator',
    href: '/calculator',
  },
  {
    title: 'Custom job orders',
    description: 'Upload tech packs, sketches and size charts for pattern making or grading.',
    linkLabel: 'Submit an enquiry',
    href: '/jobs/new',
  },
  {
    title: 'Clothing store',
    description: 'Order studio workwear, combed jersey tees and woven shirting.',
    linkLabel: 'Shop collection',
    href: '/shop',
  },
];

const JOB_STEPS = [
  {
    step: 'Step 1',
    title: 'Upload brief and reference files',
    detail: 'Attach tech packs, sample photos, fabric GSM and target size range.',
  },
  {
    step: 'Step 2',
    title: 'Job ID issued',
    detail: 'Receive a tracking reference linked to your account.',
  },
  {
    step: 'Step 3',
    title: 'Pattern master review',
    detail: 'Our drafting team confirms seam allowances, shrinkage and grade rules.',
  },
  {
    step: 'Step 4',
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
      {/* 1. The Cutting Table Hero */}
      <section className="relative overflow-x-clip bg-ink pt-[56px] pb-[64px] text-on-dark md:pt-[96px] md:pb-[72px]">
        {/* Cutting-mat grid strictly behind the right drawing column */}
        <div
          aria-hidden="true"
          className="bg-cutting-mat-hero pointer-events-none absolute inset-y-0 right-0 hidden w-[56%] lg:block"
        />

        <Container className="relative">
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-stretch lg:gap-6">
            <div className="flex flex-col justify-between lg:col-span-6">
              <div>
                <h1 className="font-display-hero text-on-dark">
                  <span className="animate-g1-hero-line-1 block">From pattern</span>
                  <span className="animate-g1-hero-line-2 block">to production.</span>
                </h1>

                <p className="mt-6 max-w-[52ch] text-[19px] leading-[1.5] text-on-dark-muted">
                  Ready-to-cut blocks, woven and knit consumption costing, custom grading and studio apparel in one workspace.
                </p>

                <div className="mt-8 flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:gap-7">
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

              <dl className="mt-12 grid grid-cols-1 gap-5 border-t border-on-dark-line pt-6 sm:grid-cols-3 sm:gap-6 lg:mt-16">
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

            {/* Drawing fills right column height and bleeds right past viewport edge */}
            <div className="lg:col-span-6">
              <PatternDrawing />
            </div>
          </div>
        </Container>
      </section>

      {/* 2. Platform Workspace Overview */}
      <Section tone="white">
        <SectionHeading
          title="Built for sample rooms and production lines"
          description="Four practical tools for pattern makers, merchandisers, tailors and apparel teams."
        />

        <div className="mt-10 grid grid-cols-1 divide-y divide-line border-y border-line lg:grid-cols-4 lg:divide-x lg:divide-y-0">
          {PLATFORM_AREAS.map((area) => (
            <div
              key={area.href}
              className="flex flex-col justify-between py-6 lg:px-6 lg:first:pl-0 lg:last:pr-0"
            >
              <div>
                <h3 className="text-[22px] font-semibold leading-[1.25] tracking-[-0.01em] text-ink">
                  {area.title}
                </h3>
                <p className="mt-2.5 text-[15px] leading-[1.6] text-muted">
                  {area.description}
                </p>
              </div>
              <div className="mt-5">
                <Link
                  href={area.href}
                  className="inline-flex min-h-[44px] items-center text-[15px] font-medium text-gold-text underline underline-offset-4 transition-colors duration-150 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
                >
                  {area.linkLabel}
                </Link>
              </div>
            </div>
          ))}
        </div>
      </Section>

      {/* 3. Production Blocks Index & Featured Pattern Grid */}
      <Section tone="cream">
        <HomePatternShowcase categories={categories} patterns={allPatterns} />
      </Section>

      {/* 4. Fabric Calculator Workbench */}
      <Section tone="white">
        <SectionHeading
          title="Fabric consumption and costing calculator"
          description="Adjust order quantity, per-piece consumption, cutting wastage and fabric rate to preview net and wastage yardage."
          actionLabel="Open full calculator"
          actionHref="/calculator"
        />

        <div className="mt-10">
          <FabricCalculator compact />
        </div>
      </Section>

      {/* 5. Custom Job Orders */}
      <Section tone="cream">
        <div className="rounded-[10px] border border-line bg-paper p-6 md:p-10">
          <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-12 lg:gap-12">
            <div className="lg:col-span-5">
              <h2 className="font-heading-section text-ink">
                Need bespoke drafting or size grading?
              </h2>
              <p className="mt-4 text-[16px] leading-[1.6] text-muted">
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
            </div>

            <ol className="divide-y divide-line border-y border-line lg:col-span-7">
              {JOB_STEPS.map((item) => (
                <li
                  key={item.step}
                  className="grid grid-cols-1 gap-2 py-4 sm:grid-cols-12 sm:gap-4"
                >
                  <span className="text-[14px] font-medium text-gold-text tabular-nums sm:col-span-3">
                    {item.step}
                  </span>
                  <div className="sm:col-span-9">
                    <h3 className="text-[17px] font-semibold text-ink">{item.title}</h3>
                    <p className="mt-1 text-[15px] leading-[1.55] text-muted">{item.detail}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </Section>

      {/* 6. From the Shop */}
      <Section tone="white">
        <SectionHeading
          title="Studio essentials and finished garments"
          description="Combed ring-spun tees, Oxford shirting, cotton kurtas and cutting-room workwear."
          actionLabel="View all products"
          actionHref="/shop"
        />

        <div className="mt-10">
          <HomeShopShowcase initialProducts={featuredProducts} />
        </div>
      </Section>

      {/* 7. Industry Journal */}
      <Section tone="cream">
        <SectionHeading
          title="Pattern room and production insights"
          description="Marker efficiency studies, shrinkage checklists and domestic fabric sourcing notes."
          actionLabel="All articles"
          actionHref="/journal"
        />

        <div className="mt-10">
          <HomeJournalShowcase initialPosts={latestPosts} />
        </div>
      </Section>
    </>
  );
}
