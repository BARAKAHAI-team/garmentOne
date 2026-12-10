'use client';

import { motion } from 'framer-motion';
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
  const progressPercent = steps.length > 1 ? (safeIdx / (steps.length - 1)) * 100 : 100;

  return (
    <div className="relative pt-1">
      {/* Track background + animated fill */}
      <div className="absolute left-0 right-0 top-[15px] mx-auto hidden h-[2px] w-[calc(100%-64px)] bg-line sm:block">
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${progressPercent}%` }}
          transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
          className="h-full bg-gold-deep"
        />
      </div>

      <div className="relative grid grid-cols-2 gap-4 sm:grid-cols-4 sm:gap-2">
        {steps.map((step, idx) => {
          const completed = idx <= safeIdx;
          const isCurrent = idx === safeIdx;
          return (
            <div key={step} className="flex flex-col items-start sm:items-center sm:text-center">
              <div
                className={cn(
                  'relative z-10 flex h-7 w-7 items-center justify-center rounded-[4px] border-2 text-[12px] font-extrabold transition-colors duration-200',
                  completed
                    ? isCurrent
                      ? 'border-ink bg-gold text-ink shadow-[var(--shadow-gold)]'
                      : 'border-ink bg-ink text-on-dark'
                    : 'border-line bg-white text-muted'
                )}
              >
                {completed && idx < safeIdx ? (
                  <Check className="h-3.5 w-3.5" strokeWidth={2.2} aria-hidden="true" />
                ) : (
                  idx + 1
                )}
              </div>
              <span
                className={cn(
                  'mt-2 text-[13px]',
                  completed ? 'font-bold text-ink' : 'font-medium text-muted'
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
