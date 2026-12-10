import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { cn } from '@/lib/cn';

export function FeatureTile({
  icon,
  title,
  description,
  href,
  linkLabel,
  meta,
  className,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  href: string;
  linkLabel: string;
  meta?: string;
  className?: string;
}) {
  return (
    <Link
      href={href}
      className={cn(
        'group flex h-full flex-col justify-between rounded-[6px] border border-line bg-white p-6 shadow-[var(--shadow-card)] transition-all duration-200 hover:-translate-y-1 hover:border-ink/40 hover:shadow-[var(--shadow-card-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink',
        className
      )}
    >
      <div>
        <div className="flex items-center justify-between gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-[6px] border border-notice-border bg-gold-tint text-gold-text transition-colors duration-200 group-hover:border-gold group-hover:bg-gold group-hover:text-ink">
            {icon}
          </div>
          {meta && (
            <span className="text-[11px] font-bold uppercase tracking-[0.08em] text-muted">
              {meta}
            </span>
          )}
        </div>

        <h3 className="mt-5 text-[18px] font-extrabold tracking-[-0.015em] text-ink">
          {title}
        </h3>
        <p className="mt-2 text-[14px] leading-relaxed text-muted">{description}</p>
      </div>

      <span className="mt-6 inline-flex items-center gap-1.5 text-[13px] font-bold text-gold-text transition-colors duration-150 group-hover:text-ink">
        <span>{linkLabel}</span>
        <ArrowRight
          className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-1"
          strokeWidth={1.75}
          aria-hidden="true"
        />
      </span>
    </Link>
  );
}
