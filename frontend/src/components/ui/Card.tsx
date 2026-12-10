import * as React from 'react';
import { cn } from '@/lib/cn';

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  interactive?: boolean;
  tone?: 'white' | 'cream' | 'ink';
}

export function Card({
  interactive = false,
  tone = 'white',
  className,
  children,
  ...props
}: CardProps) {
  const toneClass =
    tone === 'cream'
      ? 'bg-cream border-line text-ink'
      : tone === 'ink'
        ? 'bg-ink border-on-dark-line text-on-dark'
        : 'bg-white border-line text-ink';

  return (
    <div
      className={cn(
        'overflow-hidden rounded-[6px] border shadow-[var(--shadow-card)]',
        toneClass,
        interactive &&
          'transition-all duration-200 hover:-translate-y-1 hover:border-ink/45 hover:shadow-[var(--shadow-card-hover)]',
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}
