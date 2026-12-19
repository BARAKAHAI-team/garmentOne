import Image from 'next/image';
import Link from 'next/link';
import { cn } from '@/lib/cn';

interface LogoMarkProps {
  variant?: 'light' | 'dark';
  size?: 'sm' | 'md';
  className?: string;
}

export function LogoMark({
  variant = 'light',
  size = 'md',
  className,
}: LogoMarkProps) {
  const isDark = variant === 'dark';
  const isSmall = size === 'sm';

  return (
    <span
      className={cn(
        'inline-flex items-center select-none',
        isDark && 'rounded-[8px] border border-on-dark-line bg-paper px-3.5 py-1.5',
        className
      )}
    >
      <span
        className={cn(
          'relative inline-flex shrink-0 items-center transition-transform duration-150 group-hover/logo:scale-[1.02]',
          isSmall ? 'h-[48px]' : '-my-1.5 h-[56px] sm:h-[78px]'
        )}
      >
        <Image
          src="/new-logo.png"
          alt="Garments One Research & Development"
          width={2172}
          height={724}
          priority
          className="pointer-events-none h-full w-auto select-none object-contain"
        />
      </span>
    </span>
  );
}

interface LogoProps {
  variant?: 'light' | 'dark';
  className?: string;
}

export function Logo({ variant = 'light', className }: LogoProps) {
  return (
    <Link
      href="/"
      aria-label="Garment One home"
      className={cn(
        'group/logo inline-flex items-center focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-gold',
        className
      )}
    >
      <LogoMark variant={variant} />
    </Link>
  );
}
