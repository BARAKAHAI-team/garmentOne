import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { Container } from './Container';
import { Logo } from './Logo';
import { publicEnv } from '@/lib/env';

export function Footer() {
  const whatsappUrl = `https://wa.me/${publicEnv.whatsappNumber}`;

  return (
    <footer className="border-t border-line bg-cream-warm text-ink">
      <Container className="py-12 md:py-14">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-12">
          {/* Brand column */}
          <div className="md:col-span-5">
            <Logo />
            <p className="mt-4 max-w-sm text-[14px] leading-relaxed text-muted">
              One platform for graded garment patterns, production consumption planning, custom drafting jobs and studio apparel.
            </p>
          </div>

          {/* Link columns */}
          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 md:col-span-7">
            <div>
              <h2 className="text-[12px] font-extrabold uppercase tracking-[0.1em] text-gold-text">
                Explore
              </h2>
              <ul className="mt-3.5 space-y-2.5 text-[14px] font-medium text-ink">
                <li>
                  <Link
                    href="/patterns"
                    className="transition-colors duration-150 hover:text-gold-text hover:underline underline-offset-4"
                  >
                    Patterns &amp; Kits
                  </Link>
                </li>
                <li>
                  <Link
                    href="/calculator"
                    className="transition-colors duration-150 hover:text-gold-text hover:underline underline-offset-4"
                  >
                    Fabric Calculator
                  </Link>
                </li>
                <li>
                  <Link
                    href="/jobs/new"
                    className="transition-colors duration-150 hover:text-gold-text hover:underline underline-offset-4"
                  >
                    Custom Job Orders
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h2 className="text-[12px] font-extrabold uppercase tracking-[0.1em] text-gold-text">
                Shop &amp; Read
              </h2>
              <ul className="mt-3.5 space-y-2.5 text-[14px] font-medium text-ink">
                <li>
                  <Link
                    href="/shop"
                    className="transition-colors duration-150 hover:text-gold-text hover:underline underline-offset-4"
                  >
                    Clothing Store
                  </Link>
                </li>
                <li>
                  <Link
                    href="/patterns?type=paid"
                    className="transition-colors duration-150 hover:text-gold-text hover:underline underline-offset-4"
                  >
                    Digital Downloads
                  </Link>
                </li>
                <li>
                  <Link
                    href="/journal"
                    className="transition-colors duration-150 hover:text-gold-text hover:underline underline-offset-4"
                  >
                    Industry Journal
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h2 className="text-[12px] font-extrabold uppercase tracking-[0.1em] text-gold-text">
                Support
              </h2>
              <ul className="mt-3.5 space-y-2.5 text-[14px] font-medium text-ink">
                <li>
                  <Link
                    href="/account"
                    className="transition-colors duration-150 hover:text-gold-text hover:underline underline-offset-4"
                  >
                    My Account
                  </Link>
                </li>
                <li>
                  <Link
                    href="/jobs/new"
                    className="transition-colors duration-150 hover:text-gold-text hover:underline underline-offset-4"
                  >
                    Contact / Enquiry
                  </Link>
                </li>
                <li>
                  <a
                    href={whatsappUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 transition-colors duration-150 hover:text-gold-text hover:underline underline-offset-4"
                  >
                    <span>WhatsApp Support</span>
                    <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.7} aria-hidden="true" />
                  </a>
                </li>
              </ul>
            </div>
          </div>
        </div>

        {/* Bottom legal bar */}
        <div className="mt-10 flex flex-col gap-3 border-t border-line pt-6 text-[13px] text-muted sm:flex-row sm:items-center sm:justify-between">
          <p>© 2026 Garments One Research &amp; Development Pvt. Ltd. All rights reserved.</p>
          <div className="flex flex-wrap gap-5 font-medium">
            <Link href="/terms" className="hover:text-ink hover:underline underline-offset-4">
              Terms
            </Link>
            <Link href="/privacy" className="hover:text-ink hover:underline underline-offset-4">
              Privacy
            </Link>
            <Link href="/refunds" className="hover:text-ink hover:underline underline-offset-4">
              Refunds
            </Link>
            <Link href="/shipping" className="hover:text-ink hover:underline underline-offset-4">
              Shipping
            </Link>
          </div>
        </div>
      </Container>
    </footer>
  );
}
