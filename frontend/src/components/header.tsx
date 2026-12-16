'use client';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { LogOut, Menu, UserRound, X, PenLine } from 'lucide-react';
import { useState } from 'react';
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
  const [open, setOpen] = useState(false);
  const active = path.startsWith('/admin')
    ? ''
    : path === '/market-rates'
      ? 'Market rates'
      : search.get('kind') === 'news'
        ? 'Industry news'
        : search.get('kind') === 'blog'
          ? 'Blog'
          : 'Journal';
  const links = [
    ['Journal', '/journal'],
    ['Blog', '/journal?kind=blog'],
    ['Industry news', '/journal?kind=news'],
    ['Market rates', '/market-rates'],
  ];
  const next = path === '/sign-in' ? '/journal' : path + (search.size ? '?' + search.toString() : '');
  return (
    <header className="mast">
      <div className="shell mast-inner">
        <Logo />
        <nav id="menu" aria-label="Main" className={'main-nav ' + (open ? 'expanded' : '')}>
          {links.map(([text, href]) => (
            <Link
              key={href}
              href={href}
              aria-current={active === text ? 'page' : undefined}
              onClick={() => setOpen(false)}
            >
              {text}
            </Link>
          ))}
          {profile?.role === 'admin' && (
            <Link className="mobile-edit" href="/admin/journal" onClick={() => setOpen(false)}>
              Manage journal
            </Link>
          )}
        </nav>
        <div className="flex items-center gap-2">
          {profile?.role === 'admin' && (
            <Button asChild size="sm" variant="outline" className="desktop-edit">
              <Link href="/admin/journal">
                <PenLine /> Admin
              </Link>
            </Button>
          )}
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
          <Button
            variant="ghost"
            className="menu-btn"
            size="icon"
            onClick={() => setOpen(!open)}
            aria-expanded={open}
            aria-controls="menu"
            aria-label="Toggle navigation"
          >
            {open ? <X /> : <Menu />}
          </Button>
        </div>
      </div>
    </header>
  );
}
