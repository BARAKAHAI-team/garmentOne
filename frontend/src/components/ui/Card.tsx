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
        : 'bg-paper border-line text-ink';

  return (
    <div
      className={cn(
        'overflow-hidden rounded-[10px] border',
        toneClass,
        interactive && 'transition-[border-color] duration-150 hover:border-ink',
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}
