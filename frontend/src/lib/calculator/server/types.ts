export type FieldType = 'number' | 'integer' | 'toggle' | 'select';

export interface CalculatorSectionDef {
  key: string;
  label: string;
}

export interface CalculatorFieldDef {
  key: string;
  label: string;
  section: string;
  type: FieldType;
  unit: string | null;
  required?: boolean;
  default?: number;
  sample?: number;
  allowance_cm?: number;
  soft_min?: number;
  soft_max?: number;
  visible_if?: string;
  visible_when_fabric_used?: string;
  help?: string;
  source?: string;
}

export interface CalculatorConstantDef {
  value: number;
  label: string;
  source?: string;
}

export interface CalculatorTermDef {
  key: string;
  label: string;
  unit?: string | null;
  expr: string;
  public: boolean;
  auto?: boolean;
  source?: string;
}

export interface CalculatorComponentPieceDef {
  key: string;
  label: string;
  share: number;
}

export type ContrastMode = 'corrected' | 'excel_compat';

export interface CalculatorComponentDef {
  key: string;
  label: string;
  area: string;
  group?: string;
  visible_if?: string;
  assignable: boolean;
  pieces: CalculatorComponentPieceDef[];
}

export interface CalculatorFabricDef {
  key: string;
  label: string;
  width_field: string;
  print_margin_field: string;
  embroidery_margin_field: string;
  buffer_pct: number;
  extra_length_cm: number;
  extra_buffer_cm: number;
  source?: string;
}

export interface CalculatorPipelineStepDef {
  key: string;
  label: string;
  expr: string;
  source?: string;
}

export interface CalculatorPresetDef {
  key: string;
  label: string;
  values: Record<string, number>;
}

export interface GarmentDefinition {
  schema_version: number;
  garment: {
    slug: string;
    name: string;
    version: number;
    source_file?: string;
  };
  units: {
    measurements: string;
    fabric_width: string;
    result: string;
  };
  groups?: Record<string, string>;
  sections: CalculatorSectionDef[];
  fields: CalculatorFieldDef[];
  constants?: Record<string, CalculatorConstantDef>;
  terms: CalculatorTermDef[];
  components: CalculatorComponentDef[];
  fabrics: CalculatorFabricDef[];
  fabric_pipeline: CalculatorPipelineStepDef[];
  pipeline_overrides?: Partial<Record<ContrastMode, Record<string, CalculatorPipelineStepDef[]>>>;
  presets?: CalculatorPresetDef[];
}

export type VisibilityAstNode =
  | { type: 'num'; value: number }
  | { type: 'var'; name: string }
  | { type: 'neg'; arg: VisibilityAstNode }
  | { type: 'bin'; op: '+' | '-' | '*' | '/' | '%' | '^'; left: VisibilityAstNode; right: VisibilityAstNode }
  | { type: 'cmp'; op: '<' | '<=' | '>' | '>=' | '==' | '!='; ops?: Array<{ op: '<' | '<=' | '>' | '>=' | '==' | '!='; right: VisibilityAstNode }>; left: VisibilityAstNode; right: VisibilityAstNode }
  | { type: 'call'; fn: 'AND' | 'OR' | 'NOT' | 'MIN' | 'MAX' | 'ABS'; args: VisibilityAstNode[] };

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
  components: Array<{
    key: string;
    label: string;
    group?: string | null;
    visible_if?: VisibilityAstNode | null;
    assignable: boolean;
    pieces: Array<{ key: string; label: string }>;
  }>;
  fabrics: Array<{
    key: string;
    label: string;
    width_field: string;
    print_margin_field: string;
    embroidery_margin_field: string;
  }>;
  presets: CalculatorPresetDef[];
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
  visible: boolean;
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
  lines: OrderFabricLine[];
  total_m: number;
  total_m_str: string;
  line_total: number;
  line_total_str: string;
}

export interface CalculateResult {
  status: 'ok' | 'invalid';
  errors: CalculationMessage[];
  warnings: CalculationMessage[];
  fabrics: Record<string, FabricResult>;
  components: ComponentResult[];
  breakdown: BreakdownItem[];
  version?: number;
  definition?: { slug: string; version: number };
  mode?: ContrastMode;
  main_saving_cm?: number;
  fabric_names?: Record<string, string>;
  order?: OrderTotalsResult;
}

export interface CalculatorTestCaseRecord {
  id: string;
  garment_id: string;
  name: string;
  inputs: Record<string, unknown>;
  assignments: Record<string, string>;
  expected: Record<string, number>;
  tolerance: number;
  source: string;
  strict?: boolean;
}
