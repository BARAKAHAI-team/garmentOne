'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Suspense, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ChevronDown,
  FileText,
  FolderDown,
  Heart,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  UserRound,
} from 'lucide-react';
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
      className="hidden flex-1 items-center justify-center gap-1 lg:flex"
    >
      {NAV_LINKS.map((item) => {
        const isCurrent =
          active && (pathname === item.href || pathname.startsWith(`${item.href}/`));
        return (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              'relative rounded-[6px] px-3.5 py-2 text-[14px] font-bold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink',
              isCurrent ? 'text-ink' : 'text-muted hover:bg-cream hover:text-ink'
            )}
          >
            {item.label}
            {isCurrent && (
              <motion.span
                layoutId="header-nav-pill"
                transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                className="absolute bottom-0.5 left-3.5 right-3.5 h-[2px] bg-gold-deep"
              />
            )}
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
      className="hidden flex-1 items-center justify-center gap-1 lg:flex"
    >
      {NAV_LINKS.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          className="rounded-[6px] px-3.5 py-2 text-[14px] font-bold text-muted hover:bg-cream hover:text-ink"
        >
          {item.label}
        </Link>
      ))}
    </nav>
  );
}

function ToteBagIcon({ className = 'h-[19px] w-[19px]' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M5.2 8.5h13.6l1.1 11.2a1.5 1.5 0 0 1-1.5 1.65H5.6a1.5 1.5 0 0 1-1.5-1.65L5.2 8.5Z"
        stroke="currentColor"
        strokeWidth="1.65"
        strokeLinejoin="round"
      />
      <path
        d="M8.5 8.5V6.6a3.5 3.5 0 1 1 7 0v1.9"
        stroke="currentColor"
        strokeWidth="1.65"
        strokeLinecap="round"
      />
    </svg>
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
    <header className="sticky top-0 z-30 border-b border-line bg-white/95 backdrop-blur-md">
      <Container className="flex h-[72px] items-center justify-between gap-4">
        <div className="shrink-0">
          <Logo variant="light" />
        </div>

        <Suspense fallback={<DesktopNavFallback />}>
          <DesktopNavLinks active />
        </Suspense>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={handleWishlistClick}
            aria-label={`Saved wishlist (${wishlistCount})`}
            className="relative flex h-10 w-10 items-center justify-center rounded-[6px] text-ink transition-colors duration-150 hover:bg-cream focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink cursor-pointer"
          >
            <Heart
              className="h-[19px] w-[19px]"
              strokeWidth={1.65}
              fill={wishlistCount > 0 ? 'var(--color-gold)' : 'none'}
              aria-hidden="true"
            />
            {wishlistCount > 0 && (
              <sup className="absolute right-1.5 top-1.5 text-[10px] font-black leading-none text-gold-text">
                {wishlistCount}
              </sup>
            )}
          </button>

          <button
            type="button"
            onClick={handleBagClick}
            aria-label={`Shopping bag (${bagCount} items)`}
            className="inline-flex h-10 items-center gap-1.5 rounded-[6px] px-3 text-[13px] font-bold text-ink transition-colors duration-150 hover:bg-cream focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink cursor-pointer whitespace-nowrap"
          >
            <ToteBagIcon className="h-[19px] w-[19px]" />
            <span className="hidden sm:inline">
              Bag
              {bagCount > 0 && (
                <sup className="ml-0.5 -top-1.5 text-[11px] font-black text-gold-text">
                  {bagCount}
                </sup>
              )}
            </span>
            {bagCount > 0 && (
              <sup className="-ml-1 -top-1.5 text-[10px] font-black text-gold-text sm:hidden">
                {bagCount}
              </sup>
            )}
          </button>

          <span className="mx-1.5 hidden h-5 w-px bg-line sm:block" aria-hidden="true" />

          {isAdmin && (
            <Link
              href="/admin"
              className="hidden h-9 items-center gap-1.5 rounded-[6px] border border-notice-border bg-gold-tint px-3 text-[12px] font-extrabold text-gold-text transition-colors duration-150 hover:bg-gold hover:text-ink sm:inline-flex"
            >
              <LayoutDashboard className="h-3.5 w-3.5" strokeWidth={1.8} aria-hidden="true" />
              <span>Admin</span>
            </Link>
          )}

          {status === 'authenticated' && user ? (
            <div ref={menuRef} className="relative hidden sm:block">
              <button
                type="button"
                aria-expanded={accountMenuOpen}
                aria-haspopup="menu"
                onClick={() => setAccountMenuOpen((o) => !o)}
                className="inline-flex h-10 items-center gap-2 rounded-[6px] px-3 text-[13px] font-bold text-ink transition-colors duration-150 hover:bg-cream focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink cursor-pointer"
              >
                <UserRound className="h-[18px] w-[18px]" strokeWidth={1.65} aria-hidden="true" />
                <span className="max-w-[96px] truncate">{user.name.split(' ')[0]}</span>
                <ChevronDown
                  className={cn(
                    'h-3.5 w-3.5 text-muted transition-transform duration-150',
                    accountMenuOpen && 'rotate-180'
                  )}
                  strokeWidth={1.7}
                  aria-hidden="true"
                />
              </button>

              <AnimatePresence>
                {accountMenuOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 6, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 4, scale: 0.98 }}
                    transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                    role="menu"
                    className="absolute right-0 mt-2 w-56 rounded-[6px] border border-line bg-white py-1.5 shadow-[var(--shadow-card-hover)]"
                  >
                    <div className="border-b border-line px-4 py-2.5">
                      <p className="truncate text-[13px] font-extrabold text-ink">{user.name}</p>
                      <p className="truncate text-[11px] text-muted">{user.email}</p>
                    </div>
                    <Link
                      role="menuitem"
                      href="/account"
                      onClick={() => setAccountMenuOpen(false)}
                      className="flex items-center gap-2.5 px-4 py-2 text-[13px] font-bold text-ink hover:bg-cream"
                    >
                      <UserRound className="h-4 w-4 text-muted" strokeWidth={1.6} aria-hidden="true" />
                      Profile
                    </Link>
                    <Link
                      role="menuitem"
                      href="/account/orders"
                      onClick={() => setAccountMenuOpen(false)}
                      className="flex items-center gap-2.5 px-4 py-2 text-[13px] font-medium text-ink hover:bg-cream"
                    >
                      <Package className="h-4 w-4 text-muted" strokeWidth={1.6} aria-hidden="true" />
                      Orders
                    </Link>
                    <Link
                      role="menuitem"
                      href="/account/downloads"
                      onClick={() => setAccountMenuOpen(false)}
                      className="flex items-center gap-2.5 px-4 py-2 text-[13px] font-medium text-ink hover:bg-cream"
                    >
                      <FolderDown className="h-4 w-4 text-muted" strokeWidth={1.6} aria-hidden="true" />
                      Downloads
                    </Link>
                    <Link
                      role="menuitem"
                      href="/account/jobs"
                      onClick={() => setAccountMenuOpen(false)}
                      className="flex items-center gap-2.5 px-4 py-2 text-[13px] font-medium text-ink hover:bg-cream"
                    >
                      <FileText className="h-4 w-4 text-muted" strokeWidth={1.6} aria-hidden="true" />
                      Job orders
                    </Link>
                    {isAdmin && (
                      <Link
                        role="menuitem"
                        href="/admin"
                        onClick={() => setAccountMenuOpen(false)}
                        className="flex items-center gap-2.5 px-4 py-2 text-[13px] font-bold text-gold-text hover:bg-gold-tint"
                      >
                        <LayoutDashboard className="h-4 w-4" strokeWidth={1.7} aria-hidden="true" />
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
                      className="flex w-full items-center gap-2.5 px-4 py-2 text-left text-[13px] font-medium text-error hover:bg-error-tint cursor-pointer"
                    >
                      <LogOut className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
                      Sign out
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => openLogin()}
              className="hidden h-9 items-center justify-center rounded-[6px] bg-ink px-4 text-[13px] font-bold text-on-dark transition-colors duration-150 hover:bg-ink-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink sm:inline-flex cursor-pointer"
            >
              Sign in
            </button>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="Open navigation menu"
            className="flex h-10 w-10 items-center justify-center rounded-[6px] border border-line bg-white text-ink transition-colors duration-150 hover:border-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink lg:hidden cursor-pointer"
          >
            <Menu className="h-5 w-5" strokeWidth={1.7} aria-hidden="true" />
          </button>
        </div>
      </Container>

      <Suspense fallback={null}>
        <MobileNav open={mobileOpen} onOpenChange={setMobileOpen} />
      </Suspense>
    </header>
  );
}
