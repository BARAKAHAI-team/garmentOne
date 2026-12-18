'use client';

import { Check } from 'lucide-react';
import { cn } from '@/lib/cn';

export function ProgressSteps({
  steps,
  currentIndex,
}: {
  steps: string[];
  currentIndex: number;
}) {
  const safeIdx = Math.max(0, Math.min(steps.length - 1, currentIndex));

  return (
    <div className="pt-1">
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 sm:gap-2">
        {steps.map((step, idx) => {
          const completed = idx <= safeIdx;
          const isCurrent = idx === safeIdx;
          return (
            <div key={step} className="relative flex flex-col items-start sm:items-center sm:text-center">
              <div className="flex w-full items-center sm:justify-center">
                <div
                  className={cn(
                    'relative z-10 flex h-7 w-7 items-center justify-center rounded-[6px] border text-[13px] font-semibold tabular-nums transition-colors duration-150',
                    completed
                      ? isCurrent
                        ? 'border-ink bg-gold text-ink'
                        : 'border-ink bg-ink text-on-dark'
                      : 'border-line bg-paper text-muted'
                  )}
                >
                  {completed && idx < safeIdx ? (
                    <Check className="h-3.5 w-3.5" strokeWidth={1.8} aria-hidden="true" />
                  ) : (
                    idx + 1
                  )}
                </div>
              </div>
              <span
                className={cn(
                  'mt-2 text-[14px]',
                  completed ? 'font-semibold text-ink' : 'font-normal text-muted'
                )}
              >
                {step}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
