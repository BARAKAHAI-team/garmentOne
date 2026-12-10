import Link from 'next/link';
import { cn } from '@/lib/cn';

interface LogoProps {
  variant?: 'light' | 'dark';
  className?: string;
}

export function Logo({ variant = 'light', className }: LogoProps) {
  const isDark = variant === 'dark';

  return (
    <Link
      href="/"
      aria-label="Garments One home"
      className={cn(
        'inline-block whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-4',
        isDark ? 'focus-visible:outline-gold' : 'focus-visible:outline-ink',
        className
      )}
    >
      <span
        className={cn(
          'block text-[21px] md:text-[25px] font-black leading-none tracking-[-1px]',
          isDark ? 'text-on-dark' : 'text-ink'
        )}
      >
        GARMENTS<span className={isDark ? 'text-gold' : 'text-gold-deep'}>ONE</span>
      </span>
      <span
        className={cn(
          'mt-[2px] block text-[9px] font-bold leading-none tracking-[2px]',
          isDark ? 'text-tagline-dark' : 'text-tagline-light'
        )}
      >
        THE GARMENT INDUSTRY HUB
      </span>
    </Link>
  );
}
