import type { Metadata } from 'next';
import Link from 'next/link';
import { Container, Section } from '@/components/layout/Container';
import { buttonClasses } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ProductImage } from '@/components/ui/ProductImage';
import { HeroPatternDrawing } from '@/components/features/home/HeroPatternDrawing';
import { PatternCard } from '@/components/features/pattern/PatternCard';
import { ProductCard } from '@/components/features/shop/ProductCard';
import { PostCard } from '@/components/features/journal/PostCard';
import { FabricCalculator } from '@/components/features/calculator/FabricCalculator';
import { MarketRatesTable } from '@/components/features/journal/MarketRatesTable';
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
    title: 'Patterns & Digital Kits',
    description: 'Download graded patterns, vector design files and Excel measurement templates.',
    linkLabel: 'Explore downloads',
    href: '/patterns',
  },
  {
    title: 'Fabric Calculator',
    description: 'Estimate woven and knitted fabric consumption and fabric cost per garment.',
    linkLabel: 'Open calculator',
    href: '/calculator',
  },
  {
    title: 'Custom Job Orders',
    description: 'Upload tech packs, sketches and size charts to request pattern or grading work.',
    linkLabel: 'Start an enquiry',
    href: '/jobs/new',
  },
  {
    title: 'Clothing Store',
    description: 'Order finished garments and studio workwear with size charts and variant stock.',
    linkLabel: 'Shop collection',
    href: '/shop',
  },
];

const JOB_STEPS = [
  {
    step: '1',
    title: 'Submit requirements and files',
    detail: 'Share garment type, fabric GSM, size range and attach sketches or tech packs.',
  },
  {
    step: '2',
    title: 'Receive a Job ID',
    detail: 'Every enquiry gets a reference number so your team can track status updates.',
  },
  {
    step: '3',
    title: 'Technical review',
    detail: 'Our pattern masters review construction, tolerances and grading rules with you.',
  },
  {
    step: '4',
    title: 'Confirm scope and timeline',
    detail: 'Approve the quotation and turnaround before drafting or sampling begins.',
  },
];

export default async function HomePage() {
  const [categories, allPatterns, allProducts, allPosts, rates] = await Promise.all([
    getPatternCategories(),
    getPatterns({ sort: 'featured' }),
    getProducts({ sort: 'featured' }),
    getPosts(),
    getMarketRates(),
  ]);

  const featuredPatterns = allPatterns.slice(0, 4);
  const featuredProducts = allProducts.slice(0, 3);
  const latestPosts = allPosts.slice(0, 3);

  return (
    <>
      {/* 1. Hero */}
      <section className="bg-ink py-[44px] text-on-dark md:py-[72px]">
        <Container>
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <h1 className="text-[clamp(38px,5vw,66px)] font-black leading-[1.04] tracking-[-0.04em] text-on-dark">
                From <span className="text-gold">pattern</span> to production.
              </h1>
              <p className="mt-5 max-w-[540px] text-[16px] leading-[1.65] text-on-dark-muted">
                Discover ready-to-use garment patterns, manage custom job orders, shop clothing essentials and calculate fabric consumption in one place.
              </p>
              <div className="mt-7 flex flex-wrap gap-3">
                <Link href="/patterns" className={buttonClasses({ variant: 'primary' })}>
                  Explore Patterns
                </Link>
                <Link href="/jobs/new" className={buttonClasses({ variant: 'outline-dark' })}>
                  Submit a Job Order
                </Link>
              </div>
              <p className="mt-6 text-[13px] font-medium text-on-dark-subtle">
                Built for designers, manufacturers, tailors and fashion entrepreneurs.
              </p>
            </div>

            <div className="lg:col-span-5">
              <HeroPatternDrawing />
            </div>
          </div>
        </Container>
      </section>

      {/* 2. What you can do here (White) */}
      <Section tone="white">
        <div className="max-w-2xl">
          <h2 className="text-[28px] font-black leading-[1.12] tracking-[-0.03em] text-ink md:text-[32px]">
            Everything your garment business needs
          </h2>
          <p className="mt-3 text-[15px] text-muted">
            A practical toolkit for apparel teams, from downloadable blocks to production enquiries.
          </p>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {PLATFORM_AREAS.map((area) => (
            <Link
              key={area.href}
              href={area.href}
              className="group flex flex-col justify-between rounded-[6px] border border-line bg-white p-5 transition-colors duration-150 hover:border-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
            >
              <div>
                <h3 className="text-[18px] font-extrabold tracking-[-0.01em] text-ink">
                  {area.title}
                </h3>
                <p className="mt-2 text-[14px] leading-relaxed text-muted">{area.description}</p>
              </div>
              <span className="mt-5 inline-block text-[13px] font-bold text-gold-text group-hover:underline underline-offset-4">
                {area.linkLabel}
              </span>
            </Link>
          ))}
        </div>
      </Section>

      {/* 3. Patterns by category + featured patterns (Cream) */}
      <Section tone="cream">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h2 className="text-[28px] font-black leading-[1.12] tracking-[-0.03em] text-ink md:text-[32px]">
              Patterns by category
            </h2>
            <p className="mt-2 max-w-xl text-[15px] text-muted">
              Browse graded blocks, vector templates and Excel spec sheets by garment line.
            </p>
          </div>
          <Link
            href="/patterns"
            className="text-[14px] font-bold text-gold-text hover:underline underline-offset-4"
          >
            View all patterns
          </Link>
        </div>

        <div className="mt-7 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {categories.map((cat) => (
            <Card key={cat.slug} interactive className="flex flex-col">
              <Link
                href={`/patterns/${cat.slug}`}
                className="block focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
              >
                <ProductImage src={null} alt={cat.name} type={cat.illustration} />
              </Link>
              <div className="flex flex-1 flex-col p-4">
                <h3 className="text-[17px] font-extrabold text-ink">
                  <Link href={`/patterns/${cat.slug}`} className="hover:text-gold-text">
                    {cat.name}
                  </Link>
                </h3>
                <p className="mt-1.5 flex-1 text-[13px] text-muted">{cat.description}</p>
                <Link
                  href={`/patterns/${cat.slug}`}
                  className="mt-4 text-[13px] font-bold text-gold-text hover:underline underline-offset-4"
                >
                  View patterns
                </Link>
              </div>
            </Card>
          ))}
        </div>

        <div className="mt-10">
          <h3 className="text-[20px] font-extrabold tracking-[-0.02em] text-ink">
            Featured patterns and templates
          </h3>
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {featuredPatterns.map((pattern) => (
              <PatternCard key={pattern.id} pattern={pattern} />
            ))}
          </div>
        </div>
      </Section>

      {/* 4. Fabric calculator teaser (White) */}
      <Section tone="white">
        <div className="mb-7 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h2 className="text-[28px] font-black leading-[1.12] tracking-[-0.03em] text-ink md:text-[32px]">
              Fabric consumption calculator
            </h2>
            <p className="mt-2 max-w-xl text-[15px] text-muted">
              Estimate woven meterage or knitted kilogram requirement and fabric cost per piece.
            </p>
          </div>
          <Link
            href="/calculator"
            className="text-[14px] font-bold text-gold-text hover:underline underline-offset-4"
          >
            Full calculator
          </Link>
        </div>

        <FabricCalculator compact />
      </Section>

      {/* 5. Market rates (White with top divider, keeping cream non-stacked) */}
      <section className="border-t border-line bg-white py-[44px] md:py-[64px]">
        <Container>
          <div className="mb-7 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <h2 className="text-[28px] font-black leading-[1.12] tracking-[-0.03em] text-ink md:text-[32px]">
                Cotton and yarn market rates
              </h2>
              <p className="mt-2 max-w-xl text-[15px] text-muted">
                Reference spot rates for raw cotton, combed yarn counts and greige fabrics.
              </p>
            </div>
            <Link
              href="/journal"
              className="text-[14px] font-bold text-gold-text hover:underline underline-offset-4"
            >
              Read market notes
            </Link>
          </div>

          <MarketRatesTable rates={rates} />
        </Container>
      </section>

      {/* 6. Custom job orders (Cream) */}
      <Section tone="cream">
        <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <h2 className="text-[28px] font-black leading-[1.12] tracking-[-0.03em] text-ink md:text-[32px]">
              Custom job orders
            </h2>
            <p className="mt-3 text-[15px] leading-relaxed text-muted">
              Share your garment brief along with sample photos, sketches, tech packs or size charts for pattern making, grading and consumption estimates.
            </p>
            <div className="mt-6">
              <Link href="/jobs/new" className={buttonClasses({ variant: 'primary' })}>
                Submit a job order
              </Link>
            </div>
          </div>

          <div className="rounded-[6px] border border-line bg-white p-6 lg:col-span-7">
            <h3 className="text-[18px] font-extrabold text-ink">How custom jobs work</h3>
            <ol className="mt-4 space-y-4">
              {JOB_STEPS.map((item) => (
                <li key={item.step} className="flex gap-4 border-b border-line pb-4 last:border-b-0 last:pb-0">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[4px] border border-ink text-[13px] font-extrabold text-ink">
                    {item.step}
                  </span>
                  <div>
                    <p className="text-[15px] font-bold text-ink">{item.title}</p>
                    <p className="mt-0.5 text-[13px] text-muted">{item.detail}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </Section>

      {/* 7. From the shop (White) */}
      <Section tone="white">
        <div className="mb-7 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h2 className="text-[28px] font-black leading-[1.12] tracking-[-0.03em] text-ink md:text-[32px]">
              From the shop
            </h2>
            <p className="mt-2 max-w-xl text-[15px] text-muted">
              Combed cotton essentials, woven shirts, kurtas and studio workwear.
            </p>
          </div>
          <Link
            href="/shop"
            className="text-[14px] font-bold text-gold-text hover:underline underline-offset-4"
          >
            View all products
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {featuredProducts.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </Section>

      {/* 8. Industry journal (Cream) */}
      <Section tone="cream">
        <div className="mb-7 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h2 className="text-[28px] font-black leading-[1.12] tracking-[-0.03em] text-ink md:text-[32px]">
              Industry journal
            </h2>
            <p className="mt-2 max-w-xl text-[15px] text-muted">
              Sourcing notes, pattern-room checklists and marker planning guides.
            </p>
          </div>
          <Link
            href="/journal"
            className="text-[14px] font-bold text-gold-text hover:underline underline-offset-4"
          >
            All articles
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {latestPosts.map((post) => (
            <PostCard key={post.id} post={post} />
          ))}
        </div>
      </Section>
    </>
  );
}
