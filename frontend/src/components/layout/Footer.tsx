import Link from 'next/link';
import { Container } from './Container';
import { Logo } from './Logo';
import { publicEnv } from '@/lib/env';

export function Footer() {
  const whatsappUrl = `https://wa.me/${publicEnv.whatsappNumber}`;

  return (
    <footer className="border-t border-on-dark-line bg-ink text-on-dark">
      <Container className="py-16 md:py-20">
        <div className="grid grid-cols-1 gap-12 md:grid-cols-12">
          {/* Brand column */}
          <div className="md:col-span-5">
            {/* Interim white plate until reversed white/gold SVG wordmark is supplied (see docs/ASSETS.md) */}
            <div className="inline-flex rounded-[6px] bg-paper px-4 py-3">
              <Logo />
            </div>
            <p className="mt-5 max-w-[40ch] text-[15px] leading-[1.6] text-on-dark-muted">
              Graded garment patterns, woven and knit consumption costing, custom drafting jobs and studio apparel for pattern makers, merchandisers, tailors and apparel teams.
            </p>
          </div>

          {/* Link columns (max 3) */}
          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 md:col-span-7">
            <div>
              <h2 className="text-[14px] font-medium text-gold">Explore</h2>
              <ul className="mt-4 space-y-3 text-[15px] text-on-dark">
                <li>
                  <Link
                    href="/patterns"
                    className="transition-colors duration-150 hover:text-gold hover:underline underline-offset-4"
                  >
                    Patterns and kits
                  </Link>
                </li>
                <li>
                  <Link
                    href="/calculator"
                    className="transition-colors duration-150 hover:text-gold hover:underline underline-offset-4"
                  >
                    Fabric calculator
                  </Link>
                </li>
                <li>
                  <Link
                    href="/jobs/new"
                    className="transition-colors duration-150 hover:text-gold hover:underline underline-offset-4"
                  >
                    Custom job orders
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h2 className="text-[14px] font-medium text-gold">Shop and read</h2>
              <ul className="mt-4 space-y-3 text-[15px] text-on-dark">
                <li>
                  <Link
                    href="/shop"
                    className="transition-colors duration-150 hover:text-gold hover:underline underline-offset-4"
                  >
                    Clothing store
                  </Link>
                </li>
                <li>
                  <Link
                    href="/patterns?type=paid"
                    className="transition-colors duration-150 hover:text-gold hover:underline underline-offset-4"
                  >
                    Digital downloads
                  </Link>
                </li>
                <li>
                  <Link
                    href="/journal"
                    className="transition-colors duration-150 hover:text-gold hover:underline underline-offset-4"
                  >
                    Industry journal
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h2 className="text-[14px] font-medium text-gold">Support</h2>
              <ul className="mt-4 space-y-3 text-[15px] text-on-dark">
                <li>
                  <Link
                    href="/account"
                    className="transition-colors duration-150 hover:text-gold hover:underline underline-offset-4"
                  >
                    My account
                  </Link>
                </li>
                <li>
                  <Link
                    href="/jobs/new"
                    className="transition-colors duration-150 hover:text-gold hover:underline underline-offset-4"
                  >
                    Contact and enquiry
                  </Link>
                </li>
                <li>
                  <a
                    href={whatsappUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="transition-colors duration-150 hover:text-gold hover:underline underline-offset-4"
                  >
                    WhatsApp support
                  </a>
                </li>
              </ul>
            </div>
          </div>
        </div>

        {/* Bottom legal bar */}
        <div className="mt-14 flex flex-col gap-3 border-t border-on-dark-line pt-6 text-[13px] text-on-dark-muted sm:flex-row sm:items-center sm:justify-between">
          <p>© 2026 Garments One Research &amp; Development Pvt. Ltd. All rights reserved.</p>
          <div className="flex flex-wrap gap-6">
            <Link href="/terms" className="hover:text-on-dark hover:underline underline-offset-4">
              Terms
            </Link>
            <Link href="/privacy" className="hover:text-on-dark hover:underline underline-offset-4">
              Privacy
            </Link>
            <Link href="/refunds" className="hover:text-on-dark hover:underline underline-offset-4">
              Refunds
            </Link>
            <Link href="/shipping" className="hover:text-on-dark hover:underline underline-offset-4">
              Shipping
            </Link>
          </div>
        </div>
      </Container>
    </footer>
  );
}
