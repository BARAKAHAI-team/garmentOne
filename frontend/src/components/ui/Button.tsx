import * as React from 'react';
import { cn } from '@/lib/cn';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger-text' | 'outline-dark';
export type ButtonSize = 'md' | 'sm';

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
    'inline-flex items-center justify-center gap-2 rounded-[4px] font-bold transition-colors duration-150 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2';

  const sizes: Record<ButtonSize, string> = {
    md: 'h-11 px-5 text-[14px]',
    sm: 'h-10 px-4 text-[13px]',
  };

  const variants: Record<ButtonVariant, string> = {
    primary:
      'bg-gold text-ink hover:bg-gold-hover focus-visible:outline-ink',
    secondary:
      'bg-white text-ink border border-ink hover:bg-cream focus-visible:outline-ink',
    ghost:
      'bg-transparent text-ink hover:underline underline-offset-4 px-2 focus-visible:outline-ink',
    'danger-text':
      'bg-transparent text-error hover:underline underline-offset-4 px-2 focus-visible:outline-ink',
    'outline-dark':
      'bg-transparent text-on-dark border border-on-dark-subtle hover:border-on-dark focus-visible:outline-gold',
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
