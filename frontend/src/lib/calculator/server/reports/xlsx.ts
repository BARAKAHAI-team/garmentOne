import ExcelJS from 'exceljs';
import { env } from '../config';
import { buildConsumptionMatrixRows, extractShrinkage } from '../../consumptionReport';
import type { StoredEstimate, StoredEstimateLine } from '../store';
import type { CalculateResult, FabricUsedResult, OrderFabricLine } from '../types';

const REPORT_FABRIC_LABELS: Record<string, string> = {
  main: 'Main fabric',
  contrast_1: 'Contrast 1',
  contrast_2: 'Contrast 2',
  bias: 'Bias',
};

function formatReportFabric(
  fKey: string,
  fb: { label: string; name?: string },
  fabricNames?: Record<string, string>
): string {
  const base = REPORT_FABRIC_LABELS[fKey] ?? fb.label;
  const custom = fb.name ?? fabricNames?.[fKey];
  return custom ? `${base} (${custom})` : base;
}

const THIN_BORDER: Partial<ExcelJS.Borders> = {
  top: { style: 'thin', color: { argb: 'FF171717' } },
  left: { style: 'thin', color: { argb: 'FF171717' } },
  bottom: { style: 'thin', color: { argb: 'FF171717' } },
  right: { style: 'thin', color: { argb: 'FF171717' } },
};

function styleBox(row: ExcelJS.Row, fromCol: number, toCol: number) {
  for (let c = fromCol; c <= toCol; c++) {
    row.getCell(c).border = THIN_BORDER;
  }
}

/**
 * Generates a deterministic two-sheet Excel workbook (`REPORT` and `INPUTS`).
 * Sheet 1 mirrors the client's COSTING CONSUMPTION REPORT matrix (Main, Contrast 1, Contrast 2, optional Bias)
 * including +2 / +4 / +8 / +14 cm variants, Shrinkage (Length/Width %), and the Order & Costing summary.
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

  const report = wb.addWorksheet('REPORT');
  report.columns = [
    { width: 24 },
    { width: 16 },
    { width: 22 },
    { width: 24 },
    { width: 24 },
    { width: 20 },
    { width: 18 },
  ];

  // Title banner
  const titleRow = report.addRow(['COSTING CONSUMPTION REPORT', '', '', '', '', '', '']);
  report.mergeCells('A1:G1');
  titleRow.height = 28;
  const titleCell = titleRow.getCell(1);
  titleCell.font = { bold: true, size: 15 };
  titleCell.alignment = { horizontal: 'center', vertical: 'middle' };
  titleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF7F5EF' } };
  styleBox(titleRow, 1, 7);

  // Reference & Merchandiser
  const merchRow = report.addRow([
    'MERCHANDISER',
    String(estimate.meta.merchandiser ?? ''),
    '',
    '',
    'REFERENCE',
    estimate.reference_no,
    createdDate.toISOString().slice(0, 10),
  ]);
  merchRow.getCell(1).font = { bold: true };
  merchRow.getCell(5).font = { bold: true };
  merchRow.getCell(7).alignment = { horizontal: 'center' };
  styleBox(merchRow, 1, 7);

  report.addRow([]);

  const firstLine = estimate.lines[0] as StoredEstimateLine | undefined;
  const primaryShrink = extractShrinkage(firstLine?.inputs);

  // Buyer / Washing type
  const buyerRow = report.addRow([
    'BUYER',
    String(estimate.meta.buyer ?? ''),
    '',
    '',
    'WASHING TYPE',
    String(estimate.meta.washing_type ?? ''),
    '',
  ]);
  buyerRow.getCell(1).font = { bold: true };
  buyerRow.getCell(5).font = { bold: true };
  report.mergeCells(`F${buyerRow.number}:G${buyerRow.number}`);
  styleBox(buyerRow, 1, 7);

  // Season / Special treat
  const seasonRow = report.addRow([
    'SEASON',
    String(estimate.meta.season ?? ''),
    '',
    '',
    'SPECIAL TREAT',
    String(estimate.meta.special_treatment ?? ''),
    '',
  ]);
  seasonRow.getCell(1).font = { bold: true };
  seasonRow.getCell(5).font = { bold: true };
  report.mergeCells(`F${seasonRow.number}:G${seasonRow.number}`);
  styleBox(seasonRow, 1, 7);

  // Style name / Shrinkage %
  const styleRow = report.addRow([
    'STYLE NAME',
    String(estimate.meta.style_name ?? ''),
    '',
    '',
    'SHRINKAGE',
    `${primaryShrink.lengthPct}%`,
    `${primaryShrink.widthPct}%`,
  ]);
  styleRow.getCell(1).font = { bold: true };
  styleRow.getCell(5).font = { bold: true };
  styleRow.getCell(6).alignment = { horizontal: 'center' };
  styleRow.getCell(7).alignment = { horizontal: 'center' };
  styleBox(styleRow, 1, 7);

  const shrinkLblRow = report.addRow(['', '', '', '', '', 'LENGTH', 'WIDTH']);
  shrinkLblRow.getCell(6).alignment = { horizontal: 'center' };
  shrinkLblRow.getCell(7).alignment = { horizontal: 'center' };
  shrinkLblRow.getCell(6).font = { bold: true, size: 9 };
  shrinkLblRow.getCell(7).font = { bold: true, size: 9 };
  shrinkLblRow.getCell(6).border = THIN_BORDER;
  shrinkLblRow.getCell(7).border = THIN_BORDER;

  // Per-line Costing Consumption Report matrix
  for (const line of estimate.lines as StoredEstimateLine[]) {
    const res = line.result as unknown as CalculateResult & {
      garment_name?: string;
      version_no?: number;
    };
    const fabricNames = { ...(res.fabric_names ?? {}), ...(line.fabric_names ?? {}) };
    const lineShrink = extractShrinkage(line.inputs);

    if (estimate.lines.length > 1) {
      const subRow = report.addRow([
        `${line.label} (${line.quantity} pcs) — Shrinkage: L ${lineShrink.lengthPct}% / W ${lineShrink.widthPct}%`,
      ]);
      subRow.font = { bold: true, size: 10 };
    }

    const hdr = report.addRow([
      '',
      'FABRIC WIDTH INCH',
      'STANDARD CONSUMPTION CM',
      'ONE GARMENT ONE WAY CONSUMPTION CM',
      'ALL GARMENT ONE WAY CONSUMPTION CM',
      'CSV CONSUMPTION CM',
      'CHECKS FABRIC',
    ]);
    hdr.height = 40;
    hdr.font = { bold: true, size: 10 };
    hdr.eachCell((cell) => {
      cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF7F5EF' } };
      cell.border = THIN_BORDER;
    });

    const matrix = buildConsumptionMatrixRows(res.fabrics, line.inputs, fabricNames);
    for (const mRow of matrix) {
      const r = report.addRow([
        mRow.label,
        mRow.widthIn,
        mRow.standardCm,
        mRow.oneGarmentOneWayCm ?? '',
        mRow.allGarmentOneWayCm ?? '',
        mRow.csvCm ?? '',
        mRow.checksFabricCm ?? '',
      ]);
      r.height = 20;
      r.getCell(1).font = { bold: true };
      r.getCell(2).numFmt = '0';
      r.getCell(2).alignment = { horizontal: 'center', vertical: 'middle' };
      for (let c = 3; c <= 7; c++) {
        const cell = r.getCell(c);
        cell.alignment = { horizontal: 'center', vertical: 'middle' };
        if (typeof cell.value === 'number') {
          cell.numFmt = '0.00';
        }
      }
      styleBox(r, 1, 7);
    }

    report.addRow([]);
  }

  // Order & Costing Summary table
  const costTitle = report.addRow(['ORDER & COSTING SUMMARY']);
  costTitle.font = { bold: true, size: 11 };

  const costHdr = report.addRow([
    'Garment / Line',
    'Fabric',
    'Consumption (m)',
    'Quantity (pcs)',
    'Total (m)',
    'Rate (INR)',
    'Cost (INR)',
  ]);
  costHdr.font = { bold: true, size: 10 };
  costHdr.eachCell((cell) => {
    cell.alignment = { horizontal: 'center', vertical: 'middle' };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF7F5EF' } };
    cell.border = THIN_BORDER;
  });

  let grandTotal = 0;

  for (const line of estimate.lines as StoredEstimateLine[]) {
    const res = line.result as unknown as CalculateResult & {
      garment_name?: string;
      version_no?: number;
    };
    const versionNo = line.version_no ?? res.version_no ?? res.definition?.version ?? 1;
    const order = res.order;
    const fabricNames = { ...(res.fabric_names ?? {}), ...(line.fabric_names ?? {}) };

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
        formatReportFabric(fKey, fb, fabricNames),
        Number(fb.final_m.toFixed(2)),
        line.quantity,
        totalM,
        rate,
        cost,
      ]);
      r.getCell(3).numFmt = '0.00';
      r.getCell(5).numFmt = '0.00';
      r.getCell(6).numFmt = '0.00';
      r.getCell(7).numFmt = '0.00';
      styleBox(r, 1, 7);
    }
  }

  const totalRow = report.addRow(['', '', '', '', '', 'Grand total (INR)', Number(grandTotal.toFixed(2))]);
  totalRow.font = { bold: true };
  totalRow.getCell(7).numFmt = '0.00';
  styleBox(totalRow, 6, 7);

  report.addRow([]);
  report.addRow([
    'Main Fabric only: One Garment One Way = Std + 2 cm  |  All Garment One Way = Std + 4 cm  |  CSV = Std + 8 cm  |  Checks Fabric = Std + 14 cm',
  ]);
  report.addRow([
    'Estimate based on the values entered. Actual consumption depends on marker efficiency and fabric.',
  ]);

  // Sheet 2: INPUTS (Measurements + Part assignments table)
  const inputsSheet = wb.addWorksheet('INPUTS');
  inputsSheet.columns = [{ width: 24 }, { width: 32 }, { width: 24 }, { width: 16 }];
  const inHdr = inputsSheet.addRow(['Line', 'Measurement / Field', 'Value', 'Unit']);
  inHdr.font = { bold: true };

  for (const line of estimate.lines) {
    const res = line.result as unknown as CalculateResult;
    const fieldMeta = fieldLabelsByVersion.get(line.garment_version_id) ?? [];
    const unusedPrefixes = ['contrast_1', 'contrast_2', 'bias'].filter(
      (fk) => !res.fabrics?.[fk]?.used
    );

    for (const [k, v] of Object.entries(line.inputs)) {
      if (v === null || v === undefined || v === '') continue;
      if (unusedPrefixes.some((pf) => k.startsWith(`${pf}_`))) continue;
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

  inputsSheet.addRow([]);
  const assignTitle = inputsSheet.addRow(['PART ASSIGNMENTS']);
  assignTitle.font = { bold: true };
  const assignHdr = inputsSheet.addRow(['Line', 'Part', 'Fabric', 'Area (cm2)']);
  assignHdr.font = { bold: true };

  for (const line of estimate.lines) {
    const res = line.result as unknown as CalculateResult;
    const fabricNames = { ...(res.fabric_names ?? {}), ...(line.fabric_names ?? {}) };
    for (const comp of res.components ?? []) {
      if (comp.visible === false) continue;
      for (const piece of comp.pieces) {
        const fbRaw = res.fabrics?.[piece.fabric];
        const fabDisplay =
          fbRaw && fbRaw.used
            ? formatReportFabric(piece.fabric, fbRaw, fabricNames)
            : (REPORT_FABRIC_LABELS[piece.fabric] ?? piece.fabric);
        const r = inputsSheet.addRow([
          line.label,
          piece.label,
          fabDisplay,
          Number(piece.area_cm2.toFixed(2)),
        ]);
        r.getCell(4).numFmt = '0.00';
      }
    }
  }

  const arr = await wb.xlsx.writeBuffer();
  return Buffer.from(arr);
}
