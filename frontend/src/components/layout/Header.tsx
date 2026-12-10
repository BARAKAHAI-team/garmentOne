'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Suspense, useEffect, useRef, useState } from 'react';
import { ChevronDown, Heart, Menu, User } from 'lucide-react';
import { Container } from './Container';
import { Logo } from './Logo';
import { buttonClasses } from '@/components/ui/Button';
import { useAuth, useRequireAuth } from '@/context/AuthProvider';
import { useBag } from '@/context/BagProvider';
import { cn } from '@/lib/cn';

const MobileNav = dynamic(
  () => import('./MobileNav').then((m) => m.MobileNav),
  { ssr: false }
);

const NAV_LINKS = [
  { href: '/patterns', label: 'Patterns & Kits' },
  { href: '/calculator', label: 'Calculator' },
  { href: '/jobs/new', label: 'Custom Jobs' },
  { href: '/shop', label: 'Shop' },
  { href: '/journal', label: 'Industry News' },
];

function DesktopNavLinks({ active }: { active: boolean }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Primary navigation" className="ml-auto hidden items-center gap-5 lg:flex">
      {NAV_LINKS.map((item) => {
        const isCurrent =
          active && (pathname === item.href || pathname.startsWith(`${item.href}/`));
        return (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              'text-[13px] font-bold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ink',
              isCurrent
                ? 'text-gold-text underline underline-offset-4'
                : 'text-ink hover:text-gold-text'
            )}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

function DesktopNavFallback() {
  return (
    <nav aria-label="Primary navigation" className="ml-auto hidden items-center gap-5 lg:flex">
      {NAV_LINKS.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          className="text-[13px] font-bold text-ink transition-colors duration-150 hover:text-gold-text"
        >
          {item.label}
        </Link>
      ))}
    </nav>
  );
}

export function Header() {
  const router = useRouter();
  const { user, status, openLogin, logout } = useAuth();
  const requireAuth = useRequireAuth();
  const { itemCount, hydrated } = useBag();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!accountMenuOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setAccountMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAccountMenuOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [accountMenuOpen]);

  const handleBagClick = () => {
    requireAuth(() => router.push('/bag'));
  };

  const handleWishlistClick = () => {
    requireAuth(() => router.push('/account/wishlist'));
  };

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-white">
      <Container className="flex h-[68px] items-center gap-4 lg:gap-6">
        <Logo variant="light" />

        <Suspense fallback={<DesktopNavFallback />}>
          <DesktopNavLinks active />
        </Suspense>

        <div className="ml-auto flex items-center gap-2 lg:ml-0">
          <Link
            href="/jobs/new"
            className={buttonClasses({
              variant: 'secondary',
              size: 'sm',
              className: 'hidden sm:inline-flex',
            })}
          >
            Get a Quote
          </Link>

          <button
            type="button"
            onClick={handleWishlistClick}
            aria-label="Wishlist"
            className="flex h-11 w-11 items-center justify-center rounded-[4px] border border-transparent text-ink transition-colors duration-150 hover:border-line hover:bg-cream focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink cursor-pointer"
          >
            <Heart className="h-[18px] w-[18px]" strokeWidth={1.5} aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={handleBagClick}
            className="inline-flex h-11 items-center rounded-[4px] border border-line bg-white px-3 text-[13px] font-bold text-ink transition-colors duration-150 hover:border-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink cursor-pointer whitespace-nowrap"
          >
            Bag ({hydrated ? itemCount : 0})
          </button>

          {status === 'authenticated' && user ? (
            <div ref={menuRef} className="relative hidden sm:block">
              <button
                type="button"
                aria-expanded={accountMenuOpen}
                aria-haspopup="menu"
                onClick={() => setAccountMenuOpen((o) => !o)}
                className="inline-flex h-11 items-center gap-1.5 rounded-[4px] border border-line bg-white px-3 text-[13px] font-bold text-ink transition-colors duration-150 hover:border-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink cursor-pointer"
              >
                <User className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                <span className="max-w-[100px] truncate">{user.name.split(' ')[0]}</span>
                <ChevronDown className="h-3.5 w-3.5 text-muted" strokeWidth={1.5} aria-hidden="true" />
              </button>

              {accountMenuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 mt-1.5 w-48 rounded-[6px] border border-line bg-white py-1.5 animate-g1-panel-in"
                >
                  <Link
                    role="menuitem"
                    href="/account"
                    onClick={() => setAccountMenuOpen(false)}
                    className="block px-4 py-2 text-[13px] font-bold text-ink hover:bg-cream"
                  >
                    Profile
                  </Link>
                  <Link
                    role="menuitem"
                    href="/account/orders"
                    onClick={() => setAccountMenuOpen(false)}
                    className="block px-4 py-2 text-[13px] font-medium text-ink hover:bg-cream"
                  >
                    Orders
                  </Link>
                  <Link
                    role="menuitem"
                    href="/account/downloads"
                    onClick={() => setAccountMenuOpen(false)}
                    className="block px-4 py-2 text-[13px] font-medium text-ink hover:bg-cream"
                  >
                    Downloads
                  </Link>
                  <Link
                    role="menuitem"
                    href="/account/jobs"
                    onClick={() => setAccountMenuOpen(false)}
                    className="block px-4 py-2 text-[13px] font-medium text-ink hover:bg-cream"
                  >
                    Job orders
                  </Link>
                  <div className="my-1 border-t border-line" />
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setAccountMenuOpen(false);
                      logout();
                    }}
                    className="block w-full px-4 py-2 text-left text-[13px] font-medium text-error hover:bg-cream cursor-pointer"
                  >
                    Sign out
                  </button>
                </div>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={() => openLogin()}
              className={buttonClasses({
                variant: 'primary',
                size: 'sm',
                className: 'hidden sm:inline-flex',
              })}
            >
              Sign in
            </button>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="Open navigation menu"
            className="flex h-11 w-11 items-center justify-center rounded-[4px] border border-line bg-white text-ink transition-colors duration-150 hover:border-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink lg:hidden cursor-pointer"
          >
            <Menu className="h-5 w-5" strokeWidth={1.5} aria-hidden="true" />
          </button>
        </div>
      </Container>

      <MobileNav open={mobileOpen} onOpenChange={setMobileOpen} />
    </header>
  );
}
