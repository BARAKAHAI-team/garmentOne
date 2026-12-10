'use client';

import { Minus, Plus } from 'lucide-react';

interface QuantityStepperProps {
  value: number;
  min?: number;
  max?: number;
  onChange: (next: number) => void;
  disabled?: boolean;
  label?: string;
}

export function QuantityStepper({
  value,
  min = 1,
  max = 20,
  onChange,
  disabled = false,
  label = 'Quantity',
}: QuantityStepperProps) {
  return (
    <div className="inline-flex h-11 items-center rounded-[4px] border border-input-border bg-white">
      <button
        type="button"
        onClick={() => onChange(Math.max(min, value - 1))}
        disabled={disabled || value <= min}
        aria-label={`Decrease ${label}`}
        className="flex h-full w-11 items-center justify-center text-ink transition-colors duration-150 hover:bg-cream disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
      >
        <Minus className="h-4 w-4" strokeWidth={1.5} />
      </button>
      <span
        aria-live="polite"
        className="min-w-[36px] text-center text-[14px] font-bold text-ink"
      >
        {value}
      </span>
      <button
        type="button"
        onClick={() => onChange(Math.min(max, value + 1))}
        disabled={disabled || value >= max}
        aria-label={`Increase ${label}`}
        className="flex h-full w-11 items-center justify-center text-ink transition-colors duration-150 hover:bg-cream disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
      >
        <Plus className="h-4 w-4" strokeWidth={1.5} />
      </button>
    </div>
  );
}
