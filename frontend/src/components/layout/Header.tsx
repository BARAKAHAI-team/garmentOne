'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Suspense, useEffect, useRef, useState } from 'react';
import { ChevronDown, Heart, Menu, ShoppingBag, UserRound } from 'lucide-react';
import { Container } from './Container';
import { Logo } from './Logo';
import { useAuth, useRequireAuth } from '@/context/AuthProvider';
import { useBag } from '@/context/BagProvider';
import { useWishlist } from '@/context/WishlistProvider';
import { cn } from '@/lib/cn';

const MobileNav = dynamic(() => import('./MobileNav').then((m) => m.MobileNav));

const NAV_LINKS = [
  { href: '/patterns', label: 'Patterns' },
  { href: '/calculator', label: 'Calculator' },
  { href: '/jobs/new', label: 'Custom Jobs' },
  { href: '/shop', label: 'Shop' },
  { href: '/journal', label: 'Journal' },
];

function DesktopNavLinks({ active }: { active: boolean }) {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Primary navigation"
      className="hidden flex-1 items-center justify-center gap-7 lg:flex"
    >
      {NAV_LINKS.map((item) => {
        const isCurrent =
          active && (pathname === item.href || pathname.startsWith(`${item.href}/`));
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={isCurrent ? 'page' : undefined}
            className={cn(
              'py-2 text-[15px] font-medium transition-colors duration-150 underline decoration-2 underline-offset-[6px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold',
              isCurrent
                ? 'text-ink decoration-gold'
                : 'text-ink decoration-transparent hover:text-gold-text hover:decoration-gold-text'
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
    <nav
      aria-label="Primary navigation"
      className="hidden flex-1 items-center justify-center gap-7 lg:flex"
    >
      {NAV_LINKS.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          className="py-2 text-[15px] font-medium text-ink underline decoration-transparent decoration-2 underline-offset-[6px] hover:text-gold-text"
        >
          {item.label}
        </Link>
      ))}
    </nav>
  );
}

export function Header() {
  const router = useRouter();
  const { user, status, isAdmin, openLogin, logout } = useAuth();
  const requireAuth = useRequireAuth();
  const { itemCount, hydrated: bagHydrated } = useBag();
  const { items: wishlistItems, hydrated: wishlistHydrated } = useWishlist();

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

  const isAuthenticated = status === 'authenticated';
  const bagCount = isAuthenticated && bagHydrated ? itemCount : 0;
  const wishlistCount = isAuthenticated && wishlistHydrated ? wishlistItems.length : 0;

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-paper">
      <Container className="flex h-[72px] items-center justify-between gap-4">
        <div className="shrink-0">
          <Logo variant="light" />
        </div>

        <Suspense fallback={<DesktopNavFallback />}>
          <DesktopNavLinks active />
        </Suspense>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={handleWishlistClick}
            aria-label={`Saved wishlist (${wishlistCount})`}
            className="relative flex h-11 w-11 items-center justify-center rounded-[6px] text-ink transition-colors duration-150 hover:text-gold-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold cursor-pointer"
          >
            <Heart
              className="h-5 w-5"
              strokeWidth={1.5}
              fill={wishlistCount > 0 ? 'var(--gold-500)' : 'none'}
              aria-hidden="true"
            />
            {wishlistCount > 0 && (
              <span className="absolute right-1.5 top-1.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-ink px-1 text-[11px] font-semibold leading-none text-paper tabular-nums">
                {wishlistCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={handleBagClick}
            aria-label={`Shopping bag (${bagCount} items)`}
            className="relative inline-flex h-11 items-center gap-2 rounded-[6px] px-2.5 text-[15px] font-medium text-ink transition-colors duration-150 hover:text-gold-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold cursor-pointer whitespace-nowrap"
          >
            <ShoppingBag className="h-5 w-5" strokeWidth={1.5} aria-hidden="true" />
            <span className="hidden sm:inline">Bag</span>
            {bagCount > 0 && (
              <span className="flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-ink px-1 text-[11px] font-semibold leading-none text-paper tabular-nums">
                {bagCount}
              </span>
            )}
          </button>

          {isAdmin && (
            <Link
              href="/admin"
              className="hidden h-8 items-center rounded-[6px] border border-gold-text/30 bg-gold-tint px-2.5 text-[13px] font-medium text-gold-text transition-colors duration-150 hover:border-gold-text hover:text-ink sm:inline-flex"
            >
              Admin
            </Link>
          )}

          {status === 'authenticated' && user ? (
            <div ref={menuRef} className="relative hidden sm:block">
              <button
                type="button"
                aria-expanded={accountMenuOpen}
                aria-haspopup="menu"
                onClick={() => setAccountMenuOpen((o) => !o)}
                className="inline-flex h-11 items-center gap-1.5 rounded-[6px] px-2.5 text-[15px] font-medium text-ink transition-colors duration-150 hover:text-gold-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold cursor-pointer"
              >
                <UserRound className="h-5 w-5" strokeWidth={1.5} aria-hidden="true" />
                <span className="max-w-[96px] truncate">{user.name.split(' ')[0]}</span>
                <ChevronDown
                  className={cn(
                    'h-4 w-4 text-muted transition-transform duration-150',
                    accountMenuOpen && 'rotate-180'
                  )}
                  strokeWidth={1.5}
                  aria-hidden="true"
                />
              </button>

              {accountMenuOpen && (
                <div
                  role="menu"
                  className="animate-g1-panel-in absolute right-0 mt-2 w-56 rounded-[10px] border border-line bg-paper py-1.5 shadow-[var(--shadow-floating)]"
                >
                  <div className="border-b border-line px-4 py-2.5">
                    <p className="truncate text-[14px] font-semibold text-ink">{user.name}</p>
                    <p className="truncate text-[13px] text-muted">{user.email || user.phone}</p>
                  </div>
                  <Link
                    role="menuitem"
                    href="/account"
                    onClick={() => setAccountMenuOpen(false)}
                    className="block px-4 py-2.5 text-[14px] font-medium text-ink hover:bg-cream"
                  >
                    Profile
                  </Link>
                  <Link
                    role="menuitem"
                    href="/account/orders"
                    onClick={() => setAccountMenuOpen(false)}
                    className="block px-4 py-2.5 text-[14px] text-ink hover:bg-cream"
                  >
                    Orders
                  </Link>
                  <Link
                    role="menuitem"
                    href="/account/downloads"
                    onClick={() => setAccountMenuOpen(false)}
                    className="block px-4 py-2.5 text-[14px] text-ink hover:bg-cream"
                  >
                    Downloads
                  </Link>
                  <Link
                    role="menuitem"
                    href="/account/jobs"
                    onClick={() => setAccountMenuOpen(false)}
                    className="block px-4 py-2.5 text-[14px] text-ink hover:bg-cream"
                  >
                    Job orders
                  </Link>
                  {isAdmin && (
                    <Link
                      role="menuitem"
                      href="/admin"
                      onClick={() => setAccountMenuOpen(false)}
                      className="block px-4 py-2.5 text-[14px] font-medium text-gold-text hover:bg-gold-tint"
                    >
                      Admin dashboard
                    </Link>
                  )}
                  <div className="my-1 border-t border-line" />
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setAccountMenuOpen(false);
                      logout();
                    }}
                    className="block w-full px-4 py-2.5 text-left text-[14px] font-medium text-error hover:bg-error-tint cursor-pointer"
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
              className="hidden h-11 items-center justify-center rounded-[10px] bg-ink px-4 text-[14px] font-semibold text-paper transition-colors duration-150 hover:bg-ink-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold sm:inline-flex cursor-pointer"
            >
              Sign in
            </button>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="Open navigation menu"
            className="flex h-11 w-11 items-center justify-center rounded-[6px] border border-line bg-paper text-ink transition-colors duration-150 hover:border-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold lg:hidden cursor-pointer"
          >
            <Menu className="h-5 w-5" strokeWidth={1.5} aria-hidden="true" />
          </button>
        </div>
      </Container>

      <Suspense fallback={null}>
        <MobileNav open={mobileOpen} onOpenChange={setMobileOpen} />
      </Suspense>
    </header>
  );
}
