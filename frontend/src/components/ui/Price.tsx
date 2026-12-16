import { formatINR } from '@/lib/format';
import { cn } from '@/lib/cn';

interface PriceProps {
  amount: number;
  isFree?: boolean;
  className?: string;
}

export function Price({ amount, isFree = false, className }: PriceProps) {
  if (isFree || amount === 0) {
    return (
      <span className={cn('tabular-nums text-[16px] font-semibold text-ink', className)}>
        Free
      </span>
    );
  }
  return (
    <span className={cn('tabular-nums text-[16px] font-semibold text-ink', className)}>
      {formatINR(amount)}
    </span>
  );
}

export function StatusText({
  label,
  tone = 'default',
  className,
}: {
  label: string;
  tone?: 'default' | 'muted' | 'error';
  className?: string;
}) {
  const toneClass =
    tone === 'error' ? 'text-error' : tone === 'muted' ? 'text-muted' : 'text-ink';
  return <span className={cn('text-[14px] font-medium', toneClass, className)}>{label}</span>;
}

export function Notice({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'rounded-[6px] border border-notice-border bg-notice-bg px-4 py-3 text-[14px] leading-relaxed text-notice-text',
        className
      )}
    >
      {children}
    </div>
  );
}
