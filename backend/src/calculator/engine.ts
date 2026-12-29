import { EngineError, evaluateExpr, namesIn, visibilityAst } from './expr';
import { computeOrderTotals } from './money';
import { calculateShirtExcelExact } from './shirtExcelEngine';
import type {
  BreakdownItem,
  CalculateResult,
  CalculationMessage,
  CalculatorPipelineStepDef,
  CalculatorTermDef,
  ComponentResult,
  ContrastMode,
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
    if (c.group && defn.groups && !Object.prototype.hasOwnProperty.call(defn.groups, c.group)) {
      problems.push(`Component '${c.key}' references unknown group '${c.group}'`);
    }
    if (c.visible_if) {
      try {
        const deps = namesIn(c.visible_if);
        const bad = Array.from(deps)
          .filter((d) => !fmap.has(d) && !constKeys.has(d))
          .sort();
        if (bad.length > 0) {
          problems.push(`Component '${c.key}' visible_if uses unknown names ${bad.join(', ')}`);
        }
        visibilityAst(c.visible_if);
      } catch (err) {
        problems.push(`Component '${c.key}': ${(err as Error).message}`);
      }
    }
  }

  const fabKeys = defn.fabrics.map((fb) => fb.key);
  if (!fabKeys.includes('main')) {
    problems.push("A fabric group with key 'main' is required");
  }
  const fabKeySet = new Set(fabKeys);
  for (const fb of defn.fabrics) {
    for (const k of ['width_field', 'print_margin_field', 'embroidery_margin_field'] as const) {
      if (!fmap.has(fb[k])) {
        problems.push(`Fabric '${fb.key}' ${k} '${fb[k]}' is not a field`);
      }
    }
  }

  const validatePipeline = (
    steps: CalculatorPipelineStepDef[],
    labelPrefix: string,
    extraVars: string[] = []
  ) => {
    const pipeScope = new Set<string>([
      ...known,
      'area',
      'width_cm',
      'buffer',
      'extra_length',
      'extra_buffer',
      'print_margin',
      'embroidery_margin',
      ...extraVars,
    ]);
    for (const step of steps) {
      try {
        const bad = Array.from(namesIn(step.expr))
          .filter((d) => !pipeScope.has(d))
          .sort();
        if (bad.length > 0) {
          problems.push(`${labelPrefix} '${step.key}' uses unknown names ${bad.join(', ')}`);
        }
        pipeScope.add(step.key);
      } catch (err) {
        problems.push(`${labelPrefix} '${step.key}': ${(err as Error).message}`);
      }
    }
  };

  validatePipeline(defn.fabric_pipeline, 'Pipeline step', ['total_area', 'others_ready_cm']);

  if (defn.pipeline_overrides) {
    for (const [modeKey, byFabric] of Object.entries(defn.pipeline_overrides)) {
      if (!byFabric) continue;
      for (const [fabKey, steps] of Object.entries(byFabric)) {
        if (!fabKeySet.has(fabKey)) {
          problems.push(`Pipeline override '${modeKey}' references unknown fabric '${fabKey}'`);
        }
        if (Array.isArray(steps)) {
          validatePipeline(steps, `Pipeline override '${modeKey}.${fabKey}' step`, [
            'total_area',
            'others_ready_cm',
          ]);
        }
      }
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
  mode?: ContrastMode;
  fabricNames?: Record<string, string>;
  order?: {
    quantity: number;
    rates?: Record<string, number | string>;
  };
  /** Internal flag to prevent recursive main_saving_cm computation */
  _skipSavingRun?: boolean;
}

export function calculate(
  defn: GarmentDefinition,
  inputs: Record<string, unknown>,
  assignments: Record<string, string> = {},
  options: CalculateOptions = {}
): CalculateResult {
  const strict = options.strict ?? true;
  const breakdownMode = options.breakdownMode ?? 'areas';
  const contrastMode: ContrastMode = options.mode ?? 'corrected';
  const fabricNames = options.fabricNames;

  // Exact port of CONSUMPTION_FORMATE-updated_24.12.2026.xlsx for shirt calculations
  if (defn.garment.slug === 'shirt') {
    return calculateShirtExcelExact(defn, inputs, assignments, {
      strict,
      fabricNames,
      order: options.order,
    });
  }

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

  // 1a. Pre-normalise inputs to evaluate component visibility first
  const scope: Record<string, number> = { ...consts };
  const raw: Record<string, number> = {};
  const fabricWidthFieldSet = new Set(defn.fabrics.map((fb) => fb.width_field));

  for (const f of defn.fields) {
    const n = toNumber(inputs[f.key]);
    const hasProp = Object.prototype.hasOwnProperty.call(inputs, f.key);
    if (n === null) {
      // Under strict mode, explicit null on a required field or omitted non-main fabric width counts as missing (0), not prefilled default
      if (strict && f.required && (hasProp || Boolean(f.visible_when_fabric_used))) {
        raw[f.key] = 0;
      } else {
        raw[f.key] = f.default ?? 0;
      }
    } else {
      raw[f.key] = n;
    }
  }

  const visibleScope: Record<string, number> = { ...consts, ...raw };

  // 1b. Component visibility (§3.1) — ignore assignments for invisible components
  const compVisibility = new Map<string, boolean>();
  for (const c of defn.components) {
    const isVis = c.visible_if
      ? Boolean(evaluateExpr(c.visible_if, visibleScope, `visible_if of ${c.key}`))
      : true;
    compVisibility.set(c.key, isVis);
  }

  // 1c. Determine piece -> fabric assignments & used fabrics (ignoring invisible components)
  const fabByKey = new Map(defn.fabrics.map((fb) => [fb.key, fb]));
  const pieceFabric = new Map<string, string>();
  const usedFabrics = new Set<string>(['main']);

  for (const c of defn.components) {
    const isVis = compVisibility.get(c.key) ?? true;
    for (const p of c.pieces) {
      const pieceKey = `${c.key}.${p.key}`;
      if (!isVis) {
        pieceFabric.set(pieceKey, 'main');
        continue;
      }
      let target = assignments[pieceKey] ?? 'main';
      if (!fabByKey.has(target)) {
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

  // Reject any stray unknown piece keys only if they target unknown fabrics/rules? No — unknown extra piece keys in `assignments` don't map to components; validate explicit assignment keys referencing unknown fabrics cleanly:
  for (const [pieceKey, target] of Object.entries(assignments)) {
    if (!fabByKey.has(target) && !errors.some((e) => e.field === pieceKey)) {
      errors.push({ field: pieceKey, message: `Unknown fabric '${target}'` });
    }
  }

  // 2. Field visibility, requiredness, and soft bounds
  const erroredFields = new Set<string>();
  for (const f of defn.fields) {
    const key = f.key;
    let visible = true;
    if (f.visible_if) {
      visible = Boolean(evaluateExpr(f.visible_if, visibleScope, `visible_if of ${key}`));
    }
    if (f.visible_when_fabric_used) {
      visible = usedFabrics.has(f.visible_when_fabric_used);
    }

    const n = toNumber(inputs[key]);
    const hasProp = Object.prototype.hasOwnProperty.call(inputs, key);
    const provided =
      n !== null ||
      (f.default !== undefined && !(strict && f.required && (hasProp || Boolean(f.visible_when_fabric_used))));

    if (!visible) {
      // §4.3: Warn (not error) if user typed a positive width for an unused extra fabric
      if (
        f.visible_when_fabric_used &&
        fabricWidthFieldSet.has(key) &&
        n !== null &&
        n > 0
      ) {
        const fbMeta = fabByKey.get(f.visible_when_fabric_used);
        if (fbMeta) {
          warnings.push({
            field: key,
            message: `${fbMeta.label} has no parts assigned and is not used.`,
          });
        }
      }
      scope[key] = 0;
      continue;
    }

    if (f.required && !provided) {
      errors.push({ field: key, message: `Enter ${formatEnterLabel(f.label)}` });
      erroredFields.add(key);
    }

    let value = raw[key];
    if (f.type === 'toggle') {
      value = value ? 1 : 0;
    }
    if (f.type === 'integer' && value !== Math.trunc(value)) {
      errors.push({ field: key, message: `${f.label} must be a whole number` });
      erroredFields.add(key);
    }
    if (value < 0) {
      errors.push({ field: key, message: `${f.label} cannot be negative` });
      erroredFields.add(key);
    }
    if (strict && f.required && f.type === 'number' && provided && value === 0 && f.soft_min && !erroredFields.has(key)) {
      if (f.visible_when_fabric_used && fabricWidthFieldSet.has(key)) {
        errors.push({ field: key, message: `Enter ${formatEnterLabel(f.label)}` });
      } else {
        errors.push({ field: key, message: `${f.label} must be more than zero` });
      }
      erroredFields.add(key);
    }
    if (
      provided &&
      typeof f.soft_min === 'number' &&
      typeof f.soft_max === 'number' &&
      f.type === 'number' &&
      value > 0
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
      mode: contrastMode,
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

  let totalAllArea = 0;
  const compOut: ComponentResult[] = [];
  for (const c of defn.components) {
    const isVis = compVisibility.get(c.key) ?? true;
    const total = isVis ? scope[c.area] : 0;
    totalAllArea += total;
    const pieces = c.pieces.map((p) => {
      const fab = isVis ? (pieceFabric.get(`${c.key}.${p.key}`) ?? 'main') : 'main';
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
      visible: isVis,
      area_cm2: total,
      pieces,
    });
  }

  // 5. Fabric pipeline — compute non-main fabrics first so `others_ready_cm` is available to main override,
  //    then materialize `fabricsOut` in canonical `defn.fabrics` key order (`main` first).
  const nonMainFabrics = defn.fabrics.filter((fb) => fb.key !== 'main');
  const mainFabricDef = defn.fabrics.find((fb) => fb.key === 'main')!;
  const computedByKey = new Map<string, FabricResult>();
  let othersReadyCm = 0;
  let hasNonMainUsed = false;

  const runFabric = (fb: typeof mainFabricDef) => {
    const area = areaByFabric[fb.key] ?? 0;
    if (fb.key !== 'main' && area <= 0) {
      computedByKey.set(fb.key, { used: false, label: fb.label });
      return;
    }

    const widthIn = scope[fb.width_field];
    if (widthIn <= 0) {
      if (!erroredFields.has(fb.width_field)) {
        errors.push({ field: fb.width_field, message: `Enter ${formatEnterLabel(fb.label)} width` });
        erroredFields.add(fb.width_field);
      }
      return;
    }

    if (fb.key !== 'main') {
      hasNonMainUsed = true;
    }

    const customName = fabricNames?.[fb.key];
    const overrideSteps = defn.pipeline_overrides?.[contrastMode]?.[fb.key];
    const pipeline = overrideSteps ?? defn.fabric_pipeline;

    const fscope: Record<string, number> = {
      ...scope,
      area,
      total_area: totalAllArea,
      others_ready_cm: fb.key === 'main' ? othersReadyCm : 0,
      width_cm: widthIn * consts.cm_per_inch,
      buffer: fb.buffer_pct / 100,
      extra_length: fb.extra_length_cm,
      extra_buffer: fb.extra_buffer_cm,
      print_margin: scope[fb.print_margin_field] ?? 0,
      embroidery_margin: scope[fb.embroidery_margin_field] ?? 0,
    };

    const steps: Record<string, number> = {};
    for (const step of pipeline) {
      const stepVal = evaluateExpr(step.expr, fscope, `fabric '${fb.key}' step '${step.key}'`);
      fscope[step.key] = stepVal;
      steps[step.key] = stepVal;
    }

    if (fb.key !== 'main') {
      othersReadyCm += steps.ready_cm ?? 0;
    }

    computedByKey.set(fb.key, {
      used: true,
      label: fb.label,
      ...(customName ? { name: customName } : {}),
      width_in: widthIn,
      area_cm2: area,
      steps,
      final_cm: steps.final_cm,
      final_m: steps.final_cm / 100,
    });
  };

  for (const fb of nonMainFabrics) {
    runFabric(fb);
  }
  runFabric(mainFabricDef);

  const fabricsOut: Record<string, FabricResult> = {};
  for (const fb of defn.fabrics) {
    const res = computedByKey.get(fb.key);
    if (res) fabricsOut[fb.key] = res;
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
      mode: contrastMode,
    };
  }

  // Compute main_saving_cm in corrected mode when parts moved to contrast/bias
  let mainSavingCm: number | undefined;
  if (contrastMode === 'corrected' && !options._skipSavingRun) {
    if (hasNonMainUsed) {
      const baseline = calculate(defn, inputs, {}, {
        strict,
        breakdownMode,
        mode: 'corrected',
        _skipSavingRun: true,
      });
      if (baseline.status === 'ok' && baseline.fabrics.main?.used && fabricsOut.main?.used) {
        const diff = baseline.fabrics.main.final_cm - fabricsOut.main.final_cm;
        mainSavingCm = diff > 0 ? diff : 0;
      }
    } else {
      mainSavingCm = 0;
    }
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
    mode: contrastMode,
    ...(mainSavingCm !== undefined ? { main_saving_cm: mainSavingCm } : {}),
    ...(fabricNames && Object.keys(fabricNames).length > 0 ? { fabric_names: fabricNames } : {}),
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
    groups: defn.groups ?? {},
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
      group: c.group ?? null,
      visible_if: c.visible_if ? visibilityAst(c.visible_if) : null,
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
