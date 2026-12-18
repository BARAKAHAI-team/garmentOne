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
    'inline-flex items-center justify-center gap-2 rounded-[10px] font-semibold transition-[background-color,border-color,color] duration-150 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2';

  const sizes: Record<ButtonSize, string> = {
    lg: 'h-[52px] px-7 text-[16px]',
    md: 'h-[44px] px-5 text-[15px]',
    sm: 'h-[40px] px-4 text-[14px]',
  };

  const variants: Record<ButtonVariant, string> = {
    primary:
      'bg-gold text-ink hover:bg-gold-hover focus-visible:outline-ink',
    secondary:
      'bg-transparent text-ink border border-ink hover:bg-ink hover:text-paper focus-visible:outline-gold',
    'gold-outline':
      'bg-gold-tint text-gold-text border border-gold-text/30 hover:bg-gold hover:text-ink hover:border-gold focus-visible:outline-gold',
    ghost:
      'bg-transparent text-ink hover:text-gold-text hover:underline underline-offset-4 px-2 focus-visible:outline-gold',
    'danger-text':
      'bg-transparent text-error hover:bg-error-tint px-3 focus-visible:outline-gold',
    'outline-dark':
      'bg-transparent text-on-dark border border-on-dark-line hover:border-gold hover:text-gold focus-visible:outline-gold',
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
