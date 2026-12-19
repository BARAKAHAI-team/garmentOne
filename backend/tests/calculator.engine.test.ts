import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  calculate,
  EngineError,
  toPublicDefinition,
  validateDefinition,
} from '../src/calculator/engine.ts';
import { evaluateExpr, visibilityAst } from '../src/calculator/expr.ts';
import { computeOrderTotals, roundHalfUpDecimal } from '../src/calculator/money.ts';
import { CalculatorStore } from '../src/calculator/store.ts';
import type { GarmentDefinition, VisibilityAstNode } from '../src/calculator/types.ts';

const REPO_ROOT = path.resolve(import.meta.dirname, '../..');
const SHIRT_PATH = path.join(REPO_ROOT, 'backend', 'definitions', 'shirt.json');
const GOLDEN_PATH = path.join(REPO_ROOT, 'backend', 'tests', 'fixtures', 'shirt_golden.json');
const CONTRAST_GOLDEN_PATH = path.join(REPO_ROOT, 'backend', 'tests', 'fixtures', 'shirt_contrast_golden.json');
const VIS_PATH = path.join(REPO_ROOT, 'backend', 'tests', 'fixtures', 'shirt_visibility_cases.json');

const SHIRT_DEF = JSON.parse(fs.readFileSync(SHIRT_PATH, 'utf-8')) as GarmentDefinition;
const GOLDEN = JSON.parse(fs.readFileSync(GOLDEN_PATH, 'utf-8')) as {
  cases: Array<{
    name: string;
    strict: boolean;
    inputs: Record<string, unknown>;
    assignments: Record<string, string>;
    expected: { main_final_cm: number; main_area_cm2: number; workbook_sanity_6dp: number };
  }>;
  special_cases: {
    top_collar_contrast_1_main_cm: number;
    top_collar_contrast_1_cm: number;
    contrast_1_print_margin_5_cm: number;
  };
};
const CONTRAST_GOLDEN = JSON.parse(fs.readFileSync(CONTRAST_GOLDEN_PATH, 'utf-8')) as {
  scenarios: Array<{
    name: string;
    strict: boolean;
    inputs: Record<string, unknown>;
    assignments: Record<string, string>;
    expected: {
      corrected_main_cm: number;
      excel_compat_main_cm: number;
      contrast_1_cm: number;
      contrast_2_cm: number;
      bias_cm: number;
    };
  }>;
};
const VIS_FIXTURE = JSON.parse(fs.readFileSync(VIS_PATH, 'utf-8')) as {
  cases: Array<{
    field: string;
    expr: string;
    inputs: Record<string, number>;
    expected: boolean;
  }>;
  component_cases: Array<{
    component: string;
    expr: string;
    inputs: Record<string, number>;
    expected: boolean;
  }>;
};

function evalVisibilityAstRef(node: VisibilityAstNode, scope: Record<string, number>): number {
  switch (node.type) {
    case 'num':
      return node.value;
    case 'var':
      return scope[node.name] ?? 0;
    case 'neg':
      return -evalVisibilityAstRef(node.arg, scope);
    case 'bin': {
      const a = evalVisibilityAstRef(node.left, scope);
      const b = evalVisibilityAstRef(node.right, scope);
      switch (node.op) {
        case '+':
          return a + b;
        case '-':
          return a - b;
        case '*':
          return a * b;
        case '/':
          return b === 0 ? 0 : a / b;
        case '%':
          return b === 0 ? 0 : ((a % b) + b) % b;
        case '^':
          return a ** b;
      }
    }
    case 'cmp': {
      const steps = node.ops ?? [{ op: node.op, right: node.right }];
      let left = evalVisibilityAstRef(node.left, scope);
      for (const s of steps) {
        const right = evalVisibilityAstRef(s.right, scope);
        const ok =
          s.op === '<'
            ? left < right
            : s.op === '<='
              ? left <= right
              : s.op === '>'
                ? left > right
                : s.op === '>='
                  ? left >= right
                  : s.op === '=='
                    ? left === right
                    : left !== right;
        if (!ok) return 0;
        left = right;
      }
      return 1;
    }
    case 'call': {
      const args = node.args.map((a) => evalVisibilityAstRef(a, scope));
      switch (node.fn) {
        case 'AND':
          return args.every((v) => v !== 0) ? 1 : 0;
        case 'OR':
          return args.some((v) => v !== 0) ? 1 : 0;
        case 'NOT':
          return args[0] ? 0 : 1;
        case 'MIN':
          return Math.min(...args);
        case 'MAX':
          return Math.max(...args);
        case 'ABS':
          return Math.abs(args[0]);
      }
    }
  }
}

describe('Evaluator security and formula semantics', () => {
  it('supports arithmetic, IF laziness, percent literals, = and <>', () => {
    assert.equal(evaluateExpr('10 * (1 + 3%)', {}), 10.3);
    assert.equal(evaluateExpr('IF(flag = 1, 42, 1 / 0)', { flag: 1 }), 42);
    assert.equal(evaluateExpr('IF(a <> b, 10, 20)', { a: 3, b: 4 }), 10);
    assert.equal(evaluateExpr('ROUND(1.8165, 2)', {}), 1.82);
  });

  it('rejects unsafe syntax, exponent caps, and division by zero', () => {
    assert.throws(() => evaluateExpr('a.b', { a: 1 }), EngineError);
    assert.throws(() => evaluateExpr('a[0]', { a: 1 }), EngineError);
    assert.throws(() => evaluateExpr('lambda x: x', {}), EngineError);
    assert.throws(() => evaluateExpr('"hello"', {}), EngineError);
    assert.throws(() => evaluateExpr('__import__("os")', {}), EngineError);
    assert.throws(() => evaluateExpr('2 ^ 25', {}), EngineError);
    assert.throws(() => evaluateExpr('10 / 0', {}, 'test'), /division by zero/);
  });
});

describe('Definition validation (§4.4 & §5)', () => {
  it('accepts backend/definitions/shirt.json without problems', () => {
    assert.deepEqual(validateDefinition(SHIRT_DEF), []);
  });

  it('detects unknown names, cycles, duplicate keys, bad shares, and bad preset keys', () => {
    const clone = structuredClone(SHIRT_DEF);
    clone.terms[0].expr = 'unknown_var + 1';
    clone.components[0].pieces[0].share = 0.8;
    clone.presets = [{ key: 'bad', label: 'Bad', values: { non_existent_field: 10 } }];
    clone.fields.push({ ...clone.fields[0] });
    const problems = validateDefinition(clone);
    assert.ok(problems.some((p) => p.includes('unknown names')));
    assert.ok(problems.some((p) => p.includes('must be 1')));
    assert.ok(problems.some((p) => p.includes('unknown field')));
    assert.ok(problems.some((p) => p.includes('Duplicate keys')));

    const cyclic = structuredClone(SHIRT_DEF);
    cyclic.terms.push(
      { key: 'cyc_a', label: 'A', expr: 'cyc_b + 1', public: false },
      { key: 'cyc_b', label: 'B', expr: 'cyc_a + 1', public: false }
    );
    assert.ok(validateDefinition(cyclic).some((p) => p.includes('Circular reference')));
  });
});

describe('Shirt parity and known engine results (§3, §5, §12)', () => {
  it('matches all 12 golden parity cases within 1e-9 cm and workbook 6dp sanity', () => {
    for (const tc of GOLDEN.cases) {
      const res = calculate(SHIRT_DEF, tc.inputs, tc.assignments, { strict: tc.strict });
      assert.equal(res.status, 'ok', `Failed ${tc.name}`);
      const main = res.fabrics.main;
      assert.equal(main.used, true);
      if (main.used) {
        assert.ok(
          Math.abs(main.final_cm - tc.expected.main_final_cm) <= 1e-9,
          `${tc.name}: expected ${tc.expected.main_final_cm}, got ${main.final_cm}`
        );
        assert.ok(
          Math.abs(main.final_cm - tc.expected.workbook_sanity_6dp) <= 1e-6,
          `${tc.name} workbook sanity: expected ${tc.expected.workbook_sanity_6dp}, got ${main.final_cm}`
        );
      }
    }
    const sample0 = calculate(SHIRT_DEF, GOLDEN.cases[0].inputs, {}, { strict: false });
    assert.equal(sample0.fabrics.main.used, true);
    if (sample0.fabrics.main.used) {
      assert.ok(Math.abs(sample0.fabrics.main.final_cm - 183.94283675478064) <= 1e-12);
    }
  });

  it('produces 181.6607 cm and 22,806.20 cm² for sample preset (§5.1)', () => {
    const samplePreset = SHIRT_DEF.presets?.[0];
    assert.ok(samplePreset);
    const res = calculate(SHIRT_DEF, samplePreset.values, {}, { strict: true });
    assert.equal(res.status, 'ok');
    const main = res.fabrics.main;
    assert.equal(main.used, true);
    if (main.used) {
      assert.ok(Math.abs(main.area_cm2 - 22806.2) <= 1e-6);
      assert.ok(Math.abs(main.final_cm - 181.6607) <= 1e-3);
      assert.equal(Number(main.final_m.toFixed(2)), 1.82);
    }
  });

  it('computes contrast 1 assignment and printing margin accurately (§12)', () => {
    const baseInp = GOLDEN.cases[0].inputs;
    const c1 = calculate(SHIRT_DEF, baseInp, { 'collar.top': 'contrast_1' }, { strict: false });
    assert.equal(c1.status, 'ok');
    assert.equal(c1.fabrics.main.used, true);
    assert.equal(c1.fabrics.contrast_1.used, true);
    if (c1.fabrics.main.used && c1.fabrics.contrast_1.used) {
      assert.ok(Math.abs(c1.fabrics.main.final_cm - 180.8355) <= 1e-3);
      assert.ok(Math.abs(c1.fabrics.contrast_1.final_cm - 3.6202) <= 1e-3);
    }

    const withMargin = calculate(
      SHIRT_DEF,
      { ...baseInp, contrast_1_print_margin: 5 },
      { 'collar.top': 'contrast_1' },
      { strict: false }
    );
    assert.equal(withMargin.status, 'ok');
    assert.equal(withMargin.fabrics.contrast_1.used, true);
    if (c1.fabrics.contrast_1.used && withMargin.fabrics.contrast_1.used) {
      assert.ok(
        Math.abs(withMargin.fabrics.contrast_1.final_cm - (c1.fabrics.contrast_1.final_cm + 5)) <= 1e-9
      );
    }
  });

  it('returns 14 required errors on blank form with preserved acronyms (§5.4, §12)', () => {
    const blank = calculate(SHIRT_DEF, { main_width_in: 56 }, {}, { strict: true });
    assert.equal(blank.status, 'invalid');
    assert.equal(blank.errors.length, 14);
    assert.ok(blank.errors.some((e) => e.field === 'hps_length' && e.message === 'Enter HPS length'));
    assert.ok(blank.errors.some((e) => e.field === 'half_chest' && e.message === 'Enter half chest'));
  });
});

describe('Public stripping, breakdown mode, and visibility AST parity (§5.2, §5.3, §7)', () => {
  it('evaluates all 768 visibility AST cases identically to Python engine', () => {
    const pub = toPublicDefinition(SHIRT_DEF);
    const astMap = new Map(pub.fields.map((f) => [f.key, f.visible_if]));
    for (const row of VIS_FIXTURE.cases) {
      const node = astMap.get(row.field);
      assert.ok(node, `Missing AST for ${row.field}`);
      assert.equal(Boolean(evalVisibilityAstRef(node, row.inputs)), row.expected);
    }
  });

  it('strips formulas/constants/cut terms from public definition and areas breakdown', () => {
    const pubJson = JSON.stringify(toPublicDefinition(SHIRT_DEF));
    assert.equal(pubJson.includes('allowance_cm'), false);
    assert.equal(pubJson.includes('cuff_length'), false);
    assert.equal(pubJson.includes('"expr"'), false);

    const areasRes = calculate(SHIRT_DEF, SHIRT_DEF.presets![0].values, {}, { breakdownMode: 'areas' });
    assert.equal(areasRes.breakdown.some((b) => b.key.endsWith('_cut') || b.key === 'shrink_factor'), false);

    const fullRes = calculate(SHIRT_DEF, SHIRT_DEF.presets![0].values, {}, { breakdownMode: 'full' });
    assert.equal(fullRes.breakdown.some((b) => b.key.endsWith('_cut')), true);
  });
});

describe('Decimal order totals and rounding HALF_UP (§6, §12)', () => {
  it('computes 908.30 m and 122620.50 INR for sample preset 500 pcs at 135/m', () => {
    const res = calculate(SHIRT_DEF, SHIRT_DEF.presets![0].values, {}, {
      strict: true,
      order: { quantity: 500, rates: { main: 135 } },
    });
    assert.equal(res.status, 'ok');
    assert.ok(res.order);
    assert.equal(res.order.fabrics.main.total_m_str, '908.30');
    assert.equal(res.order.fabrics.main.cost_str, '122620.50');
    assert.equal(res.order.line_total_str, '122620.50');
  });

  it('applies strict ROUND_HALF_UP cleanly', () => {
    assert.equal(roundHalfUpDecimal('10.005', 2).str, '10.01');
    assert.equal(roundHalfUpDecimal('10.004', 2).str, '10.00');
    const totals = computeOrderTotals(
      {
        main: {
          used: true,
          label: 'Main fabric',
          width_in: 56,
          area_cm2: 1000,
          steps: { final_cm: 123.456 },
          final_cm: 123.456,
          final_m: 1.23456,
        },
      },
      10,
      { main: 100.05 }
    );
    // 123.456 / 100 * 10 = 12.3456 -> 12.35 m -> 12.35 * 100.05 = 1235.6175 -> 1235.62
    assert.equal(totals.fabrics.main.total_m_str, '12.35');
    assert.equal(totals.fabrics.main.cost_str, '1235.62');
  });
});

describe('Second garment extensibility without code changes (§13)', () => {
  it('seeds a minimal fake pant definition and calculates it cleanly', async () => {
    const fakePant: GarmentDefinition = {
      schema_version: 1,
      garment: { slug: 'pant', name: 'Trouser (Fake Test)', version: 1 },
      units: { measurements: 'cm', fabric_width: 'inch', result: 'cm' },
      sections: [
        { key: 'fabric', label: 'Fabric' },
        { key: 'legs', label: 'Legs' },
      ],
      fields: [
        { key: 'main_width_in', label: 'Fabric width', section: 'fabric', type: 'number', unit: 'inch', required: true, default: 58 },
        { key: 'main_print_margin', label: 'Printing margin', section: 'fabric', type: 'number', unit: 'cm', required: false, default: 0 },
        { key: 'main_embroidery_margin', label: 'Embroidery margin', section: 'fabric', type: 'number', unit: 'cm', required: false, default: 0 },
        { key: 'outseam', label: 'Outseam', section: 'legs', type: 'number', unit: 'cm', required: true, allowance_cm: 4 },
        { key: 'thigh', label: 'Thigh', section: 'legs', type: 'number', unit: 'cm', required: true, allowance_cm: 3 },
      ],
      constants: { cm_per_inch: { value: 2.54, label: 'cm/in' } },
      terms: [
        { key: 'shrink_factor', label: 'Shrinkage', expr: '0.05', public: false },
        { key: 'leg_area', label: 'Legs', unit: 'cm²', expr: 'outseam_cut * thigh_cut * 2', public: true },
      ],
      components: [
        { key: 'legs', label: 'Legs', area: 'leg_area', assignable: false, pieces: [{ key: 'whole', label: 'Legs', share: 1 }] },
      ],
      fabrics: [
        { key: 'main', label: 'Main fabric', width_field: 'main_width_in', print_margin_field: 'main_print_margin', embroidery_margin_field: 'main_embroidery_margin', buffer_pct: 3, extra_length_cm: 0, extra_buffer_cm: 0 },
      ],
      fabric_pipeline: [
        { key: 'ready_cm', label: 'Ready', expr: 'area / width_cm' },
        { key: 'buffered_cm', label: 'Buffered', expr: 'ready_cm * (1 + buffer)' },
        { key: 'shrunk_cm', label: 'Shrunk', expr: 'buffered_cm * (1 + shrink_factor)' },
        { key: 'final_cm', label: 'Final', expr: 'shrunk_cm + print_margin + embroidery_margin' },
      ],
    };

    const store = new CalculatorStore('memory');
    await store.seedAndPublishDefinition(SHIRT_DEF, { notes: 'v1' });
    await store.seedAndPublishDefinition(fakePant, { notes: 'fake pant test' });

    const garments = await store.listPublishedGarments();
    assert.ok(garments.some((g) => g.slug === 'pant'));

    const loaded = await store.getPublishedGarment('pant');
    assert.ok(loaded);
    const calcRes = calculate(loaded.definition, { outseam: 100, thigh: 32, main_width_in: 58 });
    assert.equal(calcRes.status, 'ok');
    assert.equal(calcRes.fabrics.main.used, true);
  });
});

describe('Contrast 1, Contrast 2 & Bias fabrics (v2, §2, §3, §7, §8)', () => {
  it('matches all contrast golden workbook scenarios in excel_compat and corrected modes to 1e-9', () => {
    for (const sc of CONTRAST_GOLDEN.scenarios) {
      const corr = calculate(SHIRT_DEF, sc.inputs, sc.assignments, {
        strict: sc.strict,
        mode: 'corrected',
      });
      const compat = calculate(SHIRT_DEF, sc.inputs, sc.assignments, {
        strict: sc.strict,
        mode: 'excel_compat',
      });
      assert.equal(corr.status, 'ok', `corrected failed: ${sc.name}`);
      assert.equal(compat.status, 'ok', `excel_compat failed: ${sc.name}`);

      if (corr.fabrics.main.used && compat.fabrics.main.used) {
        assert.ok(
          Math.abs(corr.fabrics.main.final_cm - sc.expected.corrected_main_cm) <= 1e-9,
          `${sc.name} corrected main mismatch`
        );
        assert.ok(
          Math.abs(compat.fabrics.main.final_cm - sc.expected.excel_compat_main_cm) <= 1e-9,
          `${sc.name} excel_compat main mismatch`
        );
        assert.ok(
          compat.fabrics.main.final_cm > corr.fabrics.main.final_cm + 0.5,
          `${sc.name} expected corrected main to reduce realistically vs excel_compat`
        );
      }

      if (sc.expected.contrast_1_cm > 0) {
        assert.equal(corr.fabrics.contrast_1.used, true);
        assert.equal(compat.fabrics.contrast_1.used, true);
        if (corr.fabrics.contrast_1.used && compat.fabrics.contrast_1.used) {
          assert.ok(Math.abs(corr.fabrics.contrast_1.final_cm - sc.expected.contrast_1_cm) <= 1e-9);
          assert.ok(Math.abs(compat.fabrics.contrast_1.final_cm - sc.expected.contrast_1_cm) <= 1e-9);
        }
      }
      if (sc.expected.contrast_2_cm > 0) {
        assert.equal(corr.fabrics.contrast_2.used, true);
        assert.equal(compat.fabrics.contrast_2.used, true);
        if (corr.fabrics.contrast_2.used && compat.fabrics.contrast_2.used) {
          assert.ok(Math.abs(corr.fabrics.contrast_2.final_cm - sc.expected.contrast_2_cm) <= 1e-9);
          assert.ok(Math.abs(compat.fabrics.contrast_2.final_cm - sc.expected.contrast_2_cm) <= 1e-9);
        }
      }
      if (sc.expected.bias_cm > 0) {
        assert.equal(corr.fabrics.bias.used, true);
        assert.equal(compat.fabrics.bias.used, true);
        if (corr.fabrics.bias.used && compat.fabrics.bias.used) {
          assert.ok(Math.abs(corr.fabrics.bias.final_cm - sc.expected.bias_cm) <= 1e-9);
          assert.ok(Math.abs(compat.fabrics.bias.final_cm - sc.expected.bias_cm) <= 1e-9);
        }
      }
    }
  });

  it('reproduces all UI sample preset scenarios accurately to 4 decimal places', () => {
    const sample = SHIRT_DEF.presets![0].values;

    // 1. All main
    const s1 = calculate(SHIRT_DEF, sample, {}, { strict: true, mode: 'corrected' });
    assert.equal(s1.status, 'ok');
    assert.equal(s1.mode, 'corrected');
    assert.equal(s1.main_saving_cm, 0);
    if (s1.fabrics.main.used) {
      assert.ok(Math.abs(s1.fabrics.main.final_cm - 181.6607) <= 1e-4);
    }

    // Also identical between corrected and excel_compat when all pieces on main (§7 #10)
    const s1Compat = calculate(SHIRT_DEF, sample, {}, { strict: true, mode: 'excel_compat' });
    assert.equal(s1Compat.status, 'ok');
    assert.equal(s1Compat.main_saving_cm, undefined);
    if (s1.fabrics.main.used && s1Compat.fabrics.main.used) {
      assert.ok(Math.abs(s1.fabrics.main.final_cm - s1Compat.fabrics.main.final_cm) <= 1e-12);
    }

    // 2. Top collar to contrast 1, width 56
    const s2 = calculate(
      SHIRT_DEF,
      { ...sample, contrast_1_width_in: 56 },
      { 'collar.top': 'contrast_1' },
      { strict: true, mode: 'corrected' }
    );
    assert.equal(s2.status, 'ok');
    if (s2.fabrics.main.used && s2.fabrics.contrast_1.used) {
      assert.ok(Math.abs(s2.fabrics.main.final_cm - 178.5534) <= 1e-4);
      assert.ok(Math.abs(s2.fabrics.contrast_1.final_cm - 3.6202) <= 1e-4);
      assert.ok(typeof s2.main_saving_cm === 'number' && Math.abs(s2.main_saving_cm - (181.6607 - 178.5534)) <= 1e-3);
    }

    // 3. Collar (top + inner) and cuffs (top + inner) to contrast 1, width 44
    const s3 = calculate(
      SHIRT_DEF,
      { ...sample, contrast_1_width_in: 44 },
      {
        'collar.top': 'contrast_1',
        'collar.inner': 'contrast_1',
        'cuff.top': 'contrast_1',
        'cuff.inner': 'contrast_1',
      },
      { strict: true, mode: 'corrected' }
    );
    assert.equal(s3.status, 'ok');
    if (s3.fabrics.main.used && s3.fabrics.contrast_1.used) {
      assert.ok(Math.abs(s3.fabrics.main.final_cm - 169.0738) <= 1e-4);
      assert.ok(Math.abs(s3.fabrics.contrast_1.final_cm - 18.6638) <= 1e-4);
      assert.ok(Math.abs(s3.fabrics.contrast_1.area_cm2 - 1580.2) <= 0.1);
    }

    // 4. Collar & band to contrast 1 (56), cuffs to contrast 2 (44), top front placket to bias (58)
    const s4 = calculate(
      SHIRT_DEF,
      { ...sample, contrast_1_width_in: 56, contrast_2_width_in: 44, bias_width_in: 58 },
      {
        'collar.top': 'contrast_1',
        'collar.inner': 'contrast_1',
        'collar_band.top': 'contrast_1',
        'collar_band.inner': 'contrast_1',
        'cuff.top': 'contrast_2',
        'cuff.inner': 'contrast_2',
        'front_placket.top': 'bias',
      },
      { strict: true, mode: 'corrected' }
    );
    assert.equal(s4.status, 'ok');
    if (
      s4.fabrics.main.used &&
      s4.fabrics.contrast_1.used &&
      s4.fabrics.contrast_2.used &&
      s4.fabrics.bias.used
    ) {
      assert.ok(Math.abs(s4.fabrics.main.final_cm - 160.1127) <= 1e-4);
      assert.ok(Math.abs(s4.fabrics.contrast_1.final_cm - 12.5485) <= 1e-4);
      assert.ok(Math.abs(s4.fabrics.contrast_2.final_cm - 9.4488) <= 1e-4);
      assert.ok(Math.abs(s4.fabrics.bias.final_cm - 4.9549) <= 1e-4);
    }

    // 5. Top collar to contrast 1 with a 5 cm printing margin
    const s5 = calculate(
      SHIRT_DEF,
      { ...sample, contrast_1_width_in: 56, contrast_1_print_margin: 5 },
      { 'collar.top': 'contrast_1' },
      { strict: true, mode: 'corrected' }
    );
    assert.equal(s5.status, 'ok');
    if (s5.fabrics.contrast_1.used) {
      assert.ok(Math.abs(s5.fabrics.contrast_1.final_cm - 8.6202) <= 1e-4);
    }
  });

  it('conserves total fabric area under random assignments without double counting (property test)', () => {
    const sample = SHIRT_DEF.presets![0].values;
    const inputs = {
      ...sample,
      has_pocket_patch: 1,
      pocket_patch_height: 3,
      has_side_gusset: 1,
      gusset_length: 5,
      gusset_width: 3,
      pocket_qty: 1,
      pocket_length: 14,
      pocket_width: 12,
      flap_qty: 1,
      flap_height: 5,
      has_neck_piping: 1,
      neck_piping: 1.5,
      contrast_1_width_in: 56,
      contrast_2_width_in: 44,
      bias_width_in: 58,
    };

    const assignablePieces: string[] = [];
    for (const c of SHIRT_DEF.components) {
      if (!c.assignable) continue;
      for (const p of c.pieces) assignablePieces.push(`${c.key}.${p.key}`);
    }

    const targets = ['main', 'contrast_1', 'contrast_2', 'bias'];
    let seed = 42;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 0x100000000;
    };

    for (let trial = 0; trial < 50; trial += 1) {
      const assignments: Record<string, string> = {};
      for (const pk of assignablePieces) {
        assignments[pk] = targets[Math.floor(rand() * targets.length)];
      }
      const res = calculate(SHIRT_DEF, inputs, assignments, { strict: true });
      assert.equal(res.status, 'ok');

      const sumCompAreas = res.components.reduce((acc, c) => acc + c.area_cm2, 0);
      const sumPieceAreas = res.components.reduce(
        (acc, c) => acc + c.pieces.reduce((pa, p) => pa + p.area_cm2, 0),
        0
      );
      const sumFabAreas = Object.values(res.fabrics).reduce(
        (acc, fb) => acc + (fb.used ? fb.area_cm2 : 0),
        0
      );

      assert.ok(Math.abs(sumPieceAreas - sumCompAreas) <= 1e-8);
      assert.ok(Math.abs(sumFabAreas - sumCompAreas) <= 1e-8);
    }
  });

  it('enforces validation rules, invisible component ignoring, unused margins, and component visibility ASTs', () => {
    const sample = SHIRT_DEF.presets![0].values;

    // Non-assignable component assigned -> error
    const nonAssign = calculate(
      SHIRT_DEF,
      { ...sample, contrast_1_width_in: 56 },
      { 'body.whole': 'contrast_1' },
      { strict: true }
    );
    assert.equal(nonAssign.status, 'invalid');
    assert.ok(nonAssign.errors.some((e) => e.field === 'body.whole'));

    // Unknown fabric -> error
    const unknownFab = calculate(SHIRT_DEF, sample, { 'collar.top': 'silk_trim' }, { strict: true });
    assert.equal(unknownFab.status, 'invalid');
    assert.ok(unknownFab.errors.some((e) => e.field === 'collar.top'));

    // Used fabric without width -> field error
    const missingWidth = calculate(
      SHIRT_DEF,
      { ...sample, contrast_1_width_in: null },
      { 'collar.top': 'contrast_1' },
      { strict: true }
    );
    assert.equal(missingWidth.status, 'invalid');
    assert.ok(
      missingWidth.errors.some(
        (e) => e.field === 'contrast_1_width_in' && e.message === 'Enter contrast fabric 1 width'
      )
    );

    // Used fabric omitted width in strict mode -> field error
    const omittedWidth = calculate(
      SHIRT_DEF,
      sample,
      { 'collar.top': 'contrast_1' },
      { strict: true }
    );
    assert.equal(omittedWidth.status, 'invalid');
    assert.ok(omittedWidth.errors.some((e) => e.field === 'contrast_1_width_in'));

    // Assignment on invisible component ignored, unused fabric margins ignored
    const hiddenPartAssigned = calculate(
      SHIRT_DEF,
      {
        ...sample,
        pocket_qty: 0,
        contrast_2_width_in: 56,
        contrast_2_print_margin: 99,
      },
      { 'pocket.whole': 'contrast_2' },
      { strict: true }
    );
    assert.equal(hiddenPartAssigned.status, 'ok');
    assert.equal(hiddenPartAssigned.fabrics.contrast_2.used, false);
    assert.ok(
      hiddenPartAssigned.warnings.some((w) => w.field === 'contrast_2_width_in')
    );

    // All assignable pieces moved off main -> valid using non-assignable parts on main
    const allMoved: Record<string, string> = {};
    for (const c of SHIRT_DEF.components) {
      if (c.assignable) {
        for (const p of c.pieces) allMoved[`${c.key}.${p.key}`] = 'contrast_1';
      }
    }
    const allMovedRes = calculate(
      SHIRT_DEF,
      { ...sample, contrast_1_width_in: 56 },
      allMoved,
      { strict: true }
    );
    assert.equal(allMovedRes.status, 'ok');
    assert.equal(allMovedRes.fabrics.main.used, true);
    assert.equal(allMovedRes.fabrics.contrast_1.used, true);

    // Component visible_if AST parity across all 576 fixture rows
    const pub = toPublicDefinition(SHIRT_DEF);
    const compAstMap = new Map(pub.components.map((c) => [c.key, c.visible_if]));
    for (const row of VIS_FIXTURE.component_cases) {
      const node = compAstMap.get(row.component);
      assert.ok(node, `Missing component AST for ${row.component}`);
      assert.equal(Boolean(evalVisibilityAstRef(node, row.inputs)), row.expected);
    }

    // Pipeline override validation rejects unknown variable names
    const badOverride = structuredClone(SHIRT_DEF);
    badOverride.pipeline_overrides!.excel_compat!.main![0].expr = 'non_existent_var / width_cm';
    assert.ok(validateDefinition(badOverride).some((p) => p.includes('unknown names')));
  });
});
