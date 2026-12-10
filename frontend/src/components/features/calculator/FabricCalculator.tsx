'use client';

import Link from 'next/link';
import { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import { Input } from '@/components/ui/Input';
import { buttonClasses } from '@/components/ui/Button';
import { AnimatedNumber } from '@/components/motion/MotionPrimitives';
import { formatINR, formatIndianNumber } from '@/lib/format';
import { cn } from '@/lib/cn';

type FabricType = 'woven' | 'knit';

interface FabricCalculatorProps {
  compact?: boolean;
}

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
  const [fabricType, setFabricType] = useState<FabricType>('woven');
  const [qtyInput, setQtyInput] = useState('500');
  const [consInput, setConsInput] = useState('1.6');
  const [wasteInput, setWasteInput] = useState('5');
  const [rateInput, setRateInput] = useState('120');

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
  const unitFull = fabricType === 'woven' ? 'meters' : 'kilograms';

  const baseShare = totalFabric > 0 ? (baseFabric / totalFabric) * 100 : 100;
  const wasteShare = totalFabric > 0 ? (wastageFabric / totalFabric) * 100 : 0;

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      <div className="rounded-[6px] border border-line bg-white p-5 shadow-[var(--shadow-card)] md:p-7 lg:col-span-7">
        <div className="space-y-5">
          {/* Segmented Fabric Type Toggle */}
          <div>
            <span className="mb-2 block text-[13px] font-bold text-ink">
              Garment / fabric structure
            </span>
            <div
              role="group"
              aria-label="Fabric type"
              className="grid grid-cols-2 gap-1.5 rounded-[6px] border border-line bg-cream-warm p-1"
            >
              {(
                [
                  { id: 'woven', label: 'Woven (meters)' },
                  { id: 'knit', label: 'Knitted (kg)' },
                ] as const
              ).map((option) => {
                const active = fabricType === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => setFabricType(option.id)}
                    className={cn(
                      'relative h-10 rounded-[4px] text-[13px] font-bold transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink',
                      active ? 'text-ink' : 'text-muted hover:text-ink'
                    )}
                  >
                    {active && (
                      <motion.span
                        layoutId={compact ? 'calc-type-compact' : 'calc-type-full'}
                        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                        className="absolute inset-0 rounded-[4px] border border-line bg-white shadow-[var(--shadow-card)]"
                      />
                    )}
                    <span className="relative z-10">{option.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Order quantity */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-4">
              <label htmlFor="calc-qty-num" className="text-[13px] font-bold text-ink">
                Order quantity (pcs)
              </label>
              <input
                id="calc-qty-num"
                type="number"
                min={0}
                max={50000}
                step={10}
                value={qtyInput}
                onChange={(e) => setQtyInput(e.target.value)}
                className="h-9 w-28 rounded-[4px] border border-input-border bg-white px-2.5 text-right text-[14px] font-bold text-ink focus:border-ink focus:outline-2 focus:outline-offset-2 focus:outline-ink"
              />
            </div>
            <input
              aria-label="Order quantity slider"
              type="range"
              min={10}
              max={5000}
              step={10}
              value={clampSlider(qty, 10, 5000)}
              onChange={(e) => setQtyInput(e.target.value)}
              className="w-full cursor-pointer"
            />
          </div>

          {/* Consumption per piece */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-4">
              <label htmlFor="calc-cons-num" className="text-[13px] font-bold text-ink">
                Base consumption per piece ({unit})
              </label>
              <input
                id="calc-cons-num"
                type="number"
                min={0}
                max={20}
                step={0.05}
                value={consInput}
                onChange={(e) => setConsInput(e.target.value)}
                className="h-9 w-28 rounded-[4px] border border-input-border bg-white px-2.5 text-right text-[14px] font-bold text-ink focus:border-ink focus:outline-2 focus:outline-offset-2 focus:outline-ink"
              />
            </div>
            <input
              aria-label="Base consumption slider"
              type="range"
              min={0.1}
              max={5}
              step={0.05}
              value={clampSlider(consumption, 0.1, 5)}
              onChange={(e) => setConsInput(e.target.value)}
              className="w-full cursor-pointer"
            />
          </div>

          {!compact && (
            <>
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-4">
                  <label htmlFor="calc-waste-num" className="text-[13px] font-bold text-ink">
                    Wastage allowance (%)
                  </label>
                  <input
                    id="calc-waste-num"
                    type="number"
                    min={0}
                    max={50}
                    step={0.5}
                    value={wasteInput}
                    onChange={(e) => setWasteInput(e.target.value)}
                    className="h-9 w-28 rounded-[4px] border border-input-border bg-white px-2.5 text-right text-[14px] font-bold text-ink focus:border-ink focus:outline-2 focus:outline-offset-2 focus:outline-ink"
                  />
                </div>
                <input
                  aria-label="Wastage percentage slider"
                  type="range"
                  min={0}
                  max={25}
                  step={0.5}
                  value={clampSlider(wastage, 0, 25)}
                  onChange={(e) => setWasteInput(e.target.value)}
                  className="w-full cursor-pointer"
                />
              </div>

              <Input
                label={`Fabric rate (₹ per ${unit === 'm' ? 'meter' : 'kg'})`}
                type="number"
                min={0}
                step={1}
                value={rateInput}
                onChange={(e) => setRateInput(e.target.value)}
              />
            </>
          )}

          {compact && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input
                label="Wastage (%)"
                type="number"
                min={0}
                max={25}
                step={0.5}
                value={wasteInput}
                onChange={(e) => setWasteInput(e.target.value)}
              />
              <Input
                label={`Fabric rate (₹ per ${unit})`}
                type="number"
                min={0}
                step={1}
                value={rateInput}
                onChange={(e) => setRateInput(e.target.value)}
              />
            </div>
          )}

          <p className="border-t border-line pt-4 text-[12px] leading-relaxed text-muted">
            Illustrative estimator. Actual consumption depends on marker efficiency, fabric width/GSM, size ratio, shrinkage, garment construction and order mix.
          </p>
        </div>
      </div>

      {/* Live Dark Atelier Readout Panel */}
      <div className="flex flex-col justify-between rounded-[6px] border border-on-dark-line bg-ink bg-drafting-grid-dark p-6 text-on-dark shadow-[var(--shadow-card-hover)] md:p-7 lg:col-span-5">
        <div className="space-y-6">
          <div className="flex items-center justify-between border-b border-on-dark-line pb-4">
            <span className="text-[11px] font-extrabold uppercase tracking-[0.12em] text-gold">
              Live Production Estimate
            </span>
            <span className="rounded-[4px] border border-on-dark-line bg-ink-soft px-2 py-0.5 text-[11px] font-bold text-on-dark-muted">
              {fabricType === 'woven' ? 'Woven' : 'Knitted'}
            </span>
          </div>

          <div>
            <p className="text-[13px] font-medium text-on-dark-muted">Total fabric required</p>
            <p className="mt-1 text-[34px] font-black leading-tight tracking-tight text-gold">
              <AnimatedNumber
                value={totalFabric}
                format={(v) => `${formatIndianNumber(Number(v.toFixed(2)))} ${unit}`}
              />
            </p>

            {/* Visual Net vs Wastage Bar */}
            <div className="mt-3">
              <div className="flex h-2 w-full overflow-hidden rounded-[2px] bg-on-dark-line">
                <div
                  className="bg-on-dark transition-all duration-200"
                  style={{ width: `${baseShare}%` }}
                />
                <div
                  className="bg-gold transition-all duration-200"
                  style={{ width: `${wasteShare}%` }}
                />
              </div>
              <div className="mt-1.5 flex justify-between text-[11px] text-on-dark-subtle">
                <span>
                  Net: {formatIndianNumber(Number(baseFabric.toFixed(1)))} {unit}
                </span>
                <span>
                  Wastage ({wastage}%): {formatIndianNumber(Number(wastageFabric.toFixed(1)))} {unit}
                </span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 border-t border-on-dark-line pt-5">
            <div>
              <p className="text-[12px] font-medium text-on-dark-muted">Total fabric cost</p>
              <p className="mt-1 text-[22px] font-black leading-tight tracking-tight text-on-dark sm:text-[26px]">
                <AnimatedNumber value={totalCost} format={(v) => formatINR(Math.round(v))} />
              </p>
            </div>
            <div>
              <p className="text-[12px] font-medium text-on-dark-muted">Cost per piece</p>
              <p className="mt-1 text-[22px] font-black leading-tight tracking-tight text-gold-hover sm:text-[26px]">
                <AnimatedNumber value={perPiece} format={(v) => formatINR(v, true)} />
              </p>
            </div>
          </div>

          <p className="text-[12px] text-on-dark-subtle">
            Calculated for {formatIndianNumber(qty)} pcs · {unitFull} @ {formatINR(rate)}/{unit}.
          </p>
        </div>

        {compact && (
          <div className="mt-6 border-t border-on-dark-line pt-5">
            <Link
              href="/calculator"
              className={buttonClasses({ variant: 'primary', size: 'sm', className: 'w-full' })}
            >
              <span>Open full calculator</span>
              <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
