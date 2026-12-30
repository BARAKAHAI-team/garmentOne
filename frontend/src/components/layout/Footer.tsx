import Link from 'next/link';
import { Container } from './Container';
import { Logo } from './Logo';
import { buildWhatsAppUrl } from '@/lib/env';

export function Footer() {
  const whatsappUrl = buildWhatsAppUrl(
    'Hi Garments One! I was browsing your website and wanted to ask about a pattern / custom order. Are you available to chat?'
  );

  return (
    <footer className="border-t border-on-dark-line bg-ink text-on-dark">
      <Container className="py-9 md:py-11">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-12">
          {/* Brand column */}
          <div className="md:col-span-5">
            <Logo variant="dark" />
            <p className="mt-3 max-w-[40ch] text-[14px] leading-[1.55] text-on-dark-muted">
              Graded garment patterns, woven and knit consumption costing, custom drafting jobs and studio apparel for pattern makers, merchandisers, tailors and apparel teams.
            </p>
          </div>

          {/* Link columns (max 3) */}
          <div className="grid grid-cols-2 gap-6 sm:grid-cols-3 md:col-span-7">
            <div>
              <h2 className="text-[13px] font-medium text-gold">Explore</h2>
              <ul className="mt-2.5 space-y-1.5 text-[14px] text-on-dark">
                <li>
                  <Link href="/patterns" className="transition-colors duration-150 hover:text-gold hover:underline underline-offset-4">
                    Patterns and kits
                  </Link>
                </li>
                <li>
                  <Link href="/calculator" className="transition-colors duration-150 hover:text-gold hover:underline underline-offset-4">
                    Fabric calculator
                  </Link>
                </li>
                <li>
                  <Link href="/jobs/new" className="transition-colors duration-150 hover:text-gold hover:underline underline-offset-4">
                    Custom job orders
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h2 className="text-[13px] font-medium text-gold">Shop and read</h2>
              <ul className="mt-2.5 space-y-1.5 text-[14px] text-on-dark">
                <li>
                  <Link href="/shop" className="transition-colors duration-150 hover:text-gold hover:underline underline-offset-4">
                    Clothing store
                  </Link>
                </li>
                <li>
                  <Link href="/patterns?type=paid" className="transition-colors duration-150 hover:text-gold hover:underline underline-offset-4">
                    Digital downloads
                  </Link>
                </li>
                <li>
                  <Link href="/journal" className="transition-colors duration-150 hover:text-gold hover:underline underline-offset-4">
                    Industry journal
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h2 className="text-[13px] font-medium text-gold">Support</h2>
              <ul className="mt-2.5 space-y-1.5 text-[14px] text-on-dark">
                <li>
                  <Link href="/account" className="transition-colors duration-150 hover:text-gold hover:underline underline-offset-4">
                    My account
                  </Link>
                </li>
                <li>
                  <Link href="/jobs/new" className="transition-colors duration-150 hover:text-gold hover:underline underline-offset-4">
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

              {/* Social links aligned with Support column */}
              <div className="mt-4 flex items-center gap-2.5" aria-label="Social links">
                <a
                  href="https://www.instagram.com/garmentsone"
                  target="_blank"
                  rel="noreferrer"
                  aria-label="Garments One on Instagram"
                  title="Instagram"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-on-dark-line bg-ink-soft transition-transform duration-150 hover:-translate-y-0.5 hover:border-gold/70"
                >
                  <svg className="h-[18px] w-[18px]" viewBox="0 0 24 24" aria-hidden="true">
                    <defs>
                      <linearGradient id="ig-grad" x1="0%" y1="100%" x2="100%" y2="0%">
                        <stop offset="0%" stopColor="#FD5949" />
                        <stop offset="50%" stopColor="#D6249F" />
                        <stop offset="100%" stopColor="#285AEB" />
                      </linearGradient>
                    </defs>
                    <path
                      fill="url(#ig-grad)"
                      d="M7.75 2h8.5A5.75 5.75 0 0 1 22 7.75v8.5A5.75 5.75 0 0 1 16.25 22h-8.5A5.75 5.75 0 0 1 2 16.25v-8.5A5.75 5.75 0 0 1 7.75 2Zm0 2A3.75 3.75 0 0 0 4 7.75v8.5A3.75 3.75 0 0 0 7.75 20h8.5A3.75 3.75 0 0 0 20 16.25v-8.5A3.75 3.75 0 0 0 16.25 4h-8.5Zm9.5 1.5a1.25 1.25 0 1 1 0 2.5 1.25 1.25 0 0 1 0-2.5ZM12 7a5 5 0 1 1 0 10 5 5 0 0 1 0-10Zm0 2a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z"
                    />
                  </svg>
                </a>

                <a
                  href="https://www.facebook.com/share/1T4vamN6gd/"
                  target="_blank"
                  rel="noreferrer"
                  aria-label="Garments One on Facebook"
                  title="Facebook"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-on-dark-line bg-ink-soft transition-transform duration-150 hover:-translate-y-0.5 hover:border-gold/70"
                >
                  <svg className="h-[18px] w-[18px]" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#1877F2"
                      d="M22 12c0-5.52-4.48-10-10-10S2 6.48 2 12c0 4.99 3.66 9.13 8.44 9.88v-6.99H7.9V12h2.54V9.8c0-2.51 1.49-3.89 3.78-3.89 1.09 0 2.24.19 2.24.19v2.47h-1.26c-1.24 0-1.63.77-1.63 1.56V12h2.78l-.44 2.89h-2.34v6.99C18.34 21.13 22 16.99 22 12Z"
                    />
                  </svg>
                </a>

                <a
                  href="https://youtube.com/@garmentsone?si=6n6--ymMrzz8aTYS"
                  target="_blank"
                  rel="noreferrer"
                  aria-label="Garments One on YouTube"
                  title="YouTube"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-on-dark-line bg-ink-soft transition-transform duration-150 hover:-translate-y-0.5 hover:border-gold/70"
                >
                  <svg className="h-[18px] w-[18px]" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#FF0000"
                      d="M23.5 6.19a3.02 3.02 0 0 0-2.12-2.14C19.5 3.5 12 3.5 12 3.5s-7.5 0-9.38.55A3.02 3.02 0 0 0 .5 6.19C0 8.08 0 12 0 12s0 3.92.5 5.81a3.02 3.02 0 0 0 2.12 2.14c1.88.55 9.38.55 9.38.55s7.5 0 9.38-.55a3.02 3.02 0 0 0 2.12-2.14C24 15.92 24 12 24 12s0-3.92-.5-5.81Z"
                    />
                    <path fill="#FFFFFF" d="M9.6 15.57V8.43L15.82 12 9.6 15.57Z" />
                  </svg>
                </a>

                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noreferrer"
                  aria-label="Chat with Garments One on WhatsApp"
                  title="WhatsApp"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-on-dark-line bg-ink-soft transition-transform duration-150 hover:-translate-y-0.5 hover:border-gold/70"
                >
                  <svg className="h-[18px] w-[18px]" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#25D366"
                      d="M12.04 2a9.94 9.94 0 0 0-8.48 15.16L2 22l4.98-1.52A9.96 9.96 0 1 0 12.04 2Zm5.8 14.08c-.25.7-1.44 1.34-2 1.42-.52.08-1.18.11-1.9-.12-.44-.14-1-.33-1.72-.64-3.02-1.3-4.99-4.35-5.14-4.55-.15-.2-1.23-1.64-1.23-3.12 0-1.48.78-2.21 1.05-2.51.28-.3.6-.38.8-.38.2 0 .4 0 .58.01.18.01.43-.07.68.52.25.6.85 2.08.93 2.23.08.15.13.33.03.53-.1.2-.15.33-.3.5-.15.18-.32.4-.45.53-.15.15-.3.31-.13.61.18.3.78 1.29 1.68 2.09 1.15 1.03 2.13 1.35 2.43 1.5.3.15.48.13.65-.08.18-.2.75-.88.95-1.18.2-.3.4-.25.68-.15.28.1 1.75.83 2.05.98.3.15.5.23.58.35.07.13.07.73-.18 1.43Z"
                    />
                  </svg>
                </a>
              </div>
            </div>
          </div>
        </div>

        {/* Contact details */}
        <div className="mt-6 border-t border-on-dark-line pt-5">
          <h2 className="text-[13px] font-medium text-gold">Contact Us</h2>

          <div className="mt-2.5 grid grid-cols-1 gap-4 text-[13px] leading-[1.55] text-on-dark-muted md:grid-cols-12">
            <div className="md:col-span-6">
              <p className="font-medium text-on-dark">Address</p>
              <p>
                No. 10, Roopena Agrahara, 7th Main Road, Near NGR Layout, Bommanahalli, Bengaluru,
                Bengaluru Urban, Karnataka - 560068.
              </p>
            </div>

            <div className="md:col-span-3">
              <p className="font-medium text-on-dark">Phone</p>
              <a
                href="tel:9902501801"
                className="transition-colors duration-150 hover:text-gold hover:underline underline-offset-4"
              >
                9902501801
              </a>
            </div>

            <div className="md:col-span-3">
              <p className="font-medium text-on-dark">Email</p>
              <a
                href="mailto:mail@garmentsone.com"
                className="transition-colors duration-150 hover:text-gold hover:underline underline-offset-4"
              >
                mail@garmentsone.com
              </a>
            </div>
          </div>
        </div>

        {/* Bottom legal bar */}
        <div className="mt-8 border-t border-on-dark-line pt-5 text-[13px] text-on-dark-muted">
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
            <p>© 2026 Garment One Research and Development Private Limited. All rights reserved.</p>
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
          <p className="mt-2 max-w-[85ch] text-[12px] leading-[1.5] text-on-dark-muted/85">
            Garment One Research and Development Private Limited is a proprietary brand identity. The name, logo, and pattern assets are protected intellectual property and may not be used, reproduced, or modified without prior written permission.
          </p>

          {/* Studio credits */}
          <div className="mt-5 flex flex-col items-center gap-2.5 border-t border-on-dark-line/70 pt-5 text-center">
            <div className="flex items-center gap-3 text-[10px] font-medium uppercase tracking-[0.22em] text-on-dark-subtle">
              <span className="h-[1px] w-6 bg-gold/70" aria-hidden="true" />
              <span>Engineered with passion for fine garments</span>
              <span className="h-[1px] w-6 bg-gold/70" aria-hidden="true" />
            </div>
            <a
              href="https://barakahai.com/"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Designed and developed by BarakahAI"
              className="inline-flex items-center gap-3 rounded-full border border-gold/40 bg-ink-soft/90 px-5 py-1.5 shadow-[0_0_20px_-6px_rgba(233,185,46,0.28)] transition-all duration-200 hover:-translate-y-0.5 hover:border-gold/75 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
            >
              <span className="text-[11px] font-medium uppercase tracking-[0.18em] text-on-dark-muted">
                Designed &amp; Developed by
              </span>
              <span className="h-3.5 w-[1px] bg-on-dark-line" aria-hidden="true" />
              <span className="text-[13px] font-bold tracking-tight text-on-dark">
                Barakah<span className="text-gold">AI</span>
              </span>
            </a>
          </div>
        </div>
      </Container>
    </footer>
  );
}
