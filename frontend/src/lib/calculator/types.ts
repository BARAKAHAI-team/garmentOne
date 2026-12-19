export type FieldType = 'number' | 'integer' | 'toggle' | 'select';

export type VisibilityAstNode =
  | { type: 'num'; value: number }
  | { type: 'var'; name: string }
  | { type: 'neg'; arg: VisibilityAstNode }
  | { type: 'bin'; op: '+' | '-' | '*' | '/' | '%' | '^'; left: VisibilityAstNode; right: VisibilityAstNode }
  | {
      type: 'cmp';
      op: '<' | '<=' | '>' | '>=' | '==' | '!=';
      ops?: Array<{ op: '<' | '<=' | '>' | '>=' | '==' | '!='; right: VisibilityAstNode }>;
      left: VisibilityAstNode;
      right: VisibilityAstNode;
    }
  | { type: 'call'; fn: 'AND' | 'OR' | 'NOT' | 'MIN' | 'MAX' | 'ABS'; args: VisibilityAstNode[] };

export interface CalculatorSectionDef {
  key: string;
  label: string;
}

export interface PublicFieldDef {
  key: string;
  label: string;
  section: string;
  type: FieldType;
  unit: string | null;
  default?: number;
  sample?: number;
  soft_min?: number;
  soft_max?: number;
  required: boolean;
  help?: string;
  visible_if?: VisibilityAstNode | null;
  visible_when_fabric_used?: string | null;
}

export interface PublicComponentDef {
  key: string;
  label: string;
  group?: string | null;
  visible_if?: VisibilityAstNode | null;
  assignable: boolean;
  pieces: Array<{ key: string; label: string }>;
}

export interface PublicFabricDef {
  key: string;
  label: string;
  width_field: string;
  print_margin_field: string;
  embroidery_margin_field: string;
}

export interface CalculatorPresetDef {
  key: string;
  label: string;
  values: Record<string, number>;
}

export interface PublicGarmentDefinition {
  slug: string;
  name: string;
  version: number;
  units: {
    measurements: string;
    fabric_width: string;
    result: string;
  };
  groups: Record<string, string>;
  sections: CalculatorSectionDef[];
  fields: PublicFieldDef[];
  components: PublicComponentDef[];
  fabrics: PublicFabricDef[];
  presets: CalculatorPresetDef[];
}

export interface GarmentSummary {
  slug: string;
  name: string;
  version: number;
}

export interface GarmentsListResponse {
  features: {
    contrast: boolean;
  };
  garments: GarmentSummary[];
}

export interface CalculationMessage {
  field: string;
  message: string;
}

export interface FabricUsedResult {
  used: true;
  label: string;
  name?: string;
  width_in: number;
  area_cm2: number;
  steps: Record<string, number>;
  final_cm: number;
  final_m: number;
}

export interface FabricUnusedResult {
  used: false;
  label: string;
}

export type FabricResult = FabricUsedResult | FabricUnusedResult;

export interface BreakdownItem {
  key: string;
  label: string;
  unit: string | null;
  value: number;
  auto: boolean;
}

export interface ComponentResult {
  key: string;
  label: string;
  visible?: boolean;
  area_cm2: number;
  pieces: Array<{
    key: string;
    label: string;
    fabric: string;
    area_cm2: number;
  }>;
}

export interface OrderFabricLine {
  fabric: string;
  label: string;
  name?: string;
  width_in: number;
  final_cm: number;
  final_m: number;
  total_m: number;
  total_m_str: string;
  rate: number;
  rate_str: string;
  cost: number;
  cost_str: string;
}

export interface OrderTotalsResult {
  quantity: number;
  fabrics: Record<string, OrderFabricLine>;
  lines?: OrderFabricLine[];
  total_m: number;
  total_m_str: string;
  line_total: number;
  line_total_str: string;
}

export interface CalculateResponse {
  status: 'ok' | 'invalid';
  errors: CalculationMessage[];
  warnings: CalculationMessage[];
  fabrics: Record<string, FabricResult>;
  components: ComponentResult[];
  breakdown: BreakdownItem[];
  version?: number;
  definition?: { slug: string; version: number };
  mode?: 'corrected' | 'excel_compat';
  main_saving_cm?: number;
  fabric_names?: Record<string, string>;
  order?: OrderTotalsResult;
}

export interface EstimateMeta {
  merchandiser?: string;
  buyer?: string;
  season?: string;
  style_name?: string;
  washing_type?: string;
  special_treatment?: string;
}

export interface EstimateLineDraft {
  id: string;
  garmentSlug: string;
  garmentName: string;
  version: number;
  label: string;
  /** Raw string inputs kept verbatim per key so comma/partial typing never jumps */
  rawInputs: Record<string, string>;
  assignments: Record<string, string>;
  addedFabrics: string[];
  fabricNames: Record<string, string>;
  contrastEnabled: boolean;
  quantityRaw: string;
  ratesRaw: Record<string, string>;
  touched: Record<string, boolean>;
}

export interface StoredEstimateLine {
  id: string;
  estimate_id: string;
  garment_version_id: string;
  garment_slug?: string;
  garment_name?: string;
  version_no?: number;
  label: string;
  quantity: number;
  inputs: Record<string, unknown>;
  assignments: Record<string, string>;
  fabric_names?: Record<string, string>;
  rates: Record<string, number | string>;
  result: CalculateResponse & { garment_slug?: string; garment_name?: string; version_no?: number };
  position: number;
}

export interface StoredEstimate {
  id: string;
  reference_no: string;
  created_at: string;
  meta: EstimateMeta;
  totals: {
    line_count: number;
    total_quantity: number;
    total_m: number;
    total_m_str: string;
    estimate_total: number;
    estimate_total_str: string;
    by_fabric?: Record<string, { label: string; total_m: number; total_m_str: string; cost: number }>;
  };
  lines: StoredEstimateLine[];
}
