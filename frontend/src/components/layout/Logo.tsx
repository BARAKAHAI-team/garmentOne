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
          isSmall ? 'h-[32px]' : 'h-[35px] sm:h-[43px]'
        )}
      >
        <Image
          src="/RnD_logo-trimmed.png"
          alt="Garment One Private Limited – R&D"
          width={240}
          height={45}
          sizes={isSmall ? '180px' : '(max-width: 640px) 190px, 240px'}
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
      aria-label="Garment One Private Limited – R&D home"
      className={cn(
        'group/logo inline-flex items-center focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-gold',
        className
      )}
    >
      <LogoMark variant={variant} />
    </Link>
  );
}
