'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Drawer } from '@/components/ui/Drawer';
import { Button, buttonClasses } from '@/components/ui/Button';
import { useAuth, useRequireAuth } from '@/context/AuthProvider';
import { useBag } from '@/context/BagProvider';
import { cn } from '@/lib/cn';

const NAV_LINKS = [
  { href: '/patterns', label: 'Patterns & Kits' },
  { href: '/calculator', label: 'Calculator' },
  { href: '/jobs/new', label: 'Custom Jobs' },
  { href: '/shop', label: 'Shop' },
  { href: '/journal', label: 'Industry News' },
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
  const { user, status, openLogin, logout } = useAuth();
  const requireAuth = useRequireAuth();
  const { itemCount, hydrated } = useBag();

  const navigateProtected = (href: string) => {
    onOpenChange(false);
    requireAuth(() => router.push(href));
  };

  return (
    <Drawer open={open} onOpenChange={onOpenChange} title="Menu" side="left">
      <nav aria-label="Mobile navigation" className="flex flex-col gap-1">
        {NAV_LINKS.map((item) => {
          const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => onOpenChange(false)}
              className={cn(
                'flex h-11 items-center rounded-[4px] px-3 text-[15px] font-bold transition-colors duration-150',
                active ? 'bg-cream text-ink underline underline-offset-4' : 'text-ink hover:bg-cream'
              )}
            >
              {item.label}
            </Link>
          );
        })}

        <div className="my-3 border-t border-line pt-3">
          <button
            type="button"
            onClick={() => navigateProtected('/account/wishlist')}
            className="flex h-11 w-full items-center justify-between rounded-[4px] px-3 text-left text-[15px] font-bold text-ink transition-colors duration-150 hover:bg-cream"
          >
            <span>Wishlist</span>
          </button>
          <button
            type="button"
            onClick={() => navigateProtected('/bag')}
            className="flex h-11 w-full items-center justify-between rounded-[4px] px-3 text-left text-[15px] font-bold text-ink transition-colors duration-150 hover:bg-cream"
          >
            <span>Bag ({hydrated ? itemCount : 0})</span>
          </button>
        </div>

        <div className="space-y-2 border-t border-line pt-4">
          <Link
            href="/jobs/new"
            onClick={() => onOpenChange(false)}
            className={buttonClasses({ variant: 'secondary', className: 'w-full' })}
          >
            Get a Quote
          </Link>

          {status === 'authenticated' && user ? (
            <div className="space-y-2 pt-2">
              <Link
                href="/account"
                onClick={() => onOpenChange(false)}
                className={buttonClasses({ variant: 'primary', className: 'w-full' })}
              >
                Account ({user.name.split(' ')[0]})
              </Link>
              <Button
                variant="ghost"
                className="w-full"
                onClick={() => {
                  logout();
                  onOpenChange(false);
                }}
              >
                Sign out
              </Button>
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
      </nav>
    </Drawer>
  );
}
