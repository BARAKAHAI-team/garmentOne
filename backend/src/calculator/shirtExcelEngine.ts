import { computeOrderTotals } from './money';
import type {
  BreakdownItem,
  CalculateResult,
  CalculationMessage,
  ComponentResult,
  FabricResult,
  GarmentDefinition,
} from './types';

function toNum(v: unknown): number {
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  if (typeof v === 'boolean') return v ? 1 : 0;
  if (typeof v === 'string') {
    const parsed = Number.parseFloat(v.replace(/,/g, '').trim());
    if (Number.isFinite(parsed)) return parsed;
  }
  return 0;
}

function isProvidedNumber(v: unknown): boolean {
  if (v === null || v === undefined) return false;
  if (typeof v === 'number') return Number.isFinite(v);
  if (typeof v === 'string') {
    const trimmed = v.trim();
    if (!trimmed) return false;
    return Number.isFinite(Number(trimmed.replace(/,/g, '')));
  }
  return false;
}

function flagFor(
  assignments: Record<string, string>,
  pieceKey: string,
  targetFabric: 'contrast_1' | 'contrast_2' | 'bias'
): number {
  return assignments[pieceKey] === targetFabric ? 1 : 0;
}

/**
 * Exact port of CONSUMPTION_FORMATE-updated_24.12.2026.xlsx (Excel quirks included):
 * - Main buffer: 2% (0.02)
 * - Always counts pleat, gusset, patch, and neck piping even at 0 (no on/off toggles)
 * - Top and inner back yoke each count at FULL area (1.0), not 0.5
 * - Contrast 1 print margin reads C81 (contrast_2_print_margin), matching Excel
 * - Final consumption subtracts o6, o7, o8 from o5, then routes o8 via bias flags C104:C106
 * - Intermediate values are NOT rounded
 */
export function calculateShirtExcelExact(
  defn: GarmentDefinition,
  inputs: Record<string, unknown>,
  assignments: Record<string, string>,
  options: {
    strict?: boolean;
    fabricNames?: Record<string, string>;
    order?: { quantity: number; rates?: Record<string, number | string> };
  } = {}
): CalculateResult {
  const strict = options.strict ?? true;
  const errors: CalculationMessage[] = [];
  const warnings: CalculationMessage[] = [];

  const requiredSpecs: Array<{ key: string; label: string }> = [
    { key: 'hps_length', label: 'HPS length' },
    { key: 'half_chest', label: 'Half chest' },
    { key: 'sleeve_length', label: 'Sleeve length' },
    { key: 'half_bicep', label: 'Half bicep' },
    { key: 'cuff_height', label: 'Cuff height' },
    { key: 'back_yoke', label: 'Back yoke height' },
    { key: 'collar_length', label: 'Collar length' },
    { key: 'collar_width', label: 'Collar width' },
    { key: 'collar_band_width', label: 'Collar band width' },
    { key: 'front_placket', label: 'Front placket width' },
    { key: 'sleeve_placket_length', label: 'Sleeve placket length' },
    { key: 'sleeve_placket_width', label: 'Sleeve placket width' },
    { key: 'sleeve_inner_placket_width', label: 'Sleeve inner placket width' },
  ];

  const getVal = (key: string, fallback = 0): number =>
    isProvidedNumber(inputs[key]) ? toNum(inputs[key]) : fallback;

  for (const spec of requiredSpecs) {
    const provided = isProvidedNumber(inputs[spec.key]);
    const val = getVal(spec.key, 0);
    if (!provided || (strict && val <= 0)) {
      const lowered =
        spec.label.length >= 2 && /[a-z]/.test(spec.label[1])
          ? `${spec.label[0].toLowerCase()}${spec.label.slice(1)}`
          : spec.label;
      errors.push({ field: spec.key, message: `Enter ${lowered}` });
    }
  }

  const mainWidthIn = getVal('main_width_in', 56);
  const c1WidthIn = getVal('contrast_1_width_in', mainWidthIn || 56);
  const c2WidthIn = getVal('contrast_2_width_in', mainWidthIn || 56);
  const biasWidthIn = getVal('bias_width_in', mainWidthIn || 56);

  if (mainWidthIn <= 0) {
    errors.push({ field: 'main_width_in', message: 'Enter fabric width' });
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
      mode: 'excel_compat',
    };
  }

  // Seam allowances (cm) matching ENTRY row -> allowance
  const cut = {
    hps: getVal('hps_length') + 5,                   // C5 + 5
    halfChest: getVal('half_chest') + 3.5,           // C6 + 3.5
    sleeveLen: getVal('sleeve_length') + 5,          // C7 + 5
    halfBicep: getVal('half_bicep') + 2,             // C8 + 2
    cuffHeight: getVal('cuff_height') + 2,           // C9 + 2
    backYoke: getVal('back_yoke') + 7,               // C10 + 7
    pocketLen: getVal('pocket_length') + 8,          // C11 + 8
    pocketWid: getVal('pocket_width') + 2.5,         // C12 + 2.5
    flapHeight: getVal('flap_height') + 2,           // C13 + 2
    collarLen: getVal('collar_length') + 2.5,        // C14 + 2.5
    collarWid: getVal('collar_width') + 2.5,         // C15 + 2.5
    bandWid: getVal('collar_band_width') + 2.5,      // C16 + 2.5
    frontPlacket: getVal('front_placket') + 4,       // C17 + 4
    slvPlacketLen: getVal('sleeve_placket_length') + 3,      // C18 + 3
    slvPlacketWid: getVal('sleeve_placket_width') + 12,      // C19 + 12
    slvInnerPlacketWid: getVal('sleeve_inner_placket_width') + 3, // C20 + 3
    pleatDepth: getVal('pleat_depth') + 10,          // C21 + 10
    gussetLen: getVal('gusset_length') + 5,          // C22 + 5
    gussetWid: getVal('gusset_width') + 4,           // C23 + 4
    patchHeight: getVal('pocket_patch_height') + 3,  // C24 + 3
    neckPiping: getVal('neck_piping') + 3.5,         // C25 + 3.5
  };

  const pocketQty = getVal('pocket_qty', 0); // D11
  const flapQty = getVal('flap_qty', 0);     // D13

  // Exact area calculations (no intermediate rounding)
  const area = {
    body: cut.hps * cut.halfChest * 2,
    sleeve: (cut.sleeveLen - getVal('cuff_height')) * (cut.halfBicep * 2) * 2,
    cuff: cut.cuffHeight * 25 * 4,
    yoke: (cut.halfChest - 4) * cut.backYoke,
    pocket: cut.pocketLen * cut.pocketWid * pocketQty,
    flap: (cut.pocketWid + 0.5) * cut.flapHeight * 2 * flapQty,
    collar: cut.collarLen * cut.collarWid * 2,
    band: (cut.collarLen + 5) * cut.bandWid * 2,
    placket: (cut.hps - 7) * cut.frontPlacket * 2,
    slv: cut.slvPlacketLen * cut.slvPlacketWid * 2,
    slv_inner: cut.slvInnerPlacketWid * cut.slvPlacketLen * 2,
    pleat: cut.pleatDepth * 15,                        // always counted
    gusset: cut.gussetLen * cut.gussetWid * 2,         // always counted
    patch: cut.patchHeight * cut.pocketWid * 2,        // always counted
    piping: cut.neckPiping * (cut.collarLen + 10),     // always counted
  };

  const totalArea = Object.values(area).reduce((sum, x) => sum + x, 0);

  // Assignment rows in order: (pieceKey, areaKey, share)
  // NOTE: both top & inner yoke count FULL area (share = 1) matching Excel!
  const assignableSpecs: Array<{
    pieceKey: string;
    label: string;
    areaKey: keyof typeof area;
    share: number;
  }> = [
    { pieceKey: 'collar.top', label: 'Top collar', areaKey: 'collar', share: 0.5 },
    { pieceKey: 'collar.inner', label: 'Inner collar', areaKey: 'collar', share: 0.5 },
    { pieceKey: 'collar_band.top', label: 'Top band', areaKey: 'band', share: 0.5 },
    { pieceKey: 'collar_band.inner', label: 'Inner band', areaKey: 'band', share: 0.5 },
    { pieceKey: 'cuff.top', label: 'Top cuff', areaKey: 'cuff', share: 0.5 },
    { pieceKey: 'cuff.inner', label: 'Inner cuff', areaKey: 'cuff', share: 0.5 },
    { pieceKey: 'front_placket.top', label: 'Top placket', areaKey: 'placket', share: 0.5 },
    { pieceKey: 'front_placket.inner', label: 'Inner placket', areaKey: 'placket', share: 0.5 },
    { pieceKey: 'sleeve_placket.top', label: 'Sleeve top placket', areaKey: 'slv', share: 0.5 },
    { pieceKey: 'sleeve_placket.inner', label: 'Sleeve under placket', areaKey: 'slv', share: 0.5 },
    { pieceKey: 'pocket.whole', label: 'Pocket', areaKey: 'pocket', share: 1 },
    { pieceKey: 'pocket_flap.whole', label: 'Pocket flap', areaKey: 'flap', share: 1 },
    { pieceKey: 'pocket_patch.whole', label: 'Pocket patch', areaKey: 'patch', share: 1 },
    { pieceKey: 'side_gusset.whole', label: 'Side gusset', areaKey: 'gusset', share: 1 },
    { pieceKey: 'back_yoke.top', label: 'Top back yoke', areaKey: 'yoke', share: 1 },
    { pieceKey: 'back_yoke.inner', label: 'Inner back yoke', areaKey: 'yoke', share: 1 },
    { pieceKey: 'neck_piping.whole', label: 'Neck piping', areaKey: 'piping', share: 1 },
  ];

  const readyFor = (target: 'contrast_1' | 'contrast_2' | 'bias', widthIn: number): number => {
    const a = assignableSpecs.reduce(
      (sum, spec) => sum + area[spec.areaKey] * spec.share * flagFor(assignments, spec.pieceKey, target),
      0
    );
    return widthIn > 0 ? a / (widthIn * 2.54) : 0;
  };

  const total = totalArea / (mainWidthIn * 2.54);
  const r1 = readyFor('contrast_1', c1WidthIn);
  const r2 = readyFor('contrast_2', c2WidthIn);
  const rb = readyFor('bias', biasWidthIn);

  const shrinkLenPct = getVal('shrink_len', 5);
  const shrinkWidPct = getVal('shrink_wid', 5);
  const k = 1 + (shrinkLenPct + shrinkWidPct) / 100;

  const mainPrint = getVal('main_print_margin', 0);         // C32
  const mainEmb = getVal('main_embroidery_margin', 0);      // C33
  const c1Emb = getVal('contrast_1_embroidery_margin', 0);  // C58
  const c2Print = getVal('contrast_2_print_margin', 0);     // C81 (also read by Contrast 1 as in Excel!)
  const c2Emb = getVal('contrast_2_embroidery_margin', 0);  // C82
  const biasPrint = getVal('bias_print_margin', 0);         // C108
  const biasEmb = getVal('bias_embroidery_margin', 0);      // C109

  const biasToMain = getVal('bias_to_main', 0) ? 1 : 0; // C104
  const biasToC1 = getVal('bias_to_c1', 0) ? 1 : 0;     // C105
  const biasToC2 = getVal('bias_to_c2', 0) ? 1 : 0;     // C106

  const o5 = ((total - r1 - r2 - rb) * 0.02 + total) * k + mainEmb + mainPrint;
  const o6 = r1 * 1.2 * k + c1Emb + c2Print; // Uses C81 (contrast_2_print_margin), not C57 (as in Excel)
  const o7 = r2 * 1.2 * k + c2Emb + c2Print;
  const o8 = rb * 1.2 * k + biasEmb + biasPrint;

  const mainFinal = o5 - o8 - o6 - o7 + o8 * biasToMain;
  const c1Final = o6 + o8 * biasToC1;
  const c2Final = o7 + o8 * biasToC2;

  const areaFor = (target: 'contrast_1' | 'contrast_2' | 'bias') =>
    assignableSpecs.reduce(
      (sum, spec) => sum + area[spec.areaKey] * spec.share * flagFor(assignments, spec.pieceKey, target),
      0
    );

  const c1Area = areaFor('contrast_1');
  const c2Area = areaFor('contrast_2');

  const fabricsOut: Record<string, FabricResult> = {
    main: {
      used: true,
      label: 'Main fabric',
      ...(options.fabricNames?.main ? { name: options.fabricNames.main } : {}),
      width_in: mainWidthIn,
      area_cm2: totalArea,
      steps: {
        ready_cm: total,
        buffered_cm: (total - r1 - r2 - rb) * 0.02 + total,
        shrunk_cm: ((total - r1 - r2 - rb) * 0.02 + total) * k,
        final_cm: mainFinal,
        raw_o5_cm: o5,
        bias_internal_cm: o8,
        one_way_cm: mainFinal + 2,
        all_one_way_cm: mainFinal + 4,
        csv_cm: mainFinal + 8,
        checks_cm: mainFinal + 14,
      },
      final_cm: mainFinal,
      final_m: mainFinal / 100,
    },
    contrast_1:
      c1Final > 0 || r1 > 0
        ? {
            used: true,
            label: 'Contrast fabric 1',
            ...(options.fabricNames?.contrast_1 ? { name: options.fabricNames.contrast_1 } : {}),
            width_in: c1WidthIn,
            area_cm2: c1Area,
            steps: {
              ready_cm: r1,
              buffered_cm: r1 * 1.2,
              shrunk_cm: r1 * 1.2 * k,
              final_cm: c1Final,
            },
            final_cm: c1Final,
            final_m: c1Final / 100,
          }
        : { used: false, label: 'Contrast fabric 1' },
    contrast_2:
      c2Final > 0 || r2 > 0
        ? {
            used: true,
            label: 'Contrast fabric 2',
            ...(options.fabricNames?.contrast_2 ? { name: options.fabricNames.contrast_2 } : {}),
            width_in: c2WidthIn,
            area_cm2: c2Area,
            steps: {
              ready_cm: r2,
              buffered_cm: r2 * 1.2,
              shrunk_cm: r2 * 1.2 * k,
              final_cm: c2Final,
            },
            final_cm: c2Final,
            final_m: c2Final / 100,
          }
        : { used: false, label: 'Contrast fabric 2' },
    bias: { used: false, label: 'Bias trim' },
  };

  const components: ComponentResult[] = [
    {
      key: 'body',
      label: 'Body',
      visible: true,
      area_cm2: area.body,
      pieces: [{ key: 'whole', label: 'Body', fabric: 'main', area_cm2: area.body }],
    },
    {
      key: 'sleeves',
      label: 'Sleeves',
      visible: true,
      area_cm2: area.sleeve,
      pieces: [{ key: 'whole', label: 'Sleeves', fabric: 'main', area_cm2: area.sleeve }],
    },
    {
      key: 'collar',
      label: 'Collar',
      visible: true,
      area_cm2: area.collar,
      pieces: [
        { key: 'top', label: 'Top collar', fabric: assignments['collar.top'] ?? 'main', area_cm2: area.collar * 0.5 },
        { key: 'inner', label: 'Inner collar', fabric: assignments['collar.inner'] ?? 'main', area_cm2: area.collar * 0.5 },
      ],
    },
    {
      key: 'collar_band',
      label: 'Collar band',
      visible: true,
      area_cm2: area.band,
      pieces: [
        { key: 'top', label: 'Top band', fabric: assignments['collar_band.top'] ?? 'main', area_cm2: area.band * 0.5 },
        { key: 'inner', label: 'Inner band', fabric: assignments['collar_band.inner'] ?? 'main', area_cm2: area.band * 0.5 },
      ],
    },
    {
      key: 'cuff',
      label: 'Cuffs',
      visible: true,
      area_cm2: area.cuff,
      pieces: [
        { key: 'top', label: 'Top cuff', fabric: assignments['cuff.top'] ?? 'main', area_cm2: area.cuff * 0.5 },
        { key: 'inner', label: 'Inner cuff', fabric: assignments['cuff.inner'] ?? 'main', area_cm2: area.cuff * 0.5 },
      ],
    },
    {
      key: 'front_placket',
      label: 'Front placket',
      visible: true,
      area_cm2: area.placket,
      pieces: [
        { key: 'top', label: 'Top placket', fabric: assignments['front_placket.top'] ?? 'main', area_cm2: area.placket * 0.5 },
        { key: 'inner', label: 'Inner placket', fabric: assignments['front_placket.inner'] ?? 'main', area_cm2: area.placket * 0.5 },
      ],
    },
    {
      key: 'sleeve_placket',
      label: 'Sleeve placket',
      visible: true,
      area_cm2: area.slv,
      pieces: [
        { key: 'top', label: 'Sleeve top placket', fabric: assignments['sleeve_placket.top'] ?? 'main', area_cm2: area.slv * 0.5 },
        { key: 'inner', label: 'Sleeve under placket', fabric: assignments['sleeve_placket.inner'] ?? 'main', area_cm2: area.slv * 0.5 },
      ],
    },
    {
      key: 'sleeve_inner_placket',
      label: 'Sleeve inner placket',
      visible: true,
      area_cm2: area.slv_inner,
      pieces: [{ key: 'whole', label: 'Sleeve inner placket', fabric: 'main', area_cm2: area.slv_inner }],
    },
    {
      key: 'pocket',
      label: 'Pocket',
      visible: true,
      area_cm2: area.pocket,
      pieces: [{ key: 'whole', label: 'Pocket', fabric: assignments['pocket.whole'] ?? 'main', area_cm2: area.pocket }],
    },
    {
      key: 'pocket_flap',
      label: 'Pocket flap',
      visible: true,
      area_cm2: area.flap,
      pieces: [{ key: 'whole', label: 'Pocket flap', fabric: assignments['pocket_flap.whole'] ?? 'main', area_cm2: area.flap }],
    },
    {
      key: 'pocket_patch',
      label: 'Pocket patch',
      visible: true,
      area_cm2: area.patch,
      pieces: [{ key: 'whole', label: 'Pocket patch', fabric: assignments['pocket_patch.whole'] ?? 'main', area_cm2: area.patch }],
    },
    {
      key: 'side_gusset',
      label: 'Side gusset',
      visible: true,
      area_cm2: area.gusset,
      pieces: [{ key: 'whole', label: 'Side gusset', fabric: assignments['side_gusset.whole'] ?? 'main', area_cm2: area.gusset }],
    },
    {
      key: 'back_yoke',
      label: 'Back yoke',
      visible: true,
      area_cm2: area.yoke,
      pieces: [
        { key: 'top', label: 'Top back yoke', fabric: assignments['back_yoke.top'] ?? 'main', area_cm2: area.yoke },
        { key: 'inner', label: 'Inner back yoke', fabric: assignments['back_yoke.inner'] ?? 'main', area_cm2: area.yoke },
      ],
    },
    {
      key: 'neck_piping',
      label: 'Neck piping',
      visible: true,
      area_cm2: area.piping,
      pieces: [{ key: 'whole', label: 'Neck piping', fabric: assignments['neck_piping.whole'] ?? 'main', area_cm2: area.piping }],
    },
    {
      key: 'pleat',
      label: 'Back pleat',
      visible: true,
      area_cm2: area.pleat,
      pieces: [{ key: 'whole', label: 'Back pleat', fabric: 'main', area_cm2: area.pleat }],
    },
  ];

  const breakdown: BreakdownItem[] = [
    { key: 'body_area', label: 'Body, front and back', unit: 'cm²', value: area.body, auto: false },
    { key: 'sleeve_area', label: 'Sleeves', unit: 'cm²', value: area.sleeve, auto: false },
    { key: 'cuff_area', label: 'Cuffs', unit: 'cm²', value: area.cuff, auto: false },
    { key: 'yoke_area', label: 'Back yoke', unit: 'cm²', value: area.yoke, auto: false },
    { key: 'pocket_area', label: 'Pockets', unit: 'cm²', value: area.pocket, auto: false },
    { key: 'flap_area', label: 'Pocket flaps', unit: 'cm²', value: area.flap, auto: false },
    { key: 'collar_area', label: 'Collar', unit: 'cm²', value: area.collar, auto: false },
    { key: 'band_area', label: 'Collar band', unit: 'cm²', value: area.band, auto: false },
    { key: 'front_placket_area', label: 'Front placket', unit: 'cm²', value: area.placket, auto: false },
    { key: 'sleeve_placket_area', label: 'Sleeve plackets', unit: 'cm²', value: area.slv, auto: false },
    { key: 'sleeve_inner_placket_area', label: 'Sleeve inner plackets', unit: 'cm²', value: area.slv_inner, auto: false },
    { key: 'pleat_area', label: 'Back pleat', unit: 'cm²', value: area.pleat, auto: false },
    { key: 'gusset_area', label: 'Side gussets', unit: 'cm²', value: area.gusset, auto: false },
    { key: 'pocket_patch_area', label: 'Pocket patches', unit: 'cm²', value: area.patch, auto: false },
    { key: 'neck_piping_area', label: 'Neck piping', unit: 'cm²', value: area.piping, auto: false },
  ];

  const orderResult = options.order
    ? computeOrderTotals(fabricsOut, options.order.quantity, options.order.rates)
    : undefined;

  return {
    status: 'ok',
    errors: [],
    warnings,
    fabrics: fabricsOut,
    components,
    breakdown,
    version: defn.garment.version,
    definition: { slug: defn.garment.slug, version: defn.garment.version },
    mode: 'excel_compat',
    ...(options.fabricNames && Object.keys(options.fabricNames).length > 0
      ? { fabric_names: options.fabricNames }
      : {}),
    ...(orderResult ? { order: orderResult } : {}),
  };
}
