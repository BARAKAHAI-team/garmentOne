import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { Badge } from './Badge';
import { cn } from '@/lib/cn';

export function SectionHeading({
  kicker,
  title,
  description,
  actionLabel,
  actionHref,
  dark = false,
  className,
}: {
  kicker?: string;
  title: string;
  description?: string;
  actionLabel?: string;
  actionHref?: string;
  dark?: boolean;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'flex flex-col justify-between gap-4 sm:flex-row sm:items-end',
        className
      )}
    >
      <div className="max-w-2xl">
        {kicker && (
          <div className="mb-2.5">
            <Badge variant={dark ? 'ink' : 'gold'} className={dark ? 'border-on-dark-line text-gold' : ''}>
              {kicker}
            </Badge>
          </div>
        )}
        <h2
          className={cn(
            'text-[28px] font-black leading-[1.1] tracking-[-0.03em] md:text-[34px]',
            dark ? 'text-on-dark' : 'text-ink'
          )}
        >
          {title}
        </h2>
        {description && (
          <p
            className={cn(
              'mt-2.5 text-[15px] leading-relaxed',
              dark ? 'text-on-dark-muted' : 'text-muted'
            )}
          >
            {description}
          </p>
        )}
      </div>

      {actionLabel && actionHref && (
        <Link
          href={actionHref}
          className={cn(
            'group inline-flex items-center gap-1.5 text-[14px] font-bold whitespace-nowrap transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-4',
            dark
              ? 'text-gold hover:text-gold-hover focus-visible:outline-gold'
              : 'text-gold-text hover:text-ink focus-visible:outline-ink'
          )}
        >
          <span>{actionLabel}</span>
          <ArrowRight
            className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-1"
            strokeWidth={1.75}
            aria-hidden="true"
          />
        </Link>
      )}
    </div>
  );
}
