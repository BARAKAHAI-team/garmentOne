import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { Container, Section } from '@/components/layout/Container';
import { buttonClasses } from '@/components/ui/Button';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { Reveal } from '@/components/ui/Reveal';
import {
  HomePatternCategories,
  HomePatternShowcase,
} from '@/components/features/home/HomePatternShowcase';
import {
  HomeProductCategories,
  HomeShopShowcase,
} from '@/components/features/home/HomeShopShowcase';
import { HomeJournalShowcase } from '@/components/features/home/HomeJournalShowcase';
import { LandingChatbot } from '@/components/features/home/LandingChatbot';
import { FabricCalculator } from '@/components/features/calculator/FabricCalculator';
import {
  getPatternCategories,
  getPatterns,
  getPosts,
  getProducts,
} from '@/lib/supabase/serverCatalog';

export const metadata: Metadata = {
  title: 'Garment One Private Limited – R&D | Indian Wear, Stitched Patterns and Cloth Costing',
  description:
    'Shop cotton kurtas and shirts, download graded garment patterns for Indian sizing, and calculate 44-inch & 58-inch cloth needs in rupees with Garment One Private Limited – R&D.',
};

const JOB_STEPS = [
  {
    num: '1',
    title: 'Send photo, cloth details and sizes',
    detail: 'Share a kurta or shirt photo, fabric GSM and the size range your customers need.',
  },
  {
    num: '2',
    title: 'Receive your tracking Job ID',
    detail: 'Every boutique or workshop request is logged directly in your account.',
  },
  {
    num: '3',
    title: 'Pattern master checks fit and shrinkage',
    detail: 'Our pattern masters calibrate seam allowances, wash shrinkage and size jumps.',
  },
  {
    num: '4',
    title: 'Download files or get brown-sheet prints',
    detail: 'Approve your quotation and receive digital A0/A4 PDF files or couriered brown-paper sheets.',
  },
];

export default async function HomePage() {
  const [categories, allPatterns, allProducts, allPosts] = await Promise.all([
    getPatternCategories(),
    getPatterns({ sort: 'featured' }),
    getProducts({ sort: 'featured' }),
    getPosts(),
  ]);

  const featuredProducts = allProducts.slice(0, 4);
  const latestPosts = allPosts.slice(0, 4);

  return (
    <>
      {/* 1. Hero — Plain-language value prop + clear 3-pillar editorial visual mosaic */}
      <section className="relative overflow-x-clip bg-ink py-10 text-on-dark lg:flex lg:min-h-[min(calc(100svh-72px),720px)] lg:items-center lg:py-12">
        <Container>
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-10">
            <div className="lg:col-span-5">
              <h1 className="font-display-hero text-[clamp(2.65rem,1.8rem+3.1vw,4.35rem)] leading-[0.98] tracking-[-0.02em] text-on-dark">
                <span className="animate-g1-hero-line-1 block">Clothing, patterns,</span>
                <span className="animate-g1-hero-line-2 block">and fabric planning.</span>
              </h1>

              <p className="animate-g1-hero-sub mt-5 max-w-[42ch] text-[17px] leading-[1.55] text-on-dark-muted lg:text-[18px]">
                Buy ready-to-wear men&apos;s and women&apos;s apparel, download stitching patterns, or calculate fabric needs before you cut.
              </p>

              <div className="animate-g1-hero-cta mt-7 flex flex-wrap items-center gap-4">
                <Link
                  href="/shop"
                  className={buttonClasses({
                    variant: 'primary',
                    size: 'lg',
                  })}
                >
                  Shop clothing
                </Link>
                <Link
                  href="/patterns"
                  className="inline-flex min-h-[48px] items-center rounded-[10px] border border-on-dark-line bg-ink-soft px-6 text-[16px] font-medium text-on-dark transition-colors duration-150 hover:border-gold hover:text-gold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
                >
                  Browse patterns
                </Link>
              </div>

              <div className="animate-g1-hero-cta mt-5">
                <Link
                  href="/calculator"
                  className="inline-flex min-h-[40px] items-center gap-2 text-[15px] font-medium text-gold underline decoration-gold/60 underline-offset-[6px] transition-colors duration-150 hover:text-on-dark hover:decoration-on-dark focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-gold"
                >
                  <span>Try the fabric calculator</span>
                  <ArrowRight className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
                </Link>
              </div>
            </div>

            <div className="lg:col-span-7">
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-12 sm:items-stretch">
                {/* Main pillar 1: Clothing Shop (Men's & Women's wear) */}
                <Link
                  href="/shop"
                  className="group flex flex-col overflow-hidden rounded-[10px] border border-on-dark-line bg-ink-soft transition-colors duration-150 hover:border-gold/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold sm:col-span-7 sm:h-full"
                >
                  <div className="relative aspect-[4/5] w-full flex-1 overflow-hidden bg-ink-soft sm:aspect-auto sm:min-h-[420px]">
                    <Image
                      src="/images/hero-wardrobe.jpg"
                      alt="Men's white Oxford shirt, women's ochre cotton kurta, ecru tunic and folded cotton t-shirts on a wooden rack"
                      fill
                      priority
                      sizes="(max-width: 640px) 100vw, (max-width: 1024px) 58vw, 38vw"
                      className="object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
                    />
                  </div>
                  <div className="flex items-center justify-between border-t border-on-dark-line px-4 py-3 text-[14px]">
                    <span className="font-medium text-on-dark">Men&apos;s &amp; women&apos;s clothing</span>
                    <span className="text-gold transition-transform duration-150 group-hover:translate-x-0.5">
                      Shop
                    </span>
                  </div>
                </Link>

                <div className="flex flex-col gap-3.5 sm:col-span-5">
                  {/* Pillar 2: Garment Patterns */}
                  <Link
                    href="/patterns"
                    className="group flex flex-1 flex-col overflow-hidden rounded-[10px] border border-on-dark-line bg-ink-soft transition-colors duration-150 hover:border-gold/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
                  >
                    <div className="relative aspect-[4/3] w-full flex-1 overflow-hidden bg-ink-soft">
                      <Image
                        src="/images/cat-mens.jpg"
                        alt="Kraft paper garment pattern, tailor shears, ruler and folded cotton cloth"
                        fill
                        priority
                        sizes="(max-width: 640px) 100vw, 28vw"
                        className="object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
                      />
                    </div>
                    <div className="flex items-center justify-between border-t border-on-dark-line px-4 py-3 text-[14px]">
                      <span className="font-medium text-on-dark">Garment patterns</span>
                      <span className="text-gold transition-transform duration-150 group-hover:translate-x-0.5">
                        Explore
                      </span>
                    </div>
                  </Link>

                  {/* Pillar 3: Fabric Calculator */}
                  <Link
                    href="/calculator"
                    className="group flex flex-1 flex-col overflow-hidden rounded-[10px] border border-on-dark-line bg-ink-soft transition-colors duration-150 hover:border-gold/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
                  >
                    <div className="relative aspect-[4/3] w-full flex-1 overflow-hidden bg-ink-soft">
                      <Image
                        src="/images/hero-fabric-calc.jpg"
                        alt="Folded cotton and linen fabrics beside a cloth measuring tape"
                        fill
                        priority
                        sizes="(max-width: 640px) 100vw, 28vw"
                        className="object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
                      />
                    </div>
                    <div className="flex items-center justify-between border-t border-on-dark-line px-4 py-3 text-[14px]">
                      <span className="font-medium text-on-dark">Fabric calculator</span>
                      <span className="text-gold transition-transform duration-150 group-hover:translate-x-0.5">
                        Calculate
                      </span>
                    </div>
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </Container>
      </section>

      {/* 2. Categories: Pattern Categories Grid, then Product Categories Grid */}
      <Section tone="cream" hairline={false}>
        <HomePatternCategories categories={categories} patterns={allPatterns} />

        <div className="mt-10 border-t border-line pt-10">
          <HomeProductCategories initialProducts={allProducts} />
        </div>
      </Section>

      {/* 3. Featured Section — Featured patterns first, then Featured products */}
      <Section tone="cream">
        <HomePatternShowcase categories={categories} patterns={allPatterns} />

        <div className="mt-10 border-t border-line pt-10">
          <Reveal>
            <SectionHeading
              title="Featured products"
              description="Tiruppur combed cotton tees, 40s Oxford shirts, cambric kurtas and tailor workwear."
              actionLabel="View all products"
              actionHref="/shop"
            />
          </Reveal>
          <div className="mt-6">
            <HomeShopShowcase initialProducts={featuredProducts} />
          </div>
        </div>
      </Section>

      {/* 4. Cloth Consumption Calculator */}
      <Section tone="cream">
        <Reveal>
          <div className="max-w-2xl">
            <h2 className="font-heading-section text-ink">
              Cloth consumption and costing calculator
            </h2>
            <p className="mt-3 text-[16px] leading-[1.6] text-muted">
              Check how many metres of 44-inch or 58-inch panna cloth you need before buying rolls, with per-piece cost in ₹.
            </p>
          </div>
          <div className="mt-8">
            <FabricCalculator compact />
          </div>
        </Reveal>
      </Section>

      {/* 5. Custom Pattern Making */}
      <Section tone="cream">
        <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-12 lg:gap-12">
          <Reveal className="lg:col-span-6">
            <h2 className="font-heading-section text-ink">
              Custom patterns for boutiques and workshops
            </h2>
            <p className="mt-4 max-w-[48ch] text-[16px] leading-[1.6] text-muted">
              Share a kurta sample, shirt photo or customer measurements. Our pattern masters prepare cut-ready paper and CAD patterns matched to your cotton, cambric or linen cloth.
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-6">
              <Link href="/jobs/new" className={buttonClasses({ variant: 'primary', size: 'lg' })}>
                Request custom pattern
              </Link>
              <Link
                href="/account/jobs"
                className="inline-flex min-h-[44px] items-center text-[15px] font-medium text-gold-text underline underline-offset-4 transition-colors duration-150 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
              >
                Track existing request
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

      {/* 6. Indian Market News & Cutting Guides */}
      <Section id="news" tone="cream">
        <Reveal>
          <SectionHeading
            title="Indian garment news and cutting guides"
            description="Tiruppur yarn rates, Surat cloth widths and practical tips for Indian tailors and boutiques."
            actionLabel="All news & guides"
            actionHref="/journal"
          />
        </Reveal>

        <div className="mt-7">
          <HomeJournalShowcase initialPosts={latestPosts} />
        </div>
      </Section>

      <LandingChatbot />
    </>
  );
}
