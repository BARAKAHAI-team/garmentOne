'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Check, Copy, RotateCcw } from 'lucide-react';
import { buttonClasses } from '@/components/ui/Button';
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
  { label: "Men's shirt", fabricType: 'woven', qty: '500', cons: '1.75', waste: '5', rate: '135' },
  { label: 'Jersey T-shirt', fabricType: 'knit', qty: '1000', cons: '0.28', waste: '7', rate: '365' },
  { label: 'Cotton kurta', fabricType: 'woven', qty: '300', cons: '2.25', waste: '6', rate: '115' },
  { label: 'Twill trouser', fabricType: 'woven', qty: '400', cons: '1.35', waste: '5', rate: '190' },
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
  const [activePreset, setActivePreset] = useState<string>("Men's shirt");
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

  const applyPreset = (preset: Preset) => {
    setActivePreset(preset.label);
    setFabricType(preset.fabricType);
    setQtyInput(preset.qty);
    setConsInput(preset.cons);
    setWasteInput(preset.waste);
    setRateInput(preset.rate);
  };

  const handleCopyEstimate = async () => {
    const summary = `Garments One Fabric Estimate (${fabricType === 'woven' ? 'Woven' : 'Knitted'}): ${formatIndianNumber(qty)} pcs, ${formatIndianNumber(Number(totalFabric.toFixed(2)))} ${unit} total (${wastage}% wastage), ${formatINR(Math.round(totalCost))} total, ${formatINR(perPiece, true)} per piece`;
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
    <div className="overflow-hidden rounded-[10px] border border-line bg-paper">
      {/* Top Preset & Unit Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-line bg-cream px-5 py-4 md:px-7">
        <div className="flex flex-wrap items-center gap-2">
          <span className="mr-1 text-[13px] font-medium text-muted">Presets</span>
          {PRESETS.map((preset) => {
            const active = activePreset === preset.label;
            return (
              <button
                key={preset.label}
                type="button"
                aria-pressed={active}
                onClick={() => applyPreset(preset)}
                className={cn(
                  'min-h-[36px] rounded-[6px] border px-3 text-[13px] font-medium transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold',
                  active
                    ? 'border-ink bg-paper text-ink'
                    : 'border-line bg-transparent text-muted hover:border-ink hover:text-ink'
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
          aria-label="Fabric unit type"
          className="inline-flex rounded-[6px] border border-line bg-paper p-0.5"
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
                  'rounded-[6px] px-3.5 py-1.5 text-[13px] font-medium transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold',
                  active
                    ? 'bg-ink text-on-dark'
                    : 'bg-transparent text-muted hover:text-ink'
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
        {/* Inputs */}
        <div className="space-y-6 p-5 md:p-7 lg:col-span-7">
          {/* Quantity */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-4">
              <label htmlFor="calc-qty-num" className="text-[14px] font-medium text-ink">
                Order quantity
              </label>
              <div className="flex h-12 items-center overflow-hidden rounded-[6px] border border-line bg-paper focus-within:border-ink focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-gold">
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
                  className="h-full w-24 bg-transparent px-3 text-right text-[16px] font-semibold tabular-nums text-ink focus:outline-none"
                />
                <span className="border-l border-line bg-cream px-3 py-3 text-[13px] font-medium text-muted">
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
              <label htmlFor="calc-cons-num" className="text-[14px] font-medium text-ink">
                Base consumption per garment
              </label>
              <div className="flex h-12 items-center overflow-hidden rounded-[6px] border border-line bg-paper focus-within:border-ink focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-gold">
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
                  className="h-full w-24 bg-transparent px-3 text-right text-[16px] font-semibold tabular-nums text-ink focus:outline-none"
                />
                <span className="border-l border-line bg-cream px-3 py-3 text-[13px] font-medium text-muted">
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
                <label htmlFor="calc-waste-num" className="text-[14px] font-medium text-ink">
                  Cutting wastage
                </label>
                <div className="flex h-12 items-center overflow-hidden rounded-[6px] border border-line bg-paper focus-within:border-ink focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-gold">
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
                    className="h-full w-20 bg-transparent px-2.5 text-right text-[16px] font-semibold tabular-nums text-ink focus:outline-none"
                  />
                  <span className="border-l border-line bg-cream px-3 py-3 text-[13px] font-medium text-muted">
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
                <label htmlFor="calc-rate-num" className="text-[14px] font-medium text-ink">
                  Fabric rate
                </label>
                <div className="flex h-12 items-center overflow-hidden rounded-[6px] border border-line bg-paper focus-within:border-ink focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-gold">
                  <span className="border-r border-line bg-cream px-3 py-3 text-[13px] font-medium text-muted">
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
                    className="h-full w-20 bg-transparent px-2.5 text-right text-[16px] font-semibold tabular-nums text-ink focus:outline-none"
                  />
                  <span className="border-l border-line bg-cream px-2.5 py-3 text-[13px] font-medium text-muted">
                    /{unit}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
            <p className="max-w-md text-[13px] leading-relaxed text-muted">
              Estimate assumes constant roll width and excludes end-bit shrinkage allowances.
            </p>
            <button
              type="button"
              onClick={() => applyPreset(PRESETS[0])}
              className="inline-flex min-h-[44px] items-center gap-1.5 text-[14px] font-medium text-muted transition-colors duration-150 hover:text-ink cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
              Reset
            </button>
          </div>
        </div>

        {/* Hairline Output Panel */}
        <div className="flex flex-col justify-between border-t border-line bg-cream p-6 text-ink md:p-7 lg:col-span-5 lg:border-l lg:border-t-0">
          <div className="space-y-6">
            <div>
              <p className="text-[14px] font-medium text-muted">Total fabric required</p>
              <p className="font-heading-section mt-2 text-ink tabular-nums">
                {formatIndianNumber(Number(totalFabric.toFixed(2)))} {unit}
              </p>

              <dl className="mt-4 grid grid-cols-2 gap-4 border-t border-line pt-4 text-[14px] tabular-nums">
                <div>
                  <dt className="text-[13px] text-muted">Net yardage</dt>
                  <dd className="mt-0.5 font-semibold text-ink">
                    {formatIndianNumber(Number(baseFabric.toFixed(1)))} {unit}
                  </dd>
                </div>
                <div>
                  <dt className="text-[13px] text-muted">Cutting wastage ({wastage}%)</dt>
                  <dd className="mt-0.5 font-semibold text-ink">
                    {formatIndianNumber(Number(wastageFabric.toFixed(1)))} {unit}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-[10px] border border-line bg-paper p-4">
                <p className="text-[13px] text-muted">Total fabric cost</p>
                <p className="mt-1 text-[22px] font-semibold text-ink tabular-nums">
                  {formatINR(Math.round(totalCost))}
                </p>
              </div>

              <div className="rounded-[10px] border border-line bg-paper p-4">
                <p className="text-[13px] text-gold-text">Cost per piece</p>
                <p className="mt-1 text-[22px] font-semibold text-ink tabular-nums">
                  {formatINR(perPiece, true)}
                </p>
              </div>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap gap-3 border-t border-line pt-5">
            <button
              type="button"
              onClick={handleCopyEstimate}
              className={buttonClasses({ variant: 'secondary', size: 'sm', className: 'flex-1' })}
            >
              {copied ? (
                <Check className="h-4 w-4 text-gold-text" strokeWidth={1.5} aria-hidden="true" />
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
