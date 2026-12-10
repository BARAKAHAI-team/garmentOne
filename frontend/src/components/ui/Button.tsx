import * as React from 'react';
import { cn } from '@/lib/cn';

export type ButtonVariant =
  | 'primary'
  | 'secondary'
  | 'ghost'
  | 'danger-text'
  | 'outline-dark'
  | 'gold-outline';
export type ButtonSize = 'lg' | 'md' | 'sm';

export function buttonClasses({
  variant = 'primary',
  size = 'md',
  className,
}: {
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
} = {}): string {
  const base =
    'inline-flex items-center justify-center gap-2 rounded-[6px] font-bold transition-all duration-150 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none whitespace-nowrap active:scale-[0.985] focus-visible:outline-2 focus-visible:outline-offset-2';

  const sizes: Record<ButtonSize, string> = {
    lg: 'h-12 px-6 text-[15px]',
    md: 'h-11 px-5 text-[14px]',
    sm: 'h-10 px-4 text-[13px]',
  };

  const variants: Record<ButtonVariant, string> = {
    primary:
      'bg-gradient-to-b from-gold-hover via-gold to-gold-deep/90 text-ink border border-gold-deep/40 shadow-[var(--shadow-gold)] hover:brightness-[1.03] hover:-translate-y-[1px] focus-visible:outline-ink',
    secondary:
      'bg-white text-ink border border-input-border shadow-[var(--shadow-card)] hover:border-ink hover:bg-cream hover:-translate-y-[1px] focus-visible:outline-ink',
    'gold-outline':
      'bg-gold-tint text-gold-text border border-notice-border hover:bg-gold hover:text-ink hover:border-gold-deep focus-visible:outline-ink',
    ghost:
      'bg-transparent text-ink hover:bg-cream-warm/80 hover:text-gold-text px-3 focus-visible:outline-ink',
    'danger-text':
      'bg-transparent text-error hover:bg-error-tint px-3 focus-visible:outline-ink',
    'outline-dark':
      'bg-white/5 text-on-dark border border-on-dark-line backdrop-blur-xs hover:border-gold hover:bg-white/10 hover:-translate-y-[1px] focus-visible:outline-gold',
  };

  return cn(base, sizes[size], variants[variant], className);
}

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ variant = 'primary', size = 'md', className, type = 'button', ...props }, ref) => {
    return (
      <button
        ref={ref}
        type={type}
        className={buttonClasses({ variant, size, className })}
        {...props}
      />
    );
  }
);
Button.displayName = 'Button';
