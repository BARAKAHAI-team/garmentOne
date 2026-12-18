import ExcelJS from 'exceljs';
import { calculatorEnv as env } from '../config';
import type { StoredEstimate, StoredEstimateLine } from '../store';
import type { CalculateResult, FabricUsedResult, OrderFabricLine } from '../types';

/**
 * Generates a deterministic two-sheet Excel workbook (`REPORT` and `INPUTS`) per §8.
 * Writes static numbers (no formulas) and omits placeholder columns ("one garment one way", etc.).
 */
export async function generateEstimateXlsx(
  estimate: StoredEstimate,
  fieldLabelsByVersion: Map<string, Array<{ key: string; label: string; unit: string | null }>>
): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  const createdDate = new Date(estimate.created_at || '2026-01-01T00:00:00.000Z');
  wb.creator = env.COMPANY_NAME;
  wb.created = createdDate;
  wb.modified = createdDate;

  // Sheet 1: REPORT (matching client PRINT sheet structure without unused columns)
  const report = wb.addWorksheet('REPORT');
  report.columns = [
    { width: 28 },
    { width: 22 },
    { width: 14 },
    { width: 18 },
    { width: 16 },
    { width: 14 },
    { width: 16 },
    { width: 18 },
  ];

  const titleRow = report.addRow(['COSTING CONSUMPTION REPORT', '', '', '', '', '', 'Reference', estimate.reference_no]);
  titleRow.font = { bold: true, size: 13 };
  report.addRow(['Company', env.COMPANY_NAME, '', '', '', '', 'Date', createdDate.toISOString().slice(0, 10)]);
  report.addRow([]);

  const metaFields = [
    ['Merchandiser', estimate.meta.merchandiser],
    ['Buyer', estimate.meta.buyer],
    ['Season', estimate.meta.season],
    ['Style name', estimate.meta.style_name],
    ['Washing type', estimate.meta.washing_type],
    ['Special treatment', estimate.meta.special_treatment],
  ].filter(([, v]) => typeof v === 'string' && v.trim().length > 0) as Array<[string, string]>;

  if (metaFields.length > 0) {
    for (const [k, v] of metaFields) {
      const r = report.addRow([k, v]);
      r.getCell(1).font = { bold: true };
    }
    report.addRow([]);
  }

  const hdr = report.addRow([
    'Garment / Line',
    'Fabric',
    'Width (in)',
    'Consumption (cm)',
    'Consumption (m)',
    'Quantity (pcs)',
    'Total (m)',
    'Rate (INR)',
    'Cost (INR)',
  ]);
  hdr.font = { bold: true };

  let grandTotal = 0;

  for (const line of estimate.lines as StoredEstimateLine[]) {
    const res = line.result as unknown as CalculateResult & {
      garment_name?: string;
      version_no?: number;
    };
    const versionNo = line.version_no ?? res.version_no ?? res.definition?.version ?? 1;
    const order = res.order;

    for (const [fKey, fbRaw] of Object.entries(res.fabrics ?? {})) {
      if (!fbRaw || !fbRaw.used) continue;
      const fb = fbRaw as FabricUsedResult;
      const orderFab: OrderFabricLine | undefined = order?.fabrics[fKey];
      const totalM = orderFab?.total_m ?? Number(((fb.final_cm / 100) * line.quantity).toFixed(2));
      const rate = orderFab?.rate ?? Number(line.rates[fKey] ?? 0);
      const cost = orderFab?.cost ?? 0;
      grandTotal += cost;

      const r = report.addRow([
        `${line.label} (v${versionNo})`,
        fb.label,
        fb.width_in,
        Number(fb.final_cm.toFixed(2)),
        Number(fb.final_m.toFixed(2)),
        line.quantity,
        totalM,
        rate,
        cost,
      ]);
      r.getCell(4).numFmt = '0.00';
      r.getCell(5).numFmt = '0.00';
      r.getCell(7).numFmt = '0.00';
      r.getCell(8).numFmt = '0.00';
      r.getCell(9).numFmt = '0.00';
    }
  }

  report.addRow([]);
  const totalRow = report.addRow(['', '', '', '', '', '', '', 'Grand total (INR)', Number(grandTotal.toFixed(2))]);
  totalRow.font = { bold: true };
  totalRow.getCell(9).numFmt = '0.00';

  report.addRow([]);
  report.addRow(['Estimate based on the values entered. Actual consumption depends on marker efficiency and fabric.']);

  // Sheet 2: INPUTS
  const inputsSheet = wb.addWorksheet('INPUTS');
  inputsSheet.columns = [{ width: 24 }, { width: 30 }, { width: 16 }, { width: 12 }];
  const inHdr = inputsSheet.addRow(['Line', 'Measurement / Field', 'Value', 'Unit']);
  inHdr.font = { bold: true };

  for (const line of estimate.lines) {
    const fieldMeta = fieldLabelsByVersion.get(line.garment_version_id) ?? [];
    for (const [k, v] of Object.entries(line.inputs)) {
      if (v === null || v === undefined || v === '') continue;
      const meta = fieldMeta.find((f) => f.key === k);
      const numVal = typeof v === 'number' ? v : Number(v);
      inputsSheet.addRow([
        line.label,
        meta?.label ?? k,
        Number.isFinite(numVal) ? numVal : String(v),
        meta?.unit ?? '',
      ]);
    }
  }

  const arr = await wb.xlsx.writeBuffer();
  return Buffer.from(arr);
}
