'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { AuthGate } from '@/components/features/auth/AuthGate';
import { Container } from '@/components/layout/Container';
import { cn } from '@/lib/cn';

const ACCOUNT_NAV = [
  { href: '/account', label: 'Profile', exact: true },
  { href: '/account/orders', label: 'Orders', exact: false },
  { href: '/account/downloads', label: 'Downloads', exact: true },
  { href: '/account/wishlist', label: 'Wishlist', exact: true },
  { href: '/account/addresses', label: 'Addresses', exact: true },
  { href: '/account/jobs', label: 'Job orders', exact: false },
];

export function AccountShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  return (
    <div className="py-[44px] md:py-[64px]">
      <Container>
        <AuthGate
          title="Sign in to view your account"
          description="Access your profile, order tracking, downloaded patterns, saved wishlist, addresses and job enquiries."
        >
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
            {/* Sidebar on desktop, horizontal tabs on mobile */}
            <aside className="lg:col-span-3">
              <nav
                aria-label="Account navigation"
                className="flex gap-1 overflow-x-auto border-b border-line pb-2 lg:flex-col lg:border-b-0 lg:border-r lg:pb-0 lg:pr-4"
              >
                {ACCOUNT_NAV.map((item) => {
                  const active = item.exact
                    ? pathname === item.href
                    : pathname === item.href || pathname.startsWith(`${item.href}/`);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={cn(
                        'whitespace-nowrap rounded-[4px] px-3.5 py-2.5 text-[14px] font-bold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink',
                        active
                          ? 'bg-cream text-ink border border-line'
                          : 'text-muted hover:bg-cream hover:text-ink border border-transparent'
                      )}
                    >
                      {item.label}
                    </Link>
                  );
                })}
              </nav>
            </aside>

            <div className="lg:col-span-9">{children}</div>
          </div>
        </AuthGate>
      </Container>
    </div>
  );
}
