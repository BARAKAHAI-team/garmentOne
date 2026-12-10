'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Select } from '@/components/ui/Select';
import { Input } from '@/components/ui/Input';
import { buttonClasses } from '@/components/ui/Button';
import { formatINR, formatIndianNumber } from '@/lib/format';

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

  const totalFabric = qty * consumption * (1 + wastage / 100);
  const totalCost = totalFabric * rate;
  const perPiece = qty > 0 ? totalCost / qty : 0;
  const unit = fabricType === 'woven' ? 'm' : 'kg';
  const unitFull = fabricType === 'woven' ? 'meters' : 'kilograms';

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      <div className="rounded-[6px] border border-line bg-white p-5 md:p-6 lg:col-span-7">
        <div className="space-y-5">
          <Select
            label="Garment / fabric type"
            value={fabricType}
            onChange={(e) => setFabricType(e.target.value as FabricType)}
            options={[
              { value: 'woven', label: 'Woven fabric · consumption in meters' },
              { value: 'knit', label: 'Knitted fabric · consumption in kg' },
            ]}
          />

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
              {/* Wastage */}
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

          <p className="text-[12px] leading-relaxed text-muted">
            Illustrative estimator. Actual consumption depends on marker efficiency, fabric width/GSM, size ratio, shrinkage, garment construction and order mix.
          </p>
        </div>
      </div>

      <div className="flex flex-col justify-between rounded-[6px] bg-ink p-6 text-on-dark lg:col-span-5">
        <div className="space-y-6">
          <div>
            <p className="text-[13px] font-medium text-on-dark-muted">Total fabric required</p>
            <p className="mt-1 text-[32px] font-black leading-tight tracking-tight text-gold">
              {formatIndianNumber(Number(totalFabric.toFixed(2)))} {unit}
            </p>
            <p className="mt-1 text-[13px] text-on-dark-subtle">Including {wastage}% wastage</p>
          </div>

          <div className="border-t border-on-dark-line pt-5">
            <p className="text-[13px] font-medium text-on-dark-muted">Estimated total fabric cost</p>
            <p className="mt-1 text-[28px] font-black leading-tight tracking-tight text-on-dark">
              {formatINR(Math.round(totalCost))}
            </p>
          </div>

          <div className="border-t border-on-dark-line pt-5">
            <p className="text-[13px] font-medium text-on-dark-muted">Fabric cost per garment</p>
            <p className="mt-1 text-[24px] font-extrabold text-on-dark">
              {formatINR(perPiece, true)}
            </p>
            <p className="mt-2 text-[13px] text-on-dark-subtle">
              {fabricType === 'woven' ? 'Woven fabric' : 'Knitted fabric'} · {unitFull} · {wastage}% wastage
            </p>
          </div>
        </div>

        {compact && (
          <div className="mt-6 border-t border-on-dark-line pt-5">
            <Link
              href="/calculator"
              className={buttonClasses({ variant: 'primary', size: 'sm', className: 'w-full' })}
            >
              Open full calculator
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
