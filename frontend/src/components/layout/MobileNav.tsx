'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Calculator,
  FileSpreadsheet,
  Heart,
  LayoutDashboard,
  Newspaper,
  Scissors,
  ShoppingBag,
} from 'lucide-react';
import { Drawer } from '@/components/ui/Drawer';
import { Button, buttonClasses } from '@/components/ui/Button';
import { useAuth, useRequireAuth } from '@/context/AuthProvider';
import { useBag } from '@/context/BagProvider';
import { cn } from '@/lib/cn';

const NAV_LINKS = [
  { href: '/patterns', label: 'Patterns & Kits', icon: Scissors },
  { href: '/calculator', label: 'Calculator', icon: Calculator },
  { href: '/jobs/new', label: 'Custom Jobs', icon: FileSpreadsheet },
  { href: '/shop', label: 'Shop', icon: ShoppingBag },
  { href: '/journal', label: 'Industry Journal', icon: Newspaper },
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
      <nav aria-label="Mobile navigation" className="flex flex-col gap-1">
        {NAV_LINKS.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => onOpenChange(false)}
              className={cn(
                'flex h-11 items-center gap-3 rounded-[6px] px-3 text-[15px] font-bold transition-colors duration-150',
                active
                  ? 'border border-line bg-cream text-ink'
                  : 'text-ink hover:bg-cream'
              )}
            >
              <Icon className="h-4 w-4 text-muted" strokeWidth={1.7} aria-hidden="true" />
              <span>{item.label}</span>
            </Link>
          );
        })}

        <div className="my-3 border-t border-line pt-3">
          <button
            type="button"
            onClick={() => navigateProtected('/account/wishlist')}
            className="flex h-11 w-full items-center gap-3 rounded-[6px] px-3 text-left text-[15px] font-bold text-ink transition-colors duration-150 hover:bg-cream cursor-pointer"
          >
            <Heart className="h-4 w-4 text-muted" strokeWidth={1.7} aria-hidden="true" />
            <span>Saved wishlist</span>
          </button>
          <button
            type="button"
            onClick={() => navigateProtected('/bag')}
            className="flex h-11 w-full items-center gap-3 rounded-[6px] px-3 text-left text-[15px] font-bold text-ink transition-colors duration-150 hover:bg-cream cursor-pointer"
          >
            <ShoppingBag className="h-4 w-4 text-muted" strokeWidth={1.7} aria-hidden="true" />
            <span>
              Bag
              {bagCount > 0 && (
                <sup className="ml-0.5 -top-1.5 text-[11px] font-black text-gold-text">
                  {bagCount}
                </sup>
              )}
            </span>
          </button>
        </div>

        <div className="space-y-2 border-t border-line pt-4">
          {status === 'authenticated' && user ? (
            <div className="space-y-2">
              {isAdmin && (
                <Link
                  href="/admin"
                  onClick={() => onOpenChange(false)}
                  className={buttonClasses({ variant: 'gold-outline', className: 'w-full' })}
                >
                  <LayoutDashboard className="h-4 w-4" strokeWidth={1.7} aria-hidden="true" />
                  Admin Dashboard
                </Link>
              )}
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
