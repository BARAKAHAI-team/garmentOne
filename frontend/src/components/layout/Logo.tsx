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
          'relative block shrink-0 overflow-hidden transition-transform duration-150 group-hover/logo:scale-[1.02]',
          isSmall ? 'h-[34px] w-[178px]' : 'h-[36px] w-[192px] sm:h-[40px] sm:w-[214px]'
        )}
      >
        <Image
          src="/logo.png"
          alt="Garment One Research & Development"
          width={2250}
          height={2250}
          priority
          className={cn(
            'pointer-events-none absolute max-w-none select-none',
            isSmall
              ? '-left-[12px] -top-[84px] h-[220px] w-[220px]'
              : '-left-[13px] -top-[91px] h-[238px] w-[238px] sm:-left-[15px] sm:-top-[101px] sm:h-[264px] sm:w-[264px]'
          )}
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
