import * as React from 'react';
import { cn } from '@/lib/cn';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  helperText?: string;
  error?: string;
  prefixText?: string;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ label, helperText, error, prefixText, id, className, ...props }, ref) => {
    const generatedId = React.useId();
    const inputId = id ?? generatedId;
    const errorId = error ? `${inputId}-error` : undefined;
    const helperId = helperText ? `${inputId}-helper` : undefined;
    const describedBy = [errorId, helperId].filter(Boolean).join(' ') || undefined;

    return (
      <div className="flex flex-col gap-1.5">
        {label && (
          <label htmlFor={inputId} className="text-[14px] font-medium text-ink">
            {label}
          </label>
        )}
        <div
          className={cn(
            'flex h-12 w-full items-center overflow-hidden rounded-[6px] border bg-paper transition-[border-color] duration-150 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-gold',
            error ? 'border-error' : 'border-line focus-within:border-ink'
          )}
        >
          {prefixText && (
            <span className="flex h-full items-center border-r border-line bg-cream px-3 text-[14px] font-medium text-muted select-none tabular-nums">
              {prefixText}
            </span>
          )}
          <input
            ref={ref}
            id={inputId}
            aria-invalid={Boolean(error)}
            aria-describedby={describedBy}
            className={cn(
              'h-full w-full bg-transparent px-3 text-[16px] text-ink placeholder:text-muted focus:outline-none disabled:cursor-not-allowed disabled:opacity-60',
              className
            )}
            {...props}
          />
        </div>
        {error && (
          <p id={errorId} role="alert" className="text-[13px] font-medium text-error">
            {error}
          </p>
        )}
        {!error && helperText && (
          <p id={helperId} className="text-[13px] text-muted">
            {helperText}
          </p>
        )}
      </div>
    );
  }
);
Input.displayName = 'Input';
