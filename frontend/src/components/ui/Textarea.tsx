import * as React from 'react';
import { cn } from '@/lib/cn';

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  helperText?: string;
  error?: string;
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ label, helperText, error, id, className, ...props }, ref) => {
    const generatedId = React.useId();
    const textareaId = id ?? generatedId;
    const errorId = error ? `${textareaId}-error` : undefined;
    const helperId = helperText ? `${textareaId}-helper` : undefined;
    const describedBy = [errorId, helperId].filter(Boolean).join(' ') || undefined;

    return (
      <div className="flex flex-col gap-1.5">
        {label && (
          <label htmlFor={textareaId} className="text-[14px] font-medium text-ink">
            {label}
          </label>
        )}
        <textarea
          ref={ref}
          id={textareaId}
          aria-invalid={Boolean(error)}
          aria-describedby={describedBy}
          className={cn(
            'min-h-[112px] w-full rounded-[6px] border bg-paper px-3 py-2.5 text-[16px] text-ink placeholder:text-muted transition-[border-color] duration-150 focus:outline-2 focus:outline-offset-2 focus:outline-gold disabled:cursor-not-allowed disabled:opacity-60',
            error ? 'border-error' : 'border-line focus:border-ink',
            className
          )}
          {...props}
        />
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
Textarea.displayName = 'Textarea';
