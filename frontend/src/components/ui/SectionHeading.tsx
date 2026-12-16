import Link from 'next/link';
import { cn } from '@/lib/cn';

export function SectionHeading({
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
        <h2
          className={cn(
            'font-heading-section',
            dark ? 'text-on-dark' : 'text-ink'
          )}
        >
          {title}
        </h2>
        {description && (
          <p
            className={cn(
              'mt-3 text-[16px] leading-[1.6]',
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
            'inline-flex items-center text-[15px] font-medium underline underline-offset-4 whitespace-nowrap transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-4',
            dark
              ? 'text-gold hover:text-on-dark focus-visible:outline-gold'
              : 'text-gold-text hover:text-ink focus-visible:outline-gold'
          )}
        >
          {actionLabel}
        </Link>
      )}
    </div>
  );
}
