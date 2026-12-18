import * as React from 'react';
import { cn } from '@/lib/cn';

export type BadgeVariant = 'gold' | 'ink' | 'cream' | 'outline' | 'success' | 'error';

const VARIANT_CLASSES: Record<BadgeVariant, string> = {
  gold: 'bg-gold-tint text-gold-text border-gold-text/30',
  ink: 'bg-ink text-on-dark border-ink',
  cream: 'bg-cream-warm text-ink border-line',
  outline: 'bg-paper text-muted border-line',
  success: 'bg-success-tint text-success border-success/25',
  error: 'bg-error-tint text-error border-error/25',
};

export function Badge({
  children,
  variant = 'cream',
  className,
}: {
  children: React.ReactNode;
  variant?: BadgeVariant;
  className?: string;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-[6px] border px-2 py-0.5 text-[12px] font-medium whitespace-nowrap tabular-nums',
        VARIANT_CLASSES[variant],
        className
      )}
    >
      {children}
    </span>
  );
}
