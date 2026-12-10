import type { Metadata } from 'next';
import Link from 'next/link';
import {
  ArrowRight,
  Calculator,
  FileSpreadsheet,
  Layers,
  Scissors,
  ShoppingBag,
} from 'lucide-react';
import { Container, Section } from '@/components/layout/Container';
import { Badge } from '@/components/ui/Badge';
import { buttonClasses } from '@/components/ui/Button';
import { FeatureTile } from '@/components/ui/FeatureTile';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { HeroAtelierGraphic } from '@/components/graphics/HeroAtelierGraphic';
import { HomePatternShowcase } from '@/components/features/home/HomePatternShowcase';
import { ProductCard } from '@/components/features/shop/ProductCard';
import { PostCard } from '@/components/features/journal/PostCard';
import { FabricCalculator } from '@/components/features/calculator/FabricCalculator';
import { MarketRatesTable } from '@/components/features/journal/MarketRatesTable';
import { Reveal, StaggerGrid, StaggerItem } from '@/components/motion/MotionPrimitives';
import {
  getMarketRates,
  getPatternCategories,
  getPatterns,
  getPosts,
  getProducts,
} from '@/lib/data';

export const metadata: Metadata = {
  title: 'Garments One | Patterns, Production Tools and Apparel Commerce',
  description:
    'Ready-to-use garment patterns, fabric consumption calculator, custom job orders, clothing store and cotton market updates.',
};

const PLATFORM_AREAS = [
  {
    icon: <Scissors className="h-5 w-5" strokeWidth={1.7} aria-hidden="true" />,
    meta: '01 / FILES',
    title: 'Patterns & Digital Kits',
    description: 'Download graded A0/A4 blocks, AI/CDR vectors and Excel measurement specs.',
    linkLabel: 'Explore downloads',
    href: '/patterns',
  },
  {
    icon: <Calculator className="h-5 w-5" strokeWidth={1.7} aria-hidden="true" />,
    meta: '02 / COSTING',
    title: 'Fabric Calculator',
    description: 'Calculate woven meterage or knitted weight and per-garment fabric cost.',
    linkLabel: 'Open calculator',
    href: '/calculator',
  },
  {
    icon: <FileSpreadsheet className="h-5 w-5" strokeWidth={1.7} aria-hidden="true" />,
    meta: '03 / BESPOKE',
    title: 'Custom Job Orders',
    description: 'Upload tech packs, sketches and size charts for pattern making or grading.',
    linkLabel: 'Start an enquiry',
    href: '/jobs/new',
  },
  {
    icon: <ShoppingBag className="h-5 w-5" strokeWidth={1.7} aria-hidden="true" />,
    meta: '04 / APPAREL',
    title: 'Clothing Store',
    description: 'Order studio workwear, combed jersey tees and woven essentials.',
    linkLabel: 'Shop collection',
    href: '/shop',
  },
];

const JOB_STEPS = [
  {
    step: '01',
    title: 'Upload brief & reference files',
    detail: 'Attach tech packs, sample photos, fabric GSM and target size range.',
  },
  {
    step: '02',
    title: 'Instant Job ID issued',
    detail: 'Receive a tracking reference (GO-YYYY-XXXXXX) linked to your account.',
  },
  {
    step: '03',
    title: 'Pattern master review',
    detail: 'Our drafting team confirms seam allowances, shrinkage and grade rules.',
  },
  {
    step: '04',
    title: 'Approve scope & delivery',
    detail: 'Finalise quotation and receive production-ready CAD or plotted sheets.',
  },
];

const HERO_SPECS = [
  'Graded A0 & A4 PDF · AI · CDR · XLSX',
  'Optional 90 GSM Brown-Sheet Print',
  'Woven & Knit Costing Engine',
];

export default async function HomePage() {
  const [categories, allPatterns, allProducts, allPosts, rates] = await Promise.all([
    getPatternCategories(),
    getPatterns({ sort: 'featured' }),
    getProducts({ sort: 'featured' }),
    getPosts(),
    getMarketRates(),
  ]);

  const featuredProducts = allProducts.slice(0, 3);
  const latestPosts = allPosts.slice(0, 3);

  return (
    <>
      {/* 1. Atelier Hero */}
      <section className="relative overflow-hidden bg-ink bg-drafting-grid-dark py-[48px] text-on-dark md:py-[76px]">
        {/* Subtle warm ambient highlight behind the drafting board */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 top-1/2 h-[420px] w-[420px] -translate-y-1/2 rounded-[6px] bg-radial from-gold/15 via-gold/5 to-transparent blur-2xl"
        />

        <Container className="relative">
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
            <div className="lg:col-span-6">
              <div className="inline-flex items-center gap-2 rounded-[4px] border border-on-dark-line bg-ink-soft px-3 py-1 text-[11px] font-extrabold uppercase tracking-[0.12em] text-gold">
                <Layers className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                Garment Production Atelier
              </div>

              <h1 className="mt-5 text-[clamp(38px,5vw,62px)] font-black leading-[1.03] tracking-[-0.04em] text-on-dark">
                From <span className="text-gold">pattern</span> to production.
              </h1>

              <p className="mt-5 max-w-[540px] text-[16px] leading-[1.65] text-on-dark-muted">
                Ready-to-cut garment blocks, woven and knit consumption planning, custom pattern grading enquiries and studio apparel — built in one calm workspace.
              </p>

              <div className="mt-7 flex flex-wrap gap-3">
                <Link href="/patterns" className={buttonClasses({ variant: 'primary', size: 'lg' })}>
                  <span>Explore Patterns</span>
                  <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                </Link>
                <Link href="/jobs/new" className={buttonClasses({ variant: 'outline-dark', size: 'lg' })}>
                  Submit a Job Order
                </Link>
              </div>

              <div className="mt-8 flex flex-wrap gap-x-5 gap-y-2 border-t border-on-dark-line pt-5 text-[12px] font-medium text-on-dark-subtle">
                {HERO_SPECS.map((spec) => (
                  <span key={spec} className="inline-flex items-center gap-2">
                    <span className="h-1.5 w-1.5 rounded-[1px] bg-gold" aria-hidden="true" />
                    {spec}
                  </span>
                ))}
              </div>
            </div>

            <div className="lg:col-span-6">
              <HeroAtelierGraphic />
            </div>
          </div>
        </Container>
      </section>

      {/* 2. Platform Toolkit */}
      <Section tone="white">
        <Reveal>
          <SectionHeading
            kicker="Studio Toolkit"
            title="Everything your garment business needs"
            description="Practical tools for designers, sample masters, merchandisers and apparel founders."
          />
        </Reveal>

        <StaggerGrid className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {PLATFORM_AREAS.map((area) => (
            <StaggerItem key={area.href}>
              <FeatureTile
                icon={area.icon}
                meta={area.meta}
                title={area.title}
                description={area.description}
                href={area.href}
                linkLabel={area.linkLabel}
              />
            </StaggerItem>
          ))}
        </StaggerGrid>
      </Section>

      {/* 3. Interactive Pattern Library Showcase */}
      <Section tone="cream">
        <Reveal>
          <SectionHeading
            kicker="Pattern Library"
            title="Production blocks by garment line"
            description="Browse graded slopers, vector templates and Excel BOM sheets with instant digital access or brown-sheet courier prints."
            actionLabel="View full catalog"
            actionHref="/patterns"
          />
        </Reveal>

        <div className="mt-8">
          <HomePatternShowcase categories={categories} patterns={allPatterns} />
        </div>
      </Section>

      {/* 4. Fabric Calculator Workbench */}
      <Section tone="white">
        <Reveal>
          <SectionHeading
            kicker="Consumption Planner"
            title="Fabric consumption & costing calculator"
            description="Adjust order quantity, per-piece consumption, cutting wastage and fabric rate to preview net vs wastage yardage live."
            actionLabel="Open full calculator"
            actionHref="/calculator"
          />
        </Reveal>

        <Reveal delay={0.08} className="mt-8">
          <FabricCalculator compact />
        </Reveal>
      </Section>

      {/* 5. Cotton & Yarn Market Watch */}
      <section className="border-t border-line bg-white py-[44px] md:py-[64px]">
        <Container>
          <Reveal>
            <SectionHeading
              kicker="Market Desk"
              title="Cotton, yarn and greige spot rates"
              description="Reference benchmarks for garment costing across Tirupur, Coimbatore and Bhiwandi."
              actionLabel="Read market notes"
              actionHref="/journal"
            />
          </Reveal>

          <Reveal delay={0.08} className="mt-7">
            <MarketRatesTable rates={rates} />
          </Reveal>
        </Container>
      </section>

      {/* 6. Custom Job Atelier Banner */}
      <Section tone="cream">
        <Reveal>
          <div className="overflow-hidden rounded-[6px] border border-on-dark-line bg-ink bg-drafting-grid-dark p-6 text-on-dark shadow-[var(--shadow-card-hover)] md:p-10">
            <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
              <div className="lg:col-span-5">
                <Badge variant="ink" className="border-on-dark-line text-gold">
                  Custom Pattern Room
                </Badge>
                <h2 className="mt-3 text-[28px] font-black leading-[1.12] tracking-[-0.03em] text-on-dark md:text-[34px]">
                  Need bespoke drafting or size grading?
                </h2>
                <p className="mt-3 text-[15px] leading-relaxed text-on-dark-muted">
                  Send your tech pack, sample measurements or reference photos. Every enquiry gets a tracked Job ID and direct review by our technical team.
                </p>
                <div className="mt-6 flex flex-wrap gap-3">
                  <Link href="/jobs/new" className={buttonClasses({ variant: 'primary' })}>
                    <span>Submit a job order</span>
                    <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                  </Link>
                  <Link href="/account/jobs" className={buttonClasses({ variant: 'outline-dark' })}>
                    Track existing job
                  </Link>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:col-span-7">
                {JOB_STEPS.map((item) => (
                  <div
                    key={item.step}
                    className="rounded-[6px] border border-on-dark-line bg-ink-soft/90 p-4 transition-colors duration-150 hover:border-gold/60"
                  >
                    <span className="text-[11px] font-black tracking-[0.12em] text-gold">
                      STEP {item.step}
                    </span>
                    <h3 className="mt-1.5 text-[15px] font-extrabold text-on-dark">
                      {item.title}
                    </h3>
                    <p className="mt-1 text-[13px] leading-relaxed text-on-dark-subtle">
                      {item.detail}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </Reveal>
      </Section>

      {/* 7. From the Shop */}
      <Section tone="white">
        <Reveal>
          <SectionHeading
            kicker="Apparel Store"
            title="Studio essentials & finished garments"
            description="Combed ring-spun tees, Oxford shirting, cotton kurtas and cutting-room workwear."
            actionLabel="View all products"
            actionHref="/shop"
          />
        </Reveal>

        <StaggerGrid className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {featuredProducts.map((product) => (
            <StaggerItem key={product.id}>
              <ProductCard product={product} />
            </StaggerItem>
          ))}
        </StaggerGrid>
      </Section>

      {/* 8. Industry Journal */}
      <Section tone="cream">
        <Reveal>
          <SectionHeading
            kicker="Trade Journal"
            title="Pattern room & production insights"
            description="Marker efficiency studies, shrinkage checklists and domestic fabric sourcing notes."
            actionLabel="All articles"
            actionHref="/journal"
          />
        </Reveal>

        <StaggerGrid className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {latestPosts.map((post) => (
            <StaggerItem key={post.id}>
              <PostCard post={post} />
            </StaggerItem>
          ))}
        </StaggerGrid>
      </Section>
    </>
  );
}
