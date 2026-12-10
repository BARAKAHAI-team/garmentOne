'use client';

import Link from 'next/link';
import { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, Check, Copy, RotateCcw } from 'lucide-react';
import { buttonClasses } from '@/components/ui/Button';
import { AnimatedNumber } from '@/components/motion/MotionPrimitives';
import { useToast } from '@/context/ToastProvider';
import { formatINR, formatIndianNumber } from '@/lib/format';
import { cn } from '@/lib/cn';

type FabricType = 'woven' | 'knit';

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
  { label: "Men's Shirt", fabricType: 'woven', qty: '500', cons: '1.75', waste: '5', rate: '135' },
  { label: 'Jersey T-Shirt', fabricType: 'knit', qty: '1000', cons: '0.28', waste: '7', rate: '365' },
  { label: 'Cotton Kurta', fabricType: 'woven', qty: '300', cons: '2.25', waste: '6', rate: '115' },
  { label: 'Twill Trouser', fabricType: 'woven', qty: '400', cons: '1.35', waste: '5', rate: '190' },
];

function parseSafe(raw: string): number {
  if (raw.trim() === '') return 0;
  const num = Number(raw);
  return Number.isFinite(num) && num >= 0 ? num : 0;
}

function clampSlider(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.min(max, Math.max(min, val));
}

export function FabricCalculator({ compact = false }: FabricCalculatorProps) {
  const { showToast } = useToast();
  const [fabricType, setFabricType] = useState<FabricType>('woven');
  const [activePreset, setActivePreset] = useState<string>("Men's Shirt");
  const [qtyInput, setQtyInput] = useState('500');
  const [consInput, setConsInput] = useState('1.75');
  const [wasteInput, setWasteInput] = useState('5');
  const [rateInput, setRateInput] = useState('135');
  const [copied, setCopied] = useState(false);

  const qty = parseSafe(qtyInput);
  const consumption = parseSafe(consInput);
  const wastage = Math.min(100, parseSafe(wasteInput));
  const rate = parseSafe(rateInput);

  const baseFabric = qty * consumption;
  const totalFabric = baseFabric * (1 + wastage / 100);
  const wastageFabric = totalFabric - baseFabric;
  const totalCost = totalFabric * rate;
  const perPiece = qty > 0 ? totalCost / qty : 0;
  const unit = fabricType === 'woven' ? 'm' : 'kg';

  const baseShare = totalFabric > 0 ? (baseFabric / totalFabric) * 100 : 100;
  const wasteShare = totalFabric > 0 ? (wastageFabric / totalFabric) * 100 : 0;

  const applyPreset = (preset: Preset) => {
    setActivePreset(preset.label);
    setFabricType(preset.fabricType);
    setQtyInput(preset.qty);
    setConsInput(preset.cons);
    setWasteInput(preset.waste);
    setRateInput(preset.rate);
  };

  const handleCopyEstimate = async () => {
    const summary = `Garments One Fabric Estimate (${fabricType === 'woven' ? 'Woven' : 'Knitted'}): ${formatIndianNumber(qty)} pcs · ${formatIndianNumber(Number(totalFabric.toFixed(2)))} ${unit} total (${wastage}% wastage) · ${formatINR(Math.round(totalCost))} total · ${formatINR(perPiece, true)}/pc`;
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
    <div className="overflow-hidden rounded-[6px] border border-line bg-white shadow-[var(--shadow-card)]">
      {/* Top Preset & Mode Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-line bg-cream px-5 py-4 md:px-7">
        <div className="flex flex-wrap items-center gap-2">
          <span className="mr-1 text-[12px] font-extrabold uppercase tracking-[0.06em] text-muted">
            Quick preset:
          </span>
          {PRESETS.map((preset) => {
            const active = activePreset === preset.label;
            return (
              <button
                key={preset.label}
                type="button"
                onClick={() => applyPreset(preset)}
                className={cn(
                  'rounded-[4px] border px-3 py-1.5 text-[12px] font-bold transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink',
                  active
                    ? 'border-ink bg-ink text-on-dark'
                    : 'border-line bg-white text-ink hover:border-ink'
                )}
              >
                {preset.label}
              </button>
            );
          })}
        </div>

        {/* Woven / Knit segmented toggle */}
        <div
          role="group"
          aria-label="Fabric type"
          className="inline-flex rounded-[6px] border border-line bg-white p-1"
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
                onClick={() => {
                  setFabricType(option.id);
                  setActivePreset('');
                }}
                className={cn(
                  'relative rounded-[4px] px-3.5 py-1.5 text-[12px] font-bold transition-colors duration-150 cursor-pointer',
                  active ? 'text-ink' : 'text-muted hover:text-ink'
                )}
              >
                {active && (
                  <motion.span
                    layoutId={compact ? 'calc-mode-compact' : 'calc-mode-full'}
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-[4px] bg-gold"
                  />
                )}
                <span className="relative z-10">{option.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Split Workbench */}
      <div className="grid grid-cols-1 lg:grid-cols-12">
        {/* Inputs */}
        <div className="space-y-6 p-5 md:p-7 lg:col-span-7">
          {/* Quantity */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-4">
              <label htmlFor="calc-qty-num" className="text-[14px] font-bold text-ink">
                Order quantity
              </label>
              <div className="flex h-10 items-center overflow-hidden rounded-[4px] border border-input-border bg-white focus-within:border-ink">
                <input
                  id="calc-qty-num"
                  type="number"
                  min={0}
                  max={50000}
                  step={10}
                  value={qtyInput}
                  onChange={(e) => {
                    setQtyInput(e.target.value);
                    setActivePreset('');
                  }}
                  className="h-full w-20 bg-transparent px-2.5 text-right text-[14px] font-extrabold tabular-nums text-ink focus:outline-none"
                />
                <span className="border-l border-line bg-cream px-2.5 py-2 text-[12px] font-bold text-muted">
                  pcs
                </span>
              </div>
            </div>
            <input
              aria-label="Order quantity slider"
              type="range"
              min={10}
              max={5000}
              step={10}
              value={clampSlider(qty, 10, 5000)}
              onChange={(e) => {
                setQtyInput(e.target.value);
                setActivePreset('');
              }}
              className="g1-slider w-full cursor-pointer"
            />
          </div>

          {/* Consumption per piece */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-4">
              <label htmlFor="calc-cons-num" className="text-[14px] font-bold text-ink">
                Base consumption per garment
              </label>
              <div className="flex h-10 items-center overflow-hidden rounded-[4px] border border-input-border bg-white focus-within:border-ink">
                <input
                  id="calc-cons-num"
                  type="number"
                  min={0}
                  max={20}
                  step={0.05}
                  value={consInput}
                  onChange={(e) => {
                    setConsInput(e.target.value);
                    setActivePreset('');
                  }}
                  className="h-full w-20 bg-transparent px-2.5 text-right text-[14px] font-extrabold tabular-nums text-ink focus:outline-none"
                />
                <span className="border-l border-line bg-cream px-2.5 py-2 text-[12px] font-bold text-muted">
                  {unit}
                </span>
              </div>
            </div>
            <input
              aria-label="Base consumption slider"
              type="range"
              min={0.1}
              max={5}
              step={0.05}
              value={clampSlider(consumption, 0.1, 5)}
              onChange={(e) => {
                setConsInput(e.target.value);
                setActivePreset('');
              }}
              className="g1-slider w-full cursor-pointer"
            />
          </div>

          {/* Wastage + Rate side by side */}
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="calc-waste-num" className="text-[14px] font-bold text-ink">
                  Cutting wastage
                </label>
                <div className="flex h-10 items-center overflow-hidden rounded-[4px] border border-input-border bg-white focus-within:border-ink">
                  <input
                    id="calc-waste-num"
                    type="number"
                    min={0}
                    max={50}
                    step={0.5}
                    value={wasteInput}
                    onChange={(e) => {
                      setWasteInput(e.target.value);
                      setActivePreset('');
                    }}
                    className="h-full w-16 bg-transparent px-2 text-right text-[14px] font-extrabold tabular-nums text-ink focus:outline-none"
                  />
                  <span className="border-l border-line bg-cream px-2.5 py-2 text-[12px] font-bold text-muted">
                    %
                  </span>
                </div>
              </div>
              {!compact && (
                <input
                  aria-label="Wastage percentage slider"
                  type="range"
                  min={0}
                  max={25}
                  step={0.5}
                  value={clampSlider(wastage, 0, 25)}
                  onChange={(e) => {
                    setWasteInput(e.target.value);
                    setActivePreset('');
                  }}
                  className="g1-slider w-full cursor-pointer"
                />
              )}
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="calc-rate-num" className="text-[14px] font-bold text-ink">
                  Fabric rate
                </label>
                <div className="flex h-10 items-center overflow-hidden rounded-[4px] border border-input-border bg-white focus-within:border-ink">
                  <span className="border-r border-line bg-cream px-2.5 py-2 text-[12px] font-bold text-muted">
                    ₹
                  </span>
                  <input
                    id="calc-rate-num"
                    type="number"
                    min={0}
                    step={1}
                    value={rateInput}
                    onChange={(e) => {
                      setRateInput(e.target.value);
                      setActivePreset('');
                    }}
                    className="h-full w-20 bg-transparent px-2.5 text-right text-[14px] font-extrabold tabular-nums text-ink focus:outline-none"
                  />
                  <span className="border-l border-line bg-cream px-2 py-2 text-[12px] font-bold text-muted">
                    /{unit}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
            <p className="max-w-md text-[12px] leading-relaxed text-muted">
              Estimate varies by marker efficiency, roll width/GSM, size ratio and shrinkage.
            </p>
            <button
              type="button"
              onClick={() => applyPreset(PRESETS[0])}
              className="inline-flex items-center gap-1.5 text-[12px] font-bold text-muted transition-colors hover:text-ink cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.7} aria-hidden="true" />
              Reset
            </button>
          </div>
        </div>

        {/* Live Output Panel */}
        <div className="flex flex-col justify-between border-t border-line bg-ink bg-drafting-grid-dark p-6 text-on-dark md:p-7 lg:col-span-5 lg:border-l lg:border-t-0">
          <div className="space-y-6">
            <div>
              <p className="text-[12px] font-bold uppercase tracking-[0.08em] text-on-dark-subtle">
                Total fabric required
              </p>
              <p className="mt-1.5 text-[36px] font-black leading-none tracking-tight text-gold">
                <AnimatedNumber
                  value={totalFabric}
                  format={(v) => `${formatIndianNumber(Number(v.toFixed(2)))} ${unit}`}
                />
              </p>

              {/* Net vs Wastage visual split bar */}
              <div className="mt-4">
                <div className="flex h-2.5 w-full overflow-hidden rounded-[3px] bg-on-dark-line">
                  <div
                    className="bg-on-dark transition-all duration-200"
                    style={{ width: `${baseShare}%` }}
                  />
                  <div
                    className="bg-gold transition-all duration-200"
                    style={{ width: `${wasteShare}%` }}
                  />
                </div>
                <div className="mt-2 flex justify-between text-[12px] tabular-nums text-on-dark-muted">
                  <span>
                    Net: {formatIndianNumber(Number(baseFabric.toFixed(1)))} {unit}
                  </span>
                  <span>
                    Wastage: {formatIndianNumber(Number(wastageFabric.toFixed(1)))} {unit}
                  </span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-[6px] border border-on-dark-line bg-ink-soft/90 p-3.5">
                <p className="text-[11px] font-bold uppercase tracking-[0.06em] text-on-dark-subtle">
                  Total fabric cost
                </p>
                <p className="mt-1 text-[20px] font-black text-on-dark sm:text-[22px]">
                  <AnimatedNumber value={totalCost} format={(v) => formatINR(Math.round(v))} />
                </p>
              </div>

              <div className="rounded-[6px] border border-on-dark-line bg-ink-soft/90 p-3.5">
                <p className="text-[11px] font-bold uppercase tracking-[0.06em] text-on-dark-subtle">
                  Cost per piece
                </p>
                <p className="mt-1 text-[20px] font-black text-gold-hover sm:text-[22px]">
                  <AnimatedNumber value={perPiece} format={(v) => formatINR(v, true)} />
                </p>
              </div>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap gap-2.5 border-t border-on-dark-line pt-5">
            <button
              type="button"
              onClick={handleCopyEstimate}
              className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-[6px] border border-on-dark-line bg-ink-soft px-3.5 text-[13px] font-bold text-on-dark transition-colors duration-150 hover:border-gold hover:text-gold cursor-pointer"
            >
              {copied ? (
                <Check className="h-4 w-4 text-gold" strokeWidth={1.8} aria-hidden="true" />
              ) : (
                <Copy className="h-4 w-4" strokeWidth={1.7} aria-hidden="true" />
              )}
              <span>{copied ? 'Copied' : 'Copy estimate'}</span>
            </button>

            {compact && (
              <Link
                href="/calculator"
                className={buttonClasses({ variant: 'primary', size: 'sm', className: 'flex-1' })}
              >
                <span>Full calculator</span>
                <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              </Link>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
