import type { Metadata } from 'next';
import { Suspense, type ReactNode } from 'react';
import Link from 'next/link';
import '@fontsource-variable/dm-sans';
import '@fontsource-variable/source-serif-4';
import '@fontsource-variable/source-serif-4/wght-italic.css';
import './globals.css';
import { publicEnv } from '@/lib/env';
import Providers from '@/components/session';
import { Header, Logo } from '@/components/header';

export const metadata: Metadata = {
  metadataBase: new URL(publicEnv.siteUrl),
  title: { default: 'Industry Journal | Garments One', template: '%s | Garments One' },
  description: 'Read garment industry news, practical production guides and textile market rates.',
};
export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <Providers>
          <a className="skip" href="#main">
            Skip to content
          </a>
          {publicEnv.demo && (
            <div className="demo-strip">
              Local demo · Sample articles and rates · Changes reset on restart
            </div>
          )}
          <Suspense
            fallback={
              <header className="mast">
                <div className="shell mast-inner">
                  <Logo />
                </div>
              </header>
            }
          >
            <Header />
          </Suspense>
          <main id="main">
            <Suspense
              fallback={
                <div className="shell py-16" role="status">
                  Loading journal…
                </div>
              }
            >
              {children}
            </Suspense>
          </main>
          <footer className="site-footer">
            <div className="shell">
              <Logo />
              <nav aria-label="Footer">
                <Link href="/journal">Journal</Link>
                <Link href="/market-rates">Market rates</Link>
                <Link href="/admin/journal">Journal admin</Link>
              </nav>
            </div>
          </footer>
        </Providers>
      </body>
    </html>
  );
}
