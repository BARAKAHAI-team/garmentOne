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

function clampNumber(val: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(val)) return fallback;
  return Math.min(max, Math.max(min, val));
}

export function FabricCalculator({ compact = false }: FabricCalculatorProps) {
  const [fabricType, setFabricType] = useState<FabricType>('woven');
  const [qty, setQty] = useState(500);
  const [consumption, setConsumption] = useState(1.6);
  const [wastage, setWastage] = useState(5);
  const [rate, setRate] = useState(120);

  const safeQty = qty > 0 && Number.isFinite(qty) ? qty : 1;
  const safeCons = Number.isFinite(consumption) && consumption >= 0 ? consumption : 0;
  const safeWaste = Number.isFinite(wastage) && wastage >= 0 ? wastage : 0;
  const safeRate = Number.isFinite(rate) && rate >= 0 ? rate : 0;

  const totalFabric = safeQty * safeCons * (1 + safeWaste / 100);
  const totalCost = totalFabric * safeRate;
  const perPiece = safeQty > 0 ? totalCost / safeQty : 0;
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
                min={10}
                max={5000}
                step={10}
                value={qty}
                onChange={(e) => setQty(clampNumber(Number(e.target.value), 1, 5000, 10))}
                className="h-9 w-28 rounded-[4px] border border-input-border bg-white px-2.5 text-right text-[14px] font-bold text-ink focus:border-ink focus:outline-2 focus:outline-offset-2 focus:outline-ink"
              />
            </div>
            <input
              aria-label="Order quantity slider"
              type="range"
              min={10}
              max={5000}
              step={10}
              value={clampNumber(qty, 10, 5000, 500)}
              onChange={(e) => setQty(Number(e.target.value))}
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
                min={0.1}
                max={5}
                step={0.05}
                value={consumption}
                onChange={(e) => setConsumption(clampNumber(Number(e.target.value), 0.1, 5, 0.1))}
                className="h-9 w-28 rounded-[4px] border border-input-border bg-white px-2.5 text-right text-[14px] font-bold text-ink focus:border-ink focus:outline-2 focus:outline-offset-2 focus:outline-ink"
              />
            </div>
            <input
              aria-label="Base consumption slider"
              type="range"
              min={0.1}
              max={5}
              step={0.05}
              value={clampNumber(consumption, 0.1, 5, 1.6)}
              onChange={(e) => setConsumption(Number(e.target.value))}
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
                    max={25}
                    step={0.5}
                    value={wastage}
                    onChange={(e) => setWastage(clampNumber(Number(e.target.value), 0, 25, 0))}
                    className="h-9 w-28 rounded-[4px] border border-input-border bg-white px-2.5 text-right text-[14px] font-bold text-ink focus:border-ink focus:outline-2 focus:outline-offset-2 focus:outline-ink"
                  />
                </div>
                <input
                  aria-label="Wastage percentage slider"
                  type="range"
                  min={0}
                  max={25}
                  step={0.5}
                  value={clampNumber(wastage, 0, 25, 5)}
                  onChange={(e) => setWastage(Number(e.target.value))}
                  className="w-full cursor-pointer"
                />
              </div>

              <Input
                label={`Fabric rate (₹ per ${unit === 'm' ? 'meter' : 'kg'})`}
                type="number"
                min={0}
                step={1}
                value={rate}
                onChange={(e) => setRate(Math.max(0, Number(e.target.value) || 0))}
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
                value={wastage}
                onChange={(e) => setWastage(clampNumber(Number(e.target.value), 0, 25, 0))}
              />
              <Input
                label={`Fabric rate (₹ per ${unit})`}
                type="number"
                min={0}
                step={1}
                value={rate}
                onChange={(e) => setRate(Math.max(0, Number(e.target.value) || 0))}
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
            <p className="mt-1 text-[13px] text-on-dark-subtle">Including {safeWaste}% wastage</p>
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
              {fabricType === 'woven' ? 'Woven fabric' : 'Knitted fabric'} · {unitFull} · {safeWaste}% wastage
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
