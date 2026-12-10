import Link from 'next/link';
import { Container } from './Container';
import { Logo } from './Logo';
import { publicEnv } from '@/lib/env';

export function Footer() {
  const whatsappUrl = `https://wa.me/${publicEnv.whatsappNumber}`;

  return (
    <footer className="bg-ink py-12 text-on-dark">
      <Container>
        <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <Logo variant="dark" />
            <p className="mt-4 max-w-xs text-[13px] leading-relaxed text-on-dark-subtle">
              One platform for patterns, production support, fabric planning and fashion commerce.
            </p>
          </div>

          <div>
            <h2 className="text-[12px] font-bold uppercase tracking-[1px] text-gold">Explore</h2>
            <ul className="mt-3 space-y-2 text-[13px] text-on-dark-subtle">
              <li>
                <Link
                  href="/patterns"
                  className="transition-colors duration-150 hover:text-on-dark hover:underline underline-offset-4"
                >
                  Patterns &amp; Kits
                </Link>
              </li>
              <li>
                <Link
                  href="/calculator"
                  className="transition-colors duration-150 hover:text-on-dark hover:underline underline-offset-4"
                >
                  Fabric Calculator
                </Link>
              </li>
              <li>
                <Link
                  href="/jobs/new"
                  className="transition-colors duration-150 hover:text-on-dark hover:underline underline-offset-4"
                >
                  Custom Job Orders
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h2 className="text-[12px] font-bold uppercase tracking-[1px] text-gold">Shop</h2>
            <ul className="mt-3 space-y-2 text-[13px] text-on-dark-subtle">
              <li>
                <Link
                  href="/shop"
                  className="transition-colors duration-150 hover:text-on-dark hover:underline underline-offset-4"
                >
                  Clothing Store
                </Link>
              </li>
              <li>
                <Link
                  href="/patterns?type=paid"
                  className="transition-colors duration-150 hover:text-on-dark hover:underline underline-offset-4"
                >
                  Digital Downloads
                </Link>
              </li>
              <li>
                <Link
                  href="/journal"
                  className="transition-colors duration-150 hover:text-on-dark hover:underline underline-offset-4"
                >
                  Industry Journal
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h2 className="text-[12px] font-bold uppercase tracking-[1px] text-gold">Support</h2>
            <ul className="mt-3 space-y-2 text-[13px] text-on-dark-subtle">
              <li>
                <Link
                  href="/jobs/new"
                  className="transition-colors duration-150 hover:text-on-dark hover:underline underline-offset-4"
                >
                  Contact / Enquiry
                </Link>
              </li>
              <li>
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="transition-colors duration-150 hover:text-on-dark hover:underline underline-offset-4"
                >
                  WhatsApp Support
                </a>
              </li>
              <li>
                <Link
                  href="/account"
                  className="transition-colors duration-150 hover:text-on-dark hover:underline underline-offset-4"
                >
                  My Account
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-3 border-t border-on-dark-line pt-5 text-[12px] text-tagline-dark sm:flex-row sm:items-center sm:justify-between">
          <p>© 2026 Garments One. All rights reserved.</p>
          <div className="flex flex-wrap gap-4">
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
