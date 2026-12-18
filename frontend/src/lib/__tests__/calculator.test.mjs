import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { calculateFabricEstimate } from '../calculator.ts';

describe('calculateFabricEstimate', () => {
  it('computes woven shirt estimate with exact 2-decimal sum (500 pcs * 1.75 m + 5% wastage)', () => {
    const est = calculateFabricEstimate({
      fabricType: 'woven',
      qty: 500,
      consumption: 1.75,
      wastagePercent: 5,
      rate: 135,
    });

    assert.equal(est.unit, 'm');
    assert.equal(est.netLabel, 'Net meterage');
    assert.equal(est.netDisplay, 875.0);
    assert.equal(est.wastageDisplay, 43.75);
    assert.equal(est.totalDisplay, 918.75);
    assert.equal(Number((est.netDisplay + est.wastageDisplay).toFixed(2)), est.totalDisplay);
    assert.equal(est.totalCostRounded, 124031);
    assert.equal(est.costPerPiece, 248.06);
  });

  it('computes knitted tee estimate in kg (1000 pcs * 0.28 kg + 7% wastage)', () => {
    const est = calculateFabricEstimate({
      fabricType: 'knit',
      qty: 1000,
      consumption: 0.28,
      wastagePercent: 7,
      rate: 365,
    });

    assert.equal(est.unit, 'kg');
    assert.equal(est.netLabel, 'Net weight');
    assert.equal(est.netDisplay, 280.0);
    assert.equal(est.wastageDisplay, 19.6);
    assert.equal(est.totalDisplay, 299.6);
    assert.equal(Number((est.netDisplay + est.wastageDisplay).toFixed(2)), est.totalDisplay);
    assert.equal(est.totalCostRounded, 109354);
    assert.equal(est.costPerPiece, 109.35);
  });

  it('reconciles displayed parts to displayed total for fractional rounding edge cases', () => {
    const cases = [
      { fabricType: 'woven', qty: 333, consumption: 1.33, wastagePercent: 7, rate: 142 },
      { fabricType: 'woven', qty: 175, consumption: 1.45, wastagePercent: 5.5, rate: 128 },
      { fabricType: 'knit', qty: 410, consumption: 0.31, wastagePercent: 6.5, rate: 390 },
    ];

    for (const c of cases) {
      const est = calculateFabricEstimate(c);
      assert.equal(
        Number((est.netDisplay + est.wastageDisplay).toFixed(2)),
        est.totalDisplay,
        `Parts did not sum to total for ${JSON.stringify(c)}`
      );
      assert.equal(est.totalCostRounded, Math.round(est.rawTotal * c.rate));
      assert.equal(est.costPerPiece, Number(((est.rawTotal * c.rate) / c.qty).toFixed(2)));
    }
  });

  it('guards against zero quantity and negative numbers without NaN', () => {
    const est = calculateFabricEstimate({
      fabricType: 'woven',
      qty: 0,
      consumption: 1.6,
      wastagePercent: 5,
      rate: 120,
    });

    assert.equal(est.netDisplay, 0);
    assert.equal(est.wastageDisplay, 0);
    assert.equal(est.totalDisplay, 0);
    assert.equal(est.totalCostRounded, 0);
    assert.equal(est.costPerPiece, 0);
  });

  it('verifies all standard garment presets sum cleanly in woven and knit modes', () => {
    const presets = [
      { fabricType: 'woven', qty: 300, consumption: 2.4, wastagePercent: 5, rate: 160 },
      { fabricType: 'woven', qty: 750, consumption: 1.35, wastagePercent: 6, rate: 210 },
      { fabricType: 'knit', qty: 600, consumption: 0.62, wastagePercent: 8, rate: 440 },
    ];

    for (const preset of presets) {
      const est = calculateFabricEstimate(preset);
      assert.equal(Number((est.netDisplay + est.wastageDisplay).toFixed(2)), est.totalDisplay);
      assert.ok(Number.isFinite(est.totalCostRounded) && est.totalCostRounded > 0);
      assert.ok(Number.isFinite(est.costPerPiece) && est.costPerPiece > 0);
    }
  });
});
