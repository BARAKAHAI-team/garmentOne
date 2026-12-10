import * as React from 'react';
import { cn } from '@/lib/cn';

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  interactive?: boolean;
}

export function Card({ interactive = false, className, children, ...props }: CardProps) {
  return (
    <div
      className={cn(
        'overflow-hidden rounded-[6px] border border-line bg-white',
        interactive && 'transition-colors duration-150 hover:border-ink',
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}
