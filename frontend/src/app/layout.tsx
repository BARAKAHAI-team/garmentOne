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
  title: { default: 'Garments One', template: '%s | Garments One' },
  description: 'Garments One is a platform for the garment industry.',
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
                  Loading…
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
                <Link href="/">Home</Link>
                <Link href="/journal">Journal</Link>
              </nav>
            </div>
          </footer>
        </Providers>
      </body>
    </html>
  );
}
