import Image from 'next/image';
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
        'inline-flex items-center focus-visible:outline-2 focus-visible:outline-offset-4',
        isDark
          ? 'rounded-[6px] bg-white px-3.5 py-2 focus-visible:outline-gold'
          : 'focus-visible:outline-ink',
        className
      )}
    >
      <Image
        src="/logo.png"
        alt="Garments One Research & Development Pvt. Ltd."
        width={3189}
        height={598}
        priority
        className="h-[34px] w-auto object-contain md:h-[40px]"
      />
    </Link>
  );
}
