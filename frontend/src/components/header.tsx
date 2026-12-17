'use client';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { LayoutDashboard, LogOut, UserRound } from 'lucide-react';
import { useSession } from './session';
import { Button } from './ui/button';

export function Logo() {
  return (
    <Link href="/" className="wordmark" aria-label="Garments One home">
      <svg viewBox="0 0 36 36" width="36" height="36" fill="none" aria-hidden>
        <rect width="36" height="36" rx="8" fill="#efbf40" />
        <g stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
          <path d="M9 7h18M9 29h18M11 10v16M25 10v16M11 13l14-3M11 18l14-3M11 23l14-3M11 26l14-2" />
        </g>
      </svg>
      <span>
        GARMENTS<strong>ONE</strong>
        <small>THE GARMENT INDUSTRY HUB</small>
      </span>
    </Link>
  );
}
export function Header() {
  const path = usePathname();
  const search = useSearchParams();
  const { profile, token, signOut, loading } = useSession();
  const inJournal = path === '/journal' || path.startsWith('/journal/') || path === '/market-rates';
  const inAdmin = path === '/admin' || path.startsWith('/admin/');
  const next = path === '/sign-in' || path === '/' ? '/' : path + (search.size ? '?' + search : '');

  return (
    <header className="mast">
      <div className="shell mast-inner">
        <Logo />
        <nav aria-label="Main" className="main-nav">
          <Link href="/" aria-current={path === '/' ? 'page' : undefined}>
            Home
          </Link>
          <Link href="/journal" aria-current={inJournal ? 'page' : undefined}>
            Journal
          </Link>
          {profile?.role === 'admin' && (
            <Link href="/admin" aria-current={inAdmin ? 'page' : undefined}>
              <LayoutDashboard size={16} aria-hidden /> Admin
            </Link>
          )}
        </nav>
        {token ? (
          <Button title="Sign out" aria-label="Sign out" variant="outline" size="icon" onClick={signOut}>
            <LogOut />
          </Button>
        ) : (
          <Button asChild className="login-button" size="sm">
            <Link aria-busy={loading} href={'/sign-in?next=' + encodeURIComponent(next)}>
              <UserRound /> Sign in
            </Link>
          </Button>
        )}
      </div>
    </header>
  );
}
