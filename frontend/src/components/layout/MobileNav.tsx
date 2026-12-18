'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Drawer } from '@/components/ui/Drawer';
import { Button, buttonClasses } from '@/components/ui/Button';
import { useAuth, useRequireAuth } from '@/context/AuthProvider';
import { useBag } from '@/context/BagProvider';
import { cn } from '@/lib/cn';

const NAV_LINKS = [
  { href: '/patterns', label: 'Patterns' },
  { href: '/calculator', label: 'Calculator' },
  { href: '/jobs/new', label: 'Custom Jobs' },
  { href: '/shop', label: 'Shop' },
  { href: '/journal', label: 'Journal' },
];

export function MobileNav({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, status, isAdmin, openLogin, logout } = useAuth();
  const requireAuth = useRequireAuth();
  const { itemCount, hydrated } = useBag();

  const navigateProtected = (href: string) => {
    onOpenChange(false);
    requireAuth(() => router.push(href));
  };

  const bagCount = status === 'authenticated' && hydrated ? itemCount : 0;

  return (
    <Drawer open={open} onOpenChange={onOpenChange} title="Navigation" side="left">
      <nav aria-label="Mobile navigation" className="flex flex-col divide-y divide-line">
        {NAV_LINKS.map((item) => {
          const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => onOpenChange(false)}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'flex min-h-[48px] items-center justify-between py-3 text-[18px] font-medium transition-colors duration-150',
                active ? 'text-gold-text' : 'text-ink hover:text-gold-text'
              )}
            >
              <span>{item.label}</span>
              {active && <span className="h-2 w-2 rounded-full bg-gold" aria-hidden="true" />}
            </Link>
          );
        })}

        <button
          type="button"
          onClick={() => navigateProtected('/bag')}
          className="flex min-h-[48px] w-full items-center justify-between py-3 text-left text-[18px] font-medium text-ink hover:text-gold-text cursor-pointer"
        >
          <span>Bag</span>
          {bagCount > 0 && (
            <span className="tabular-nums text-[15px] font-semibold text-gold-text">
              {bagCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => navigateProtected('/account/wishlist')}
          className="flex min-h-[48px] w-full items-center py-3 text-left text-[18px] font-medium text-ink hover:text-gold-text cursor-pointer"
        >
          <span>Wishlist</span>
        </button>

        {isAdmin && (
          <Link
            href="/admin"
            onClick={() => onOpenChange(false)}
            className="flex min-h-[48px] items-center justify-between py-3 text-[18px] font-medium text-gold-text"
          >
            <span>Admin dashboard</span>
          </Link>
        )}
      </nav>

      <div className="mt-6 border-t border-line pt-5">
        {status === 'authenticated' && user ? (
          <div className="space-y-3">
            <div>
              <p className="text-[15px] font-semibold text-ink">{user.name}</p>
              <p className="text-[13px] text-muted">{user.email || user.phone}</p>
            </div>
            <div className="flex flex-col gap-2">
              <Link
                href="/account"
                onClick={() => onOpenChange(false)}
                className={buttonClasses({ variant: 'secondary', className: 'w-full' })}
              >
                My account
              </Link>
              <Button
                variant="danger-text"
                className="w-full"
                onClick={() => {
                  logout();
                  onOpenChange(false);
                }}
              >
                Sign out
              </Button>
            </div>
          </div>
        ) : (
          <Button
            variant="primary"
            className="w-full"
            onClick={() => {
              onOpenChange(false);
              openLogin();
            }}
          >
            Sign in
          </Button>
        )}
      </div>
    </Drawer>
  );
}
