import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { Container, Section } from '@/components/layout/Container';
import { buttonClasses } from '@/components/ui/Button';
import { FeatureTile } from '@/components/ui/FeatureTile';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { HeroAtelierGraphic } from '@/components/graphics/HeroAtelierGraphic';
import {
  ApparelStoreAtelierIcon,
  CalculatorAtelierIcon,
  CustomJobsAtelierIcon,
  PatternsAtelierIcon,
} from '@/components/graphics/AtelierIcons';
import { HomePatternShowcase } from '@/components/features/home/HomePatternShowcase';
import { ProductCard } from '@/components/features/shop/ProductCard';
import { PostCard } from '@/components/features/journal/PostCard';
import { FabricCalculator } from '@/components/features/calculator/FabricCalculator';
import { Reveal, StaggerGrid, StaggerItem } from '@/components/motion/MotionPrimitives';
import {
  getPatternCategories,
  getPatterns,
  getPosts,
  getProducts,
} from '@/lib/data';

export const metadata: Metadata = {
  title: 'Garments One | Patterns, Production Tools and Apparel Commerce',
  description:
    'Ready-to-use garment patterns, fabric consumption calculator, custom job orders, clothing store and apparel industry journal.',
};

const PLATFORM_AREAS = [
  {
    icon: <PatternsAtelierIcon className="h-5 w-5" />,
    meta: '01',
    title: 'Patterns & Digital Kits',
    description: 'Download graded A0/A4 blocks, AI/CDR vectors and Excel measurement specs.',
    linkLabel: 'Explore downloads',
    href: '/patterns',
  },
  {
    icon: <CalculatorAtelierIcon className="h-5 w-5" />,
    meta: '02',
    title: 'Fabric Calculator',
    description: 'Calculate woven meterage or knitted weight and per-garment fabric cost.',
    linkLabel: 'Open calculator',
    href: '/calculator',
  },
  {
    icon: <CustomJobsAtelierIcon className="h-5 w-5" />,
    meta: '03',
    title: 'Custom Job Orders',
    description: 'Upload tech packs, sketches and size charts for pattern making or grading.',
    linkLabel: 'Start an enquiry',
    href: '/jobs/new',
  },
  {
    icon: <ApparelStoreAtelierIcon className="h-5 w-5" />,
    meta: '04',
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
      {/* 1. Atelier Hero */}
      <section className="relative overflow-hidden bg-ink bg-drafting-grid-dark py-[48px] text-on-dark md:py-[76px]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 top-1/2 h-[420px] w-[420px] -translate-y-1/2 rounded-[6px] bg-radial from-gold/15 via-gold/5 to-transparent blur-2xl"
        />

        <Container className="relative">
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
            <div className="lg:col-span-6">
              <h1 className="text-[clamp(38px,5vw,62px)] font-black leading-[1.03] tracking-[-0.04em] text-on-dark">
                From <span className="text-gold">pattern</span> to production.
              </h1>

              <p className="mt-5 max-w-[540px] text-[16px] leading-[1.65] text-on-dark-muted">
                Ready-to-cut garment blocks, woven and knit consumption planning, custom pattern grading enquiries and studio apparel in one workspace.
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

      {/* 5. Custom Job Atelier Banner — warm linen surface instead of black rectangle */}
      <Section tone="cream">
        <Reveal>
          <div className="overflow-hidden rounded-[6px] border border-line bg-cream-warm bg-drafting-grid-light p-6 text-ink shadow-[var(--shadow-card)] md:p-10">
            <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
              <div className="lg:col-span-5">
                <h2 className="text-[28px] font-black leading-[1.12] tracking-[-0.03em] text-ink md:text-[34px]">
                  Need bespoke drafting or size grading?
                </h2>
                <p className="mt-3 text-[15px] leading-relaxed text-muted">
                  Send your tech pack, sample measurements or reference photos. Every enquiry gets a tracked Job ID and direct review by our technical team.
                </p>
                <div className="mt-6 flex flex-wrap gap-3">
                  <Link href="/jobs/new" className={buttonClasses({ variant: 'primary' })}>
                    <span>Submit a job order</span>
                    <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                  </Link>
                  <Link href="/account/jobs" className={buttonClasses({ variant: 'secondary' })}>
                    Track existing job
                  </Link>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:col-span-7">
                {JOB_STEPS.map((item) => (
                  <div
                    key={item.step}
                    className="rounded-[6px] border border-line bg-white p-4 shadow-[var(--shadow-card)] transition-colors duration-150 hover:border-gold-deep/60"
                  >
                    <span className="inline-flex rounded-[4px] border border-notice-border bg-gold-tint px-2 py-0.5 text-[11px] font-extrabold tracking-[0.08em] text-gold-text">
                      STEP {item.step}
                    </span>
                    <h3 className="mt-2.5 text-[15px] font-extrabold text-ink">
                      {item.title}
                    </h3>
                    <p className="mt-1 text-[13px] leading-relaxed text-muted">
                      {item.detail}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </Reveal>
      </Section>

      {/* 6. From the Shop */}
      <Section tone="white">
        <Reveal>
          <SectionHeading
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

      {/* 7. Industry Journal */}
      <Section tone="cream">
        <Reveal>
          <SectionHeading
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
