import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  evaluateVisibilityAst,
  getEffectiveAssignments,
  isComponentVisible,
  isFieldVisible,
} from '../calculator/visibility.ts';
import { migrateDraftSnapshot } from '../calculator/draft.ts';
import { computeOrderTotals } from '../calculator/server/money.ts';
import {
  buildInitialRawInputs,
  buildNumericScope,
  formatAreaCm2,
  formatCm,
  formatMetres,
  formatMoneyINR,
  parseDecimalInput,
  serializeInputsForApi,
} from '../calculator/format.ts';

const REPO_ROOT = path.resolve(import.meta.dirname, '../../../..');
const VIS_PATH = path.join(REPO_ROOT, 'backend', 'tests', 'fixtures', 'shirt_visibility_cases.json');
const SHIRT_PATH = path.join(REPO_ROOT, 'backend', 'definitions', 'shirt.json');

const VIS_FIXTURE = JSON.parse(fs.readFileSync(VIS_PATH, 'utf-8'));
const SHIRT_RAW = JSON.parse(fs.readFileSync(SHIRT_PATH, 'utf-8'));

// Convert backend shirt visible_if strings to AST by checking shared fixture structure via backend AST or recreating equivalent visibility map?
// Wait: let's test evaluateVisibilityAst directly against all 768 cases using explicit ASTs matching `shirt.json` visible_if expressions!
const FIELD_ASTS = {
  pleat_depth: {
    type: 'cmp',
    op: '==',
    left: { type: 'var', name: 'has_back_pleat' },
    right: { type: 'num', value: 1 },
  },
  neck_piping: {
    type: 'cmp',
    op: '==',
    left: { type: 'var', name: 'has_neck_piping' },
    right: { type: 'num', value: 1 },
  },
  pocket_length: {
    type: 'cmp',
    op: '>',
    left: { type: 'var', name: 'pocket_qty' },
    right: { type: 'num', value: 0 },
  },
  pocket_width: {
    type: 'call',
    fn: 'OR',
    args: [
      { type: 'cmp', op: '>', left: { type: 'var', name: 'pocket_qty' }, right: { type: 'num', value: 0 } },
      { type: 'cmp', op: '==', left: { type: 'var', name: 'has_pocket_patch' }, right: { type: 'num', value: 1 } },
    ],
  },
  flap_height: {
    type: 'cmp',
    op: '>',
    left: { type: 'var', name: 'flap_qty' },
    right: { type: 'num', value: 0 },
  },
  pocket_patch_height: {
    type: 'cmp',
    op: '==',
    left: { type: 'var', name: 'has_pocket_patch' },
    right: { type: 'num', value: 1 },
  },
  gusset_length: {
    type: 'cmp',
    op: '==',
    left: { type: 'var', name: 'has_side_gusset' },
    right: { type: 'num', value: 1 },
  },
  gusset_width: {
    type: 'cmp',
    op: '==',
    left: { type: 'var', name: 'has_side_gusset' },
    right: { type: 'num', value: 1 },
  },
};

const COMPONENT_ASTS = {
  pocket: { type: 'cmp', op: '>', left: { type: 'var', name: 'pocket_qty' }, right: { type: 'num', value: 0 } },
  pocket_flap: { type: 'cmp', op: '>', left: { type: 'var', name: 'flap_qty' }, right: { type: 'num', value: 0 } },
  pocket_patch: { type: 'cmp', op: '==', left: { type: 'var', name: 'has_pocket_patch' }, right: { type: 'num', value: 1 } },
  side_gusset: { type: 'cmp', op: '==', left: { type: 'var', name: 'has_side_gusset' }, right: { type: 'num', value: 1 } },
  neck_piping: { type: 'cmp', op: '==', left: { type: 'var', name: 'has_neck_piping' }, right: { type: 'num', value: 1 } },
  pleat: { type: 'cmp', op: '==', left: { type: 'var', name: 'has_back_pleat' }, right: { type: 'num', value: 1 } },
};

describe('Frontend visibility AST parity (§9.4, §12)', () => {
  it('matches all 768 cases in shared shirt_visibility_cases.json', () => {
    for (const row of VIS_FIXTURE.cases) {
      const ast = FIELD_ASTS[row.field];
      assert.ok(ast, `Missing AST for ${row.field}`);
      const actual = Boolean(evaluateVisibilityAst(ast, row.inputs));
      assert.equal(actual, row.expected, `Mismatch on ${row.field} with ${JSON.stringify(row.inputs)}`);
    }
  });

  it('preserves dependent typed values in state when toggle flips off then back on', () => {
    const fields = SHIRT_RAW.fields.map((f) => ({
      ...f,
      required: Boolean(f.required),
      visible_if: FIELD_ASTS[f.key] ?? null,
    }));

    const raw = buildInitialRawInputs(fields);
    // Toggle side gusset on & type measurements
    raw.has_side_gusset = '1';
    raw.gusset_length = '6.5';
    raw.gusset_width = '3,25';

    const scopeOn = buildNumericScope(fields, raw);
    const gussetField = fields.find((f) => f.key === 'gusset_length');
    assert.equal(isFieldVisible(gussetField, scopeOn, new Set(['main'])), true);

    // Toggle off: value stays in raw state, field becomes hidden
    raw.has_side_gusset = '0';
    const scopeOff = buildNumericScope(fields, raw);
    assert.equal(isFieldVisible(gussetField, scopeOff, new Set(['main'])), false);

    // Toggle back on: typed measurement restores immediately
    raw.has_side_gusset = '1';
    const scopeRestored = buildNumericScope(fields, raw);
    assert.equal(isFieldVisible(gussetField, scopeRestored, new Set(['main'])), true);
    const serialized = serializeInputsForApi(fields, raw);
    assert.equal(serialized.gusset_length, 6.5);
    assert.equal(serialized.gusset_width, 3.25);
  });
  it('matches all 576 component visibility cases in shared shirt_visibility_cases.json and ignores hidden assignments cleanly', () => {
    const publicLikeDef = {
      components: SHIRT_RAW.components.map((c) => ({
        key: c.key,
        label: c.label,
        group: c.group ?? null,
        visible_if: COMPONENT_ASTS[c.key] ?? null,
        assignable: c.assignable,
        pieces: c.pieces.map((p) => ({ key: p.key, label: p.label })),
      })),
    };
    for (const row of VIS_FIXTURE.component_cases) {
      const ast = COMPONENT_ASTS[row.component];
      assert.ok(ast, `Missing component AST for ${row.component}`);
      const actual = Boolean(evaluateVisibilityAst(ast, row.inputs));
      assert.equal(actual, row.expected, `Component mismatch on ${row.component}`);
    }

    // Keeping invisible assignments in state while omitting them from sent assignments
    const stateAssignments = { 'collar.top': 'contrast_1', 'pocket.whole': 'contrast_1' };
    const offScope = { pocket_qty: 0, flap_qty: 0, has_pocket_patch: 0, has_side_gusset: 0, has_neck_piping: 0, has_back_pleat: 1 };
    const sentOff = getEffectiveAssignments(publicLikeDef, stateAssignments, ['contrast_1'], offScope);
    assert.deepEqual(sentOff, { 'collar.top': 'contrast_1' });
    assert.equal(stateAssignments['pocket.whole'], 'contrast_1');

    const pocketComp = publicLikeDef.components.find((c) => c.key === 'pocket');
    assert.equal(isComponentVisible(pocketComp, offScope), false);

    const onScope = { ...offScope, pocket_qty: 1 };
    assert.equal(isComponentVisible(pocketComp, onScope), true);
    const sentOn = getEffectiveAssignments(publicLikeDef, stateAssignments, ['contrast_1'], onScope);
    assert.deepEqual(sentOn, { 'collar.top': 'contrast_1', 'pocket.whole': 'contrast_1' });
  });
});

describe('Multi-fabric costing and draft v1->v2 migration (§5.6, §8)', () => {
  it('reconciles multi-fabric order costing per used fabric and ignores unused rates', () => {
    const totals = computeOrderTotals(
      {
        main: {
          used: true,
          label: 'Main fabric',
          width_in: 56,
          area_cm2: 19546,
          steps: {},
          final_cm: 160.1127,
          final_m: 1.601127,
        },
        contrast_1: {
          used: true,
          label: 'Contrast fabric 1',
          width_in: 56,
          area_cm2: 1200,
          steps: {},
          final_cm: 12.5485,
          final_m: 0.125485,
        },
        contrast_2: {
          used: true,
          label: 'Contrast fabric 2',
          width_in: 44,
          area_cm2: 800,
          steps: {},
          final_cm: 9.4488,
          final_m: 0.094488,
        },
        bias: {
          used: false,
          label: 'Bias trim',
        },
      },
      500,
      {
        main: 135,
        contrast_1: 220,
        contrast_2: 185,
        bias: 999,
      }
    );
    // Unused bias rate must be excluded from totals.fabrics and totals.lines
    assert.equal(Object.keys(totals.fabrics).length, 3);
    assert.equal(totals.lines.length, 3);
    const sumCost = totals.lines.reduce((s, l) => s + l.cost, 0);
    assert.equal(Number(sumCost.toFixed(2)), totals.line_total);
    for (const line of totals.lines) {
      assert.equal(
        Number((line.total_m * line.rate).toFixed(2)),
        line.cost,
        `Displayed metres * rate mismatch on ${line.fabric}`
      );
    }
  });

  it('migrates v1 localStorage drafts safely (no assignments = all main, existing assignments derive addedFabrics)', () => {
    const oldEmpty = migrateDraftSnapshot({
      schemaVersion: 1,
      updatedAt: '2026-12-01T00:00:00.000Z',
      activeLineId: 'line-1',
      lines: [
        {
          id: 'line-1',
          garmentSlug: 'shirt',
          garmentName: 'Shirt',
          version: 1,
          label: 'Shirt 1',
          rawInputs: { main_width_in: '56' },
          assignments: {},
          contrastEnabled: false,
          quantityRaw: '100',
          ratesRaw: { main: '135' },
          touched: {},
        },
      ],
      meta: { buyer: 'Arvind' },
    });
    assert.ok(oldEmpty);
    assert.equal(oldEmpty.schemaVersion, 2);
    assert.deepEqual(oldEmpty.lines[0].addedFabrics, []);
    assert.deepEqual(oldEmpty.lines[0].fabricNames, {});

    const oldWithContrast = migrateDraftSnapshot({
      schemaVersion: 1,
      activeLineId: 'line-2',
      lines: [
        {
          id: 'line-2',
          garmentSlug: 'shirt',
          garmentName: 'Shirt',
          version: 1,
          label: 'Shirt 2',
          rawInputs: { main_width_in: '56', contrast_1_width_in: '44' },
          assignments: { 'collar.top': 'contrast_1' },
          contrastEnabled: true,
          quantityRaw: '50',
          ratesRaw: { main: '120', contrast_1: '200' },
          touched: {},
        },
      ],
      meta: {},
    });
    assert.ok(oldWithContrast);
    assert.deepEqual(oldWithContrast.lines[0].addedFabrics, ['contrast_1']);
  });
});

describe('Frontend calculator number formatting and parsing (§9.10)', () => {
  it('formats metres, cm, areas, and INR money accurately', () => {
    assert.equal(formatMetres(908.3), '908.30');
    assert.equal(formatCm(181.6607), '181.66');
    assert.equal(formatAreaCm2(22806.2), '22,806.20');
    assert.equal(formatAreaCm2(22806), '22,806');
    assert.equal(formatMoneyINR(122620.5), '₹1,22,620.50');
    assert.equal(formatMoneyINR(122620, true), '₹1,22,620');
    assert.equal(formatMoneyINR(122620, false), '₹1,22,620.00');
  });

  it('accepts comma decimals and treats empty string as null while keeping 0 as 0', () => {
    assert.equal(parseDecimalInput('60,5'), 60.5);
    assert.equal(parseDecimalInput(''), null);
    assert.equal(parseDecimalInput('   '), null);
    assert.equal(parseDecimalInput('0'), 0);
  });
});
