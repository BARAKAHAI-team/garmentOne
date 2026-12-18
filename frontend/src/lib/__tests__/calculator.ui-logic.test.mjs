import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { evaluateVisibilityAst, isFieldVisible } from '../calculator/visibility.ts';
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
