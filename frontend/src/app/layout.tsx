import type { Metadata } from 'next';
import { Archivo, Cinzel, Hanken_Grotesk, Source_Serif_4 } from 'next/font/google';
import './globals.css';
import { Providers } from '@/context/Providers';
import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';

const archivo = Archivo({
  variable: '--font-archivo',
  subsets: ['latin'],
  axes: ['wdth'],
  display: 'swap',
  adjustFontFallback: true,
  fallback: ['Arial Narrow', 'Arial', 'sans-serif'],
});

const hanken = Hanken_Grotesk({
  variable: '--font-hanken',
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  display: 'swap',
  adjustFontFallback: true,
  fallback: ['system-ui', 'sans-serif'],
});

const sourceSerif = Source_Serif_4({
  variable: '--font-serif',
  subsets: ['latin'],
  axes: ['opsz'],
  display: 'swap',
  adjustFontFallback: true,
  fallback: ['Georgia', 'serif'],
});

const cinzel = Cinzel({
  variable: '--font-logo',
  subsets: ['latin'],
  weight: ['600', '700'],
  display: 'swap',
  adjustFontFallback: true,
  fallback: ['Georgia', 'serif'],
});

export const metadata: Metadata = {
  title: {
    default: 'Garment One Private Limited – R&D | Pattern Blocks, Costing and Apparel Studio',
    template: '%s | Garment One Private Limited – R&D',
  },
  description:
    'Garment One Private Limited – R&D: ready-to-cut graded garment patterns, woven and knit consumption calculator, custom job orders, studio apparel and trade journal.',
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      className={`${archivo.variable} ${hanken.variable} ${sourceSerif.variable} ${cinzel.variable} h-full antialiased`}
    >
      <head>
        <link rel="preconnect" href="https://res.cloudinary.com" />
      </head>
      <body className="flex min-h-full flex-col bg-cream text-ink">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-[6px] focus:bg-paper focus:px-4 focus:py-2.5 focus:text-[14px] focus:font-semibold focus:text-ink focus:outline-2 focus:outline-offset-2 focus:outline-gold"
        >
          Skip to main content
        </a>
        <Providers>
          <Header />
          <main id="main-content" className="flex-1">
            {children}
          </main>
          <Footer />
        </Providers>
      </body>
    </html>
  );
}
