import { EngineError, evaluateExpr, namesIn, visibilityAst } from './expr';
import { computeOrderTotals } from './money';
import type {
  BreakdownItem,
  CalculateResult,
  CalculationMessage,
  CalculatorTermDef,
  ComponentResult,
  FabricResult,
  GarmentDefinition,
  PublicGarmentDefinition,
} from './types';

export { EngineError };

/**
 * §5.4: Lowercase only the first character when the second character is also lowercase
 * so acronyms survive ("HPS length" -> "Enter HPS length", "Half chest" -> "Enter half chest").
 */
export function formatEnterLabel(label: string): string {
  if (!label) return label;
  if (label.length >= 2 && /[a-z]/.test(label[1])) {
    return `${label[0].toLowerCase()}${label.slice(1)}`;
  }
  return label;
}

export function expandedTerms(defn: GarmentDefinition): CalculatorTermDef[] {
  const auto: CalculatorTermDef[] = defn.fields
    .filter((f) => typeof f.allowance_cm === 'number')
    .map((f) => ({
      key: `${f.key}_cut`,
      label: `${f.label} (cut size)`,
      unit: f.unit,
      expr: `${f.key} + ${f.allowance_cm}`,
      public: false,
      auto: true,
    }));
  return [...auto, ...defn.terms];
}

function topoSort(graph: Map<string, Set<string>>): string[] {
  const inDegree = new Map<string, number>();
  const dependents = new Map<string, string[]>();

  for (const key of graph.keys()) {
    inDegree.set(key, 0);
    dependents.set(key, []);
  }

  for (const [node, deps] of graph.entries()) {
    let count = 0;
    for (const dep of deps) {
      if (graph.has(dep)) {
        count += 1;
        dependents.get(dep)!.push(node);
      }
    }
    inDegree.set(node, count);
  }

  const queue: string[] = [];
  for (const [node, deg] of inDegree.entries()) {
    if (deg === 0) queue.push(node);
  }

  const ordered: string[] = [];
  while (queue.length > 0) {
    const current = queue.shift()!;
    ordered.push(current);
    for (const next of dependents.get(current) ?? []) {
      const nextDeg = (inDegree.get(next) ?? 0) - 1;
      inDegree.set(next, nextDeg);
      if (nextDeg === 0) queue.push(next);
    }
  }

  if (ordered.length !== graph.size) {
    const cycleNodes = Array.from(graph.keys()).filter((k) => !ordered.includes(k));
    throw new EngineError(`Circular reference: ${cycleNodes.join(', ')}`);
  }

  return ordered;
}

export function validateDefinition(defn: GarmentDefinition): string[] {
  const problems: string[] = [];

  // §5.6: Check schema_version major
  if (
    typeof defn.schema_version !== 'number' ||
    !Number.isFinite(defn.schema_version) ||
    Math.floor(defn.schema_version) !== 1
  ) {
    problems.push(`Unsupported schema_version '${String(defn.schema_version)}'`);
    return problems;
  }

  if (!defn.garment?.slug || !defn.garment?.name) {
    problems.push('Garment metadata must include slug and name');
  }

  const fmap = new Map(defn.fields.map((f) => [f.key, f]));
  const constKeys = new Set(Object.keys(defn.constants ?? {}));
  const terms = expandedTerms(defn);
  const termKeys = new Set(terms.map((t) => t.key));

  // Duplicate key check
  const allKeys = [...defn.fields.map((f) => f.key), ...constKeys, ...terms.map((t) => t.key)];
  const counts = new Map<string, number>();
  for (const k of allKeys) counts.set(k, (counts.get(k) ?? 0) + 1);
  const dupes = Array.from(counts.entries())
    .filter(([, n]) => n > 1)
    .map(([k]) => k)
    .sort();
  if (dupes.length > 0) {
    problems.push(`Duplicate keys: ${dupes.join(', ')}`);
  }

  const known = new Set([...fmap.keys(), ...constKeys, ...termKeys]);
  const graph = new Map<string, Set<string>>();

  for (const t of terms) {
    if (!t.auto && typeof t.public !== 'boolean') {
      problems.push(`Term '${t.key}' must declare boolean 'public' flag`);
    }
    try {
      const deps = namesIn(t.expr);
      const unknown = Array.from(deps)
        .filter((d) => !known.has(d))
        .sort();
      if (unknown.length > 0) {
        problems.push(`Term '${t.key}' uses unknown names ${unknown.join(', ')}`);
      }
      const termDeps = new Set<string>();
      for (const d of deps) {
        if (termKeys.has(d)) termDeps.add(d);
      }
      graph.set(t.key, termDeps);
    } catch (err) {
      problems.push(`Term '${t.key}': ${(err as Error).message}`);
    }
  }

  if (graph.size === termKeys.size) {
    try {
      topoSort(graph);
    } catch (err) {
      problems.push((err as Error).message);
    }
  }

  for (const f of defn.fields) {
    if (f.visible_if) {
      try {
        const deps = namesIn(f.visible_if);
        const bad = Array.from(deps)
          .filter((d) => !fmap.has(d) && !constKeys.has(d))
          .sort();
        if (bad.length > 0) {
          problems.push(`Field '${f.key}' visible_if uses unknown names ${bad.join(', ')}`);
        }
        visibilityAst(f.visible_if);
      } catch (err) {
        problems.push(`Field '${f.key}': ${(err as Error).message}`);
      }
    }
  }

  for (const c of defn.components) {
    if (!termKeys.has(c.area)) {
      problems.push(`Component '${c.key}' area '${c.area}' is not a term`);
    }
    const total = c.pieces.reduce((sum, p) => sum + p.share, 0);
    if (Math.abs(total - 1.0) > 1e-9) {
      problems.push(`Component '${c.key}' piece shares add up to ${total}, must be 1`);
    }
  }

  const fabKeys = defn.fabrics.map((fb) => fb.key);
  if (!fabKeys.includes('main')) {
    problems.push("A fabric group with key 'main' is required");
  }
  for (const fb of defn.fabrics) {
    for (const k of ['width_field', 'print_margin_field', 'embroidery_margin_field'] as const) {
      if (!fmap.has(fb[k])) {
        problems.push(`Fabric '${fb.key}' ${k} '${fb[k]}' is not a field`);
      }
    }
  }

  const pipeScope = new Set<string>([
    ...known,
    'area',
    'width_cm',
    'buffer',
    'extra_length',
    'extra_buffer',
    'print_margin',
    'embroidery_margin',
  ]);
  for (const step of defn.fabric_pipeline) {
    try {
      const bad = Array.from(namesIn(step.expr))
        .filter((d) => !pipeScope.has(d))
        .sort();
      if (bad.length > 0) {
        problems.push(`Pipeline step '${step.key}' uses unknown names ${bad.join(', ')}`);
      }
      pipeScope.add(step.key);
    } catch (err) {
      problems.push(`Pipeline step '${step.key}': ${(err as Error).message}`);
    }
  }

  for (const preset of defn.presets ?? []) {
    if (!preset.key || !preset.label) {
      problems.push('Each preset must have key and label');
    }
    for (const fieldKey of Object.keys(preset.values ?? {})) {
      if (!fmap.has(fieldKey)) {
        problems.push(`Preset '${preset.key}' references unknown field '${fieldKey}'`);
      }
    }
  }

  return problems;
}

function toNumber(v: unknown): number | null {
  if (v === undefined || v === null || v === '') return null;
  if (typeof v === 'boolean') return v ? 1 : 0;
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  if (typeof v === 'string') {
    const normalized = v.trim().replace(',', '.');
    if (!normalized) return null;
    const parsed = Number(normalized);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

export interface CalculateOptions {
  strict?: boolean;
  breakdownMode?: 'areas' | 'full';
  order?: {
    quantity: number;
    rates?: Record<string, number | string>;
  };
}

export function calculate(
  defn: GarmentDefinition,
  inputs: Record<string, unknown>,
  assignments: Record<string, string> = {},
  options: CalculateOptions = {}
): CalculateResult {
  const strict = options.strict ?? true;
  const breakdownMode = options.breakdownMode ?? 'areas';

  const problems = validateDefinition(defn);
  if (problems.length > 0) {
    throw new EngineError(`Definition invalid: ${problems.join('; ')}`);
  }

  const consts: Record<string, number> = {};
  for (const [k, v] of Object.entries(defn.constants ?? {})) {
    consts[k] = v.value;
  }

  const errors: CalculationMessage[] = [];
  const warnings: CalculationMessage[] = [];

  // 1. Determine piece -> fabric assignments & used fabrics
  const fabKeys = new Set(defn.fabrics.map((fb) => fb.key));
  const pieceFabric = new Map<string, string>();
  const usedFabrics = new Set<string>(['main']);

  for (const c of defn.components) {
    for (const p of c.pieces) {
      const pieceKey = `${c.key}.${p.key}`;
      let target = assignments[pieceKey] ?? 'main';
      if (!fabKeys.has(target)) {
        errors.push({ field: pieceKey, message: `Unknown fabric '${target}'` });
        target = 'main';
      }
      if (target !== 'main' && !c.assignable) {
        errors.push({ field: pieceKey, message: `${c.label} must use the main fabric` });
        target = 'main';
      }
      pieceFabric.set(pieceKey, target);
      usedFabrics.add(target);
    }
  }

  // 2. Normalise inputs, visibility, requiredness, soft bounds
  const scope: Record<string, number> = { ...consts };
  const raw: Record<string, number> = {};

  for (const f of defn.fields) {
    const n = toNumber(inputs[f.key]);
    raw[f.key] = n === null ? (f.default ?? 0) : n;
  }

  const visibleScope: Record<string, number> = { ...consts, ...raw };

  for (const f of defn.fields) {
    const key = f.key;
    let visible = true;
    if (f.visible_if) {
      visible = Boolean(evaluateExpr(f.visible_if, visibleScope, `visible_if of ${key}`));
    }
    if (f.visible_when_fabric_used) {
      visible = usedFabrics.has(f.visible_when_fabric_used);
    }

    const provided = toNumber(inputs[key]) !== null;
    if (!visible) {
      scope[key] = 0;
      continue;
    }

    if (f.required && !provided && f.default === undefined) {
      errors.push({ field: key, message: `Enter ${formatEnterLabel(f.label)}` });
    }

    let value = raw[key];
    if (f.type === 'toggle') {
      value = value ? 1 : 0;
    }
    if (f.type === 'integer' && value !== Math.trunc(value)) {
      errors.push({ field: key, message: `${f.label} must be a whole number` });
    }
    if (value < 0) {
      errors.push({ field: key, message: `${f.label} cannot be negative` });
    }
    if (strict && f.required && f.type === 'number' && provided && value === 0 && f.soft_min) {
      errors.push({ field: key, message: `${f.label} must be more than zero` });
    }
    if (
      provided &&
      typeof f.soft_min === 'number' &&
      typeof f.soft_max === 'number' &&
      f.type === 'number' &&
      value !== 0
    ) {
      if (value < f.soft_min || value > f.soft_max) {
        const unitSuffix = f.unit ? ` ${f.unit}` : '';
        warnings.push({
          field: key,
          message: `${f.label} is usually between ${f.soft_min} and ${f.soft_max}${unitSuffix}. Check the unit.`,
        });
      }
    }
    scope[key] = value;
  }

  if (errors.length > 0) {
    return {
      status: 'invalid',
      errors,
      warnings,
      fabrics: {},
      components: [],
      breakdown: [],
      version: defn.garment.version,
      definition: { slug: defn.garment.slug, version: defn.garment.version },
    };
  }

  // 3. Evaluate terms in topological dependency order
  const allTerms = expandedTerms(defn);
  const termMap = new Map(allTerms.map((t) => [t.key, t]));
  const graph = new Map<string, Set<string>>();
  for (const t of allTerms) {
    const deps = new Set<string>();
    for (const dep of namesIn(t.expr)) {
      if (termMap.has(dep)) deps.add(dep);
    }
    graph.set(t.key, deps);
  }

  const order = topoSort(graph);
  const breakdown: BreakdownItem[] = [];

  for (const key of order) {
    const t = termMap.get(key)!;
    const val = evaluateExpr(t.expr, scope, `term '${key}'`);
    scope[key] = val;

    if (breakdownMode === 'full' || t.public) {
      breakdown.push({
        key,
        label: t.label,
        unit: t.unit ?? null,
        value: val,
        auto: Boolean(t.auto),
      });
    }
  }

  // 4. Components -> area by fabric
  const areaByFabric: Record<string, number> = {};
  for (const fb of defn.fabrics) areaByFabric[fb.key] = 0;

  const compOut: ComponentResult[] = [];
  for (const c of defn.components) {
    const total = scope[c.area];
    const pieces = c.pieces.map((p) => {
      const fab = pieceFabric.get(`${c.key}.${p.key}`) ?? 'main';
      const area = total * p.share;
      areaByFabric[fab] += area;
      return {
        key: p.key,
        label: p.label,
        fabric: fab,
        area_cm2: area,
      };
    });
    compOut.push({
      key: c.key,
      label: c.label,
      area_cm2: total,
      pieces,
    });
  }

  // 5. Fabric pipeline
  const fabricsOut: Record<string, FabricResult> = {};
  for (const fb of defn.fabrics) {
    const area = areaByFabric[fb.key] ?? 0;
    if (fb.key !== 'main' && area <= 0) {
      fabricsOut[fb.key] = { used: false, label: fb.label };
      continue;
    }

    const widthIn = scope[fb.width_field];
    if (widthIn <= 0) {
      errors.push({ field: fb.width_field, message: `Enter ${formatEnterLabel(fb.label)} width` });
      continue;
    }

    const fscope: Record<string, number> = {
      ...scope,
      area,
      width_cm: widthIn * consts.cm_per_inch,
      buffer: fb.buffer_pct / 100,
      extra_length: fb.extra_length_cm,
      extra_buffer: fb.extra_buffer_cm,
      print_margin: scope[fb.print_margin_field] ?? 0,
      embroidery_margin: scope[fb.embroidery_margin_field] ?? 0,
    };

    const steps: Record<string, number> = {};
    for (const step of defn.fabric_pipeline) {
      const stepVal = evaluateExpr(step.expr, fscope, `fabric '${fb.key}' step '${step.key}'`);
      fscope[step.key] = stepVal;
      steps[step.key] = stepVal;
    }

    fabricsOut[fb.key] = {
      used: true,
      label: fb.label,
      width_in: widthIn,
      area_cm2: area,
      steps,
      final_cm: steps.final_cm,
      final_m: steps.final_cm / 100,
    };
  }

  if (errors.length > 0) {
    return {
      status: 'invalid',
      errors,
      warnings,
      fabrics: {},
      components: [],
      breakdown: [],
      version: defn.garment.version,
      definition: { slug: defn.garment.slug, version: defn.garment.version },
    };
  }

  const result: CalculateResult = {
    status: 'ok',
    errors: [],
    warnings,
    fabrics: fabricsOut,
    components: compOut,
    breakdown,
    version: defn.garment.version,
    definition: { slug: defn.garment.slug, version: defn.garment.version },
  };

  if (options.order && Number.isFinite(options.order.quantity) && options.order.quantity >= 1) {
    result.order = computeOrderTotals(fabricsOut, options.order.quantity, options.order.rates ?? {});
  }

  return result;
}

/**
 * §7: Strips all proprietary formula text, constants, terms, pipeline expressions,
 * allowances, buffer percentages and workbook cell sources before returning to browsers.
 * Converts `visible_if` strings into JSON AST trees.
 */
export function toPublicDefinition(defn: GarmentDefinition): PublicGarmentDefinition {
  return {
    slug: defn.garment.slug,
    name: defn.garment.name,
    version: defn.garment.version,
    units: defn.units,
    sections: defn.sections,
    fields: defn.fields.map((f) => ({
      key: f.key,
      label: f.label,
      section: f.section,
      type: f.type,
      unit: f.unit ?? null,
      ...(f.default !== undefined ? { default: f.default } : {}),
      ...(f.sample !== undefined ? { sample: f.sample } : {}),
      ...(f.soft_min !== undefined ? { soft_min: f.soft_min } : {}),
      ...(f.soft_max !== undefined ? { soft_max: f.soft_max } : {}),
      required: Boolean(f.required),
      ...(f.help ? { help: f.help } : {}),
      visible_if: f.visible_if ? visibilityAst(f.visible_if) : null,
      visible_when_fabric_used: f.visible_when_fabric_used ?? null,
    })),
    components: defn.components.map((c) => ({
      key: c.key,
      label: c.label,
      assignable: c.assignable,
      pieces: c.pieces.map((p) => ({ key: p.key, label: p.label })),
    })),
    fabrics: defn.fabrics.map((fb) => ({
      key: fb.key,
      label: fb.label,
      width_field: fb.width_field,
      print_margin_field: fb.print_margin_field,
      embroidery_margin_field: fb.embroidery_margin_field,
    })),
    presets: defn.presets ?? [],
  };
}
