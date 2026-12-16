import Image from 'next/image';
import Link from 'next/link';
import { cn } from '@/lib/cn';

interface LogoProps {
  variant?: 'light' | 'dark';
  className?: string;
}

export function Logo({ className }: LogoProps) {
  return (
    <Link
      href="/"
      aria-label="Garments One home"
      className={cn(
        'inline-flex items-center focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-gold',
        className
      )}
    >
      <Image
        src="/logo.png"
        alt="Garments One Research & Development Pvt. Ltd."
        width={3189}
        height={598}
        sizes="(max-width: 768px) 180px, 224px"
        quality={95}
        priority
        className="h-[30px] w-auto object-contain sm:h-[34px] md:h-[40px]"
      />
    </Link>
  );
}
