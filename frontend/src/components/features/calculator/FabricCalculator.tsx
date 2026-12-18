'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { buttonClasses } from '@/components/ui/Button';
import { useToast } from '@/context/ToastProvider';
import { calculateFabricEstimate, type FabricType } from '@/lib/calculator';
import { formatINR, formatIndianNumber, formatMeasurement } from '@/lib/format';
import { cn } from '@/lib/cn';

interface FabricCalculatorProps {
  compact?: boolean;
}

interface Preset {
  label: string;
  fabricType: FabricType;
  qty: string;
  cons: string;
  waste: string;
  rate: string;
}

const PRESETS: Preset[] = [
  { label: "Men's shirt", fabricType: 'woven', qty: '500', cons: '1.75', waste: '5', rate: '135' },
  { label: 'Jersey T-shirt', fabricType: 'knit', qty: '1000', cons: '0.28', waste: '7', rate: '365' },
  { label: 'Cotton kurta', fabricType: 'woven', qty: '300', cons: '2.25', waste: '6', rate: '115' },
  { label: 'Twill trouser', fabricType: 'woven', qty: '400', cons: '1.35', waste: '5', rate: '190' },
];

function validateField(
  raw: string,
  { min, max, label, example }: { min: number; max: number; label: string; example: string }
): { value: number; error: string | null } {
  if (raw.trim() === '') {
    return { value: 0, error: `Enter ${label}, e.g. ${example}` };
  }
  const num = Number(raw);
  if (!Number.isFinite(num)) {
    return { value: 0, error: `Enter a valid number for ${label}, e.g. ${example}` };
  }
  if (num < min || num > max) {
    return {
      value: Math.min(max, Math.max(0, num)),
      error: `${label} must be between ${min} and ${formatIndianNumber(max)}`,
    };
  }
  return { value: num, error: null };
}

function sliderPercent(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return 0;
  const clamped = Math.min(max, Math.max(min, value));
  return ((clamped - min) / (max - min)) * 100;
}

export function FabricCalculator({ compact = false }: FabricCalculatorProps) {
  const { showToast } = useToast();
  const [fabricType, setFabricType] = useState<FabricType>('woven');
  const [activePreset, setActivePreset] = useState<string>("Men's shirt");
  const [qtyInput, setQtyInput] = useState('500');
  const [consInput, setConsInput] = useState('1.75');
  const [wasteInput, setWasteInput] = useState('5');
  const [rateInput, setRateInput] = useState('135');
  const [copied, setCopied] = useState(false);

  const qtyCheck = validateField(qtyInput, {
    min: 1,
    max: 50000,
    label: 'order quantity',
    example: '500',
  });
  const consCheck = validateField(consInput, {
    min: 0.05,
    max: 20,
    label: 'consumption',
    example: fabricType === 'woven' ? '1.75' : '0.28',
  });
  const wasteCheck = validateField(wasteInput, {
    min: 0,
    max: 50,
    label: 'cutting wastage',
    example: '5',
  });
  const rateCheck = validateField(rateInput, {
    min: 0,
    max: 10000,
    label: 'fabric rate',
    example: '135',
  });

  const estimate = calculateFabricEstimate({
    fabricType,
    qty: qtyCheck.value,
    consumption: consCheck.value,
    wastagePercent: wasteCheck.value,
    rate: rateCheck.value,
  });

  const qtyPct = sliderPercent(qtyCheck.value, 10, 5000);
  const consPct = sliderPercent(consCheck.value, 0.1, 5);
  const wastePct = sliderPercent(wasteCheck.value, 0, 25);

  const applyPreset = (preset: Preset) => {
    setActivePreset(preset.label);
    setFabricType(preset.fabricType);
    setQtyInput(preset.qty);
    setConsInput(preset.cons);
    setWasteInput(preset.waste);
    setRateInput(preset.rate);
  };

  const handleCopyEstimate = async () => {
    const unitName = estimate.unit === 'm' ? 'Woven' : 'Knitted';
    const summary = `Garments One Fabric Estimate (${unitName}): ${formatIndianNumber(estimate.qty)} pcs, ${formatMeasurement(estimate.totalDisplay, estimate.unit)} total (${estimate.netLabel.toLowerCase()} ${formatMeasurement(estimate.netDisplay, estimate.unit)} + ${estimate.wastagePercent}% wastage ${formatMeasurement(estimate.wastageDisplay, estimate.unit)}), ${formatINR(estimate.totalCostRounded)} total, ${formatINR(estimate.costPerPiece, true)} per piece`;
    try {
      await navigator.clipboard.writeText(summary);
      setCopied(true);
      showToast('Fabric estimate copied to clipboard.');
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      showToast('Could not copy estimate.');
    }
  };

  return (
    <div className="overflow-hidden rounded-[10px] border-[1.5px] border-ink/35 bg-paper">
      {/* Top Preset & Unit Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-ink/20 px-5 py-4 md:px-7">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="text-[14px] font-medium text-ink">Presets</span>
          <div role="group" aria-label="Garment presets" className="inline-flex flex-wrap gap-1 rounded-[6px] border-[1.5px] border-ink/35 bg-placeholder p-0.5">
            {PRESETS.map((preset) => {
              const active = activePreset === preset.label;
              return (
                <button
                  key={preset.label}
                  type="button"
                  aria-pressed={active}
                  onClick={() => applyPreset(preset)}
                  className={cn(
                    'min-h-[36px] rounded-[6px] px-3 text-[13px] font-medium transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold',
                    active ? 'bg-ink text-paper' : 'bg-transparent text-ink hover:text-gold-text'
                  )}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Woven / Knit segmented toggle */}
        <div
          role="group"
          aria-label="Fabric unit type"
          className="inline-flex rounded-[6px] border-[1.5px] border-ink/35 bg-placeholder p-0.5"
        >
          {(
            [
              { id: 'woven', label: 'Woven (m)' },
              { id: 'knit', label: 'Knitted (kg)' },
            ] as const
          ).map((option) => {
            const active = fabricType === option.id;
            return (
              <button
                key={option.id}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  setFabricType(option.id);
                  setActivePreset('');
                }}
                className={cn(
                  'min-h-[36px] rounded-[6px] px-3.5 text-[13px] font-medium transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold',
                  active ? 'bg-ink text-paper' : 'bg-transparent text-ink hover:text-gold-text'
                )}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Split Workbench */}
      <div className="grid grid-cols-1 lg:grid-cols-12">
        {/* Inputs left */}
        <div className="space-y-6 p-5 md:p-7 lg:col-span-7">
          {/* Quantity */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-4">
              <label htmlFor="calc-qty-num" className="text-[14px] font-medium text-ink">
                Order quantity
              </label>
              <div
                className={cn(
                  'flex h-12 items-center overflow-hidden rounded-[6px] border-[1.5px] bg-cream-warm focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-gold',
                  qtyCheck.error ? 'border-error' : 'border-ink/45 focus-within:border-ink'
                )}
              >
                <input
                  id="calc-qty-num"
                  type="number"
                  min={1}
                  max={50000}
                  step={10}
                  value={qtyInput}
                  aria-invalid={Boolean(qtyCheck.error)}
                  onChange={(e) => {
                    setQtyInput(e.target.value);
                    setActivePreset('');
                  }}
                  className="h-full w-24 bg-transparent px-3 text-right text-[16px] font-semibold tabular-nums text-ink focus:outline-none"
                />
                <span className="border-l border-ink/30 bg-placeholder px-3 py-3 text-[13px] font-semibold text-ink">
                  pcs
                </span>
              </div>
            </div>

            <div className="relative flex h-6 items-center">
              <div className="pointer-events-none absolute left-0 right-0 top-1/2 h-[2px] -translate-y-1/2 bg-ink/25" />
              <div
                className="pointer-events-none absolute left-0 top-1/2 h-[2px] -translate-y-1/2 bg-gold transition-[width] duration-200 ease-out"
                style={{ width: `${qtyPct}%` }}
              />
              <input
                aria-label="Order quantity slider"
                aria-valuetext={`${qtyCheck.value} pieces`}
                type="range"
                min={10}
                max={5000}
                step={10}
                value={Math.min(5000, Math.max(10, qtyCheck.value || 10))}
                onChange={(e) => {
                  setQtyInput(e.target.value);
                  setActivePreset('');
                }}
                className="g1-slider w-full cursor-pointer"
              />
            </div>

            {qtyCheck.error && (
              <p role="alert" className="text-[13px] font-medium text-error">
                {qtyCheck.error}
              </p>
            )}
          </div>

          {/* Consumption per piece */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-4">
              <label htmlFor="calc-cons-num" className="text-[14px] font-medium text-ink">
                Base consumption per garment
              </label>
              <div
                className={cn(
                  'flex h-12 items-center overflow-hidden rounded-[6px] border-[1.5px] bg-cream-warm focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-gold',
                  consCheck.error ? 'border-error' : 'border-ink/45 focus-within:border-ink'
                )}
              >
                <input
                  id="calc-cons-num"
                  type="number"
                  min={0.05}
                  max={20}
                  step={0.05}
                  value={consInput}
                  aria-invalid={Boolean(consCheck.error)}
                  onChange={(e) => {
                    setConsInput(e.target.value);
                    setActivePreset('');
                  }}
                  className="h-full w-24 bg-transparent px-3 text-right text-[16px] font-semibold tabular-nums text-ink focus:outline-none"
                />
                <span className="border-l border-ink/30 bg-placeholder px-3 py-3 text-[13px] font-semibold text-ink">
                  {estimate.unit}
                </span>
              </div>
            </div>

            <div className="relative flex h-6 items-center">
              <div className="pointer-events-none absolute left-0 right-0 top-1/2 h-[2px] -translate-y-1/2 bg-ink/25" />
              <div
                className="pointer-events-none absolute left-0 top-1/2 h-[2px] -translate-y-1/2 bg-gold transition-[width] duration-200 ease-out"
                style={{ width: `${consPct}%` }}
              />
              <input
                aria-label="Base consumption slider"
                aria-valuetext={`${consCheck.value} ${estimate.unit === 'm' ? 'metres' : 'kilograms'}`}
                type="range"
                min={0.1}
                max={5}
                step={0.05}
                value={Math.min(5, Math.max(0.1, consCheck.value || 0.1))}
                onChange={(e) => {
                  setConsInput(e.target.value);
                  setActivePreset('');
                }}
                className="g1-slider w-full cursor-pointer"
              />
            </div>

            {consCheck.error && (
              <p role="alert" className="text-[13px] font-medium text-error">
                {consCheck.error}
              </p>
            )}
          </div>

          {/* Wastage + Rate side by side */}
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="calc-waste-num" className="text-[14px] font-medium text-ink">
                  Cutting wastage
                </label>
                <div
                  className={cn(
                    'flex h-12 items-center overflow-hidden rounded-[6px] border-[1.5px] bg-cream-warm focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-gold',
                    wasteCheck.error ? 'border-error' : 'border-ink/45 focus-within:border-ink'
                  )}
                >
                  <input
                    id="calc-waste-num"
                    type="number"
                    min={0}
                    max={50}
                    step={0.5}
                    value={wasteInput}
                    aria-invalid={Boolean(wasteCheck.error)}
                    onChange={(e) => {
                      setWasteInput(e.target.value);
                      setActivePreset('');
                    }}
                    className="h-full w-20 bg-transparent px-2.5 text-right text-[16px] font-semibold tabular-nums text-ink focus:outline-none"
                  />
                  <span className="border-l border-ink/30 bg-placeholder px-3 py-3 text-[13px] font-semibold text-ink">
                    %
                  </span>
                </div>
              </div>

              {!compact && (
                <div className="relative flex h-6 items-center">
                  <div className="pointer-events-none absolute left-0 right-0 top-1/2 h-[2px] -translate-y-1/2 bg-ink/25" />
                  <div
                    className="pointer-events-none absolute left-0 top-1/2 h-[2px] -translate-y-1/2 bg-gold transition-[width] duration-200 ease-out"
                    style={{ width: `${wastePct}%` }}
                  />
                  <input
                    aria-label="Wastage percentage slider"
                    aria-valuetext={`${wasteCheck.value} percent`}
                    type="range"
                    min={0}
                    max={25}
                    step={0.5}
                    value={Math.min(25, Math.max(0, wasteCheck.value))}
                    onChange={(e) => {
                      setWasteInput(e.target.value);
                      setActivePreset('');
                    }}
                    className="g1-slider w-full cursor-pointer"
                  />
                </div>
              )}

              {wasteCheck.error && (
                <p role="alert" className="text-[13px] font-medium text-error">
                  {wasteCheck.error}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="calc-rate-num" className="text-[14px] font-medium text-ink">
                  Fabric rate
                </label>
                <div
                  className={cn(
                    'flex h-12 items-center overflow-hidden rounded-[6px] border-[1.5px] bg-cream-warm focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-gold',
                    rateCheck.error ? 'border-error' : 'border-ink/45 focus-within:border-ink'
                  )}
                >
                  <span className="border-r border-ink/30 bg-placeholder px-3 py-3 text-[13px] font-semibold text-ink">
                    ₹
                  </span>
                  <input
                    id="calc-rate-num"
                    type="number"
                    min={0}
                    max={10000}
                    step={1}
                    value={rateInput}
                    aria-invalid={Boolean(rateCheck.error)}
                    onChange={(e) => {
                      setRateInput(e.target.value);
                      setActivePreset('');
                    }}
                    className="h-full w-20 bg-transparent px-2.5 text-right text-[16px] font-semibold tabular-nums text-ink focus:outline-none"
                  />
                  <span className="border-l border-ink/30 bg-placeholder px-2.5 py-3 text-[13px] font-semibold text-ink">
                    /{estimate.unit}
                  </span>
                </div>
              </div>

              {rateCheck.error && (
                <p role="alert" className="text-[13px] font-medium text-error">
                  {rateCheck.error}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
            <p className="max-w-md text-[13px] leading-relaxed text-muted">
              Formula: net consumption plus wastage percentage, multiplied by fabric rate. Excludes marker shrinkage.
            </p>
            <button
              type="button"
              onClick={() => applyPreset(PRESETS[0])}
              className="min-h-[44px] text-[14px] font-medium text-gold-text underline underline-offset-4 transition-colors duration-150 hover:text-ink cursor-pointer"
            >
              Reset
            </button>
          </div>
        </div>

        {/* Hairline Results Panel (darker warm contrast) */}
        <div
          aria-live="polite"
          className="flex flex-col justify-between border-t border-ink/20 bg-cream-warm p-6 text-ink md:p-7 lg:col-span-5 lg:border-l lg:border-t-0"
        >
          <div>
            <p className="text-[14px] font-medium text-muted">Total fabric required</p>
            <p
              key={`${activePreset}-${fabricType}`}
              className="font-heading-section animate-g1-panel-in mt-2 text-ink tabular-nums"
            >
              {formatMeasurement(estimate.totalDisplay, estimate.unit)}
            </p>

            <dl className="mt-6 divide-y divide-line border-y border-line text-[15px] tabular-nums">
              <div className="flex items-baseline justify-between gap-4 py-3">
                <dt className="text-muted">{estimate.netLabel}</dt>
                <dd className="font-semibold text-ink">
                  {formatMeasurement(estimate.netDisplay, estimate.unit)}
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-4 py-3">
                <dt className="text-muted">Cutting wastage ({estimate.wastagePercent}%)</dt>
                <dd className="font-semibold text-ink">
                  {formatMeasurement(estimate.wastageDisplay, estimate.unit)}
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-4 py-3">
                <dt className="text-muted">Total fabric cost</dt>
                <dd className="text-[18px] font-semibold text-ink">
                  {formatINR(estimate.totalCostRounded)}
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-4 py-3">
                <dt className="font-medium text-gold-text">Cost per piece</dt>
                <dd className="text-[18px] font-semibold text-ink">
                  {formatINR(estimate.costPerPiece, true)}
                </dd>
              </div>
            </dl>
          </div>

          <div className="mt-6 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={handleCopyEstimate}
              className={buttonClasses({ variant: 'secondary', size: 'sm', className: 'flex-1' })}
            >
              {copied ? (
                <Check className="h-4 w-4 text-gold" strokeWidth={1.5} aria-hidden="true" />
              ) : (
                <Copy className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
              )}
              <span>{copied ? 'Copied' : 'Copy estimate'}</span>
            </button>

            {compact && (
              <Link
                href="/calculator"
                className={buttonClasses({ variant: 'primary', size: 'sm', className: 'flex-1' })}
              >
                Full calculator
              </Link>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
