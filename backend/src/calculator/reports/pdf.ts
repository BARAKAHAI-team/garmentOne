import { env } from '../../config/env';
import { buildConsumptionMatrixRows, extractShrinkage } from '../consumptionReport';
import type { StoredEstimate, StoredEstimateLine } from '../store';
import type { CalculateResult, FabricUsedResult, OrderFabricLine } from '../types';

function formatInr(amount: number): string {
  return `INR ${new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount)}`;
}

function formatNum(value: number, decimals = 2): string {
  return new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
}

function formatFabricName(
  fKey: string,
  fb: { label: string; name?: string },
  fabricNames?: Record<string, string>
): string {
  const custom = fb.name ?? fabricNames?.[fKey];
  return custom ? `${fb.label} (${custom})` : fb.label;
}

function getLineResult(line: StoredEstimateLine): {
  fabrics: Record<string, FabricUsedResult>;
  components: NonNullable<CalculateResult['components']>;
  breakdown: Array<{ label: string; unit: string | null; value: number }>;
  fabricNames: Record<string, string>;
  order?: {
    quantity: number;
    fabrics: Record<string, OrderFabricLine>;
    total_m: number;
    line_total: number;
  };
  garmentName: string;
  versionNo: number;
} {
  const res = line.result as unknown as CalculateResult & {
    garment_name?: string;
    version_no?: number;
  };
  const usedFabrics: Record<string, FabricUsedResult> = {};
  for (const [k, fb] of Object.entries(res.fabrics ?? {})) {
    if (fb && fb.used) usedFabrics[k] = fb;
  }
  return {
    fabrics: usedFabrics,
    components: res.components ?? [],
    breakdown: (res.breakdown ?? []).map((b) => ({
      label: b.label,
      unit: b.unit ?? null,
      value: b.value,
    })),
    fabricNames: { ...(res.fabric_names ?? {}), ...(line.fabric_names ?? {}) },
    order: res.order,
    garmentName: line.garment_name ?? res.garment_name ?? 'Garment',
    versionNo: line.version_no ?? res.version_no ?? res.definition?.version ?? 1,
  };
}

/**
 * Generates a deterministic costing consumption report PDF (§8) directly from the stored estimate snapshot.
 */
export async function generateEstimatePdf(
  estimate: StoredEstimate,
  fieldLabelsByVersion: Map<string, Array<{ key: string; label: string; unit: string | null }>>
): Promise<Buffer> {
  const { default: PDFDocument } = await import('pdfkit');
  return new Promise((resolve, reject) => {
    const createdDate = new Date(estimate.created_at || '2026-01-01T00:00:00.000Z');
    const doc = new PDFDocument({
      margin: 42,
      size: 'A4',
      bufferPages: true,
      info: {
        Title: `Costing consumption report - ${estimate.reference_no}`,
        Author: env.COMPANY_NAME,
        Subject: 'Fabric consumption costing report',
        CreationDate: createdDate,
        ModDate: createdDate,
      },
    });

    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const ink = '#171717';
    const muted = '#5f5a4e';
    const lineColor = '#e8e2d0';
    const goldDeep = '#7a5a00';
    const pageW = doc.page.width - 84;

    const drawHeader = (subtitle: string) => {
      doc.fillColor(ink).font('Helvetica-Bold').fontSize(18).text('Costing consumption report', 42, 42);
      doc.fillColor(goldDeep).font('Helvetica-Bold').fontSize(10).text(estimate.reference_no, 42, 46, {
        width: pageW,
        align: 'right',
      });
      doc
        .fillColor(muted)
        .font('Helvetica')
        .fontSize(9)
        .text(
          `${createdDate.toISOString().slice(0, 10)}  |  ${subtitle}`,
          42,
          64
        );
      doc.moveTo(42, 80).lineTo(42 + pageW, 80).strokeColor(lineColor).lineWidth(1).stroke();
      doc.y = 92;
    };

    const firstShrink = extractShrinkage(estimate.lines[0]?.inputs);
    const metaEntries = [
      ['Merchandiser', estimate.meta.merchandiser],
      ['Buyer', estimate.meta.buyer],
      ['Season', estimate.meta.season],
      ['Style name', estimate.meta.style_name],
      ['Washing type', estimate.meta.washing_type],
      ['Special treatment', estimate.meta.special_treatment],
      ['Shrinkage (L / W)', `${firstShrink.lengthPct}% / ${firstShrink.widthPct}%`],
    ].filter(([, v]) => typeof v === 'string' && v.trim().length > 0) as Array<[string, string]>;

    // Render each garment line cleanly (one section/page per line)
    estimate.lines.forEach((line, idx) => {
      if (idx > 0) doc.addPage();
      const parsed = getLineResult(line);
      drawHeader(`${parsed.garmentName} (formula v${parsed.versionNo})`);

      if (idx === 0 && metaEntries.length > 0) {
        doc.fillColor(ink).font('Helvetica-Bold').fontSize(10).text('Report details');
        doc.moveDown(0.3);
        const startY = doc.y;
        metaEntries.forEach(([label, val], mIdx) => {
          const col = mIdx % 2;
          const row = Math.floor(mIdx / 2);
          const x = 42 + col * (pageW / 2);
          const y = startY + row * 18;
          doc.fillColor(muted).font('Helvetica').fontSize(9).text(`${label}:`, x, y);
          doc.fillColor(ink).font('Helvetica-Bold').fontSize(9).text(val, x + 95, y, { width: 155 });
        });
        doc.y = startY + Math.ceil(metaEntries.length / 2) * 18 + 8;
        doc.moveTo(42, doc.y).lineTo(42 + pageW, doc.y).strokeColor(lineColor).stroke();
        doc.moveDown(0.8);
      }

      doc
        .fillColor(ink)
        .font('Helvetica-Bold')
        .fontSize(13)
        .text(`${line.label} — ${formatNum(line.quantity, 0)} pcs`, 42);
      doc.moveDown(0.4);

      // Costing Consumption Report matrix (Main, Contrast 1, Contrast 2, optional Bias)
      const rawLineResult = line.result as unknown as CalculateResult;
      const matrixRows = buildConsumptionMatrixRows(
        rawLineResult.fabrics,
        line.inputs,
        parsed.fabricNames
      );
      if (matrixRows.length > 0) {
        const mTableY = doc.y;
        const mHeaderH = 26;
        doc.rect(42, mTableY, pageW, mHeaderH).fillAndStroke('#f7f5ef', lineColor);
        const mColX = [48, 168, 222, 286, 360, 434, 494];
        const mColW = [118, 52, 62, 72, 72, 58, 58];
        const mHeaders = [
          'FABRIC',
          'WIDTH (IN)',
          'STANDARD\n(CM)',
          '1G ONE WAY\n(CM)',
          'ALL ONE WAY\n(CM)',
          'CSV\n(CM)',
          'CHECKS\nFABRIC',
        ];
        doc.fillColor(ink).font('Helvetica-Bold').fontSize(6.8);
        mHeaders.forEach((h, i) => {
          doc.text(h, mColX[i], mTableY + 4, {
            width: mColW[i],
            align: i === 0 ? 'left' : 'center',
          });
        });

        let mY = mTableY + mHeaderH;
        matrixRows.forEach((mr, rIdx) => {
          if (rIdx % 2 === 1) {
            doc.rect(42, mY, pageW, 18).fill('#fbfaf6');
          }
          doc.rect(42, mY, pageW, 18).strokeColor(lineColor).lineWidth(0.5).stroke();
          doc.fillColor(ink).font('Helvetica-Bold').fontSize(7.6).text(mr.label, mColX[0], mY + 5, {
            width: mColW[0],
          });
          doc.font('Helvetica').text(String(mr.widthIn), mColX[1], mY + 5, {
            width: mColW[1],
            align: 'center',
          });
          doc.font('Helvetica-Bold').text(mr.standardCm.toFixed(2), mColX[2], mY + 5, {
            width: mColW[2],
            align: 'center',
          });
          doc.font('Helvetica').text(
            mr.oneGarmentOneWayCm !== null ? mr.oneGarmentOneWayCm.toFixed(2) : '',
            mColX[3],
            mY + 5,
            { width: mColW[3], align: 'center' }
          );
          doc.text(
            mr.allGarmentOneWayCm !== null ? mr.allGarmentOneWayCm.toFixed(2) : '',
            mColX[4],
            mY + 5,
            { width: mColW[4], align: 'center' }
          );
          doc.text(mr.csvCm !== null ? mr.csvCm.toFixed(2) : '', mColX[5], mY + 5, {
            width: mColW[5],
            align: 'center',
          });
          doc.text(
            mr.checksFabricCm !== null ? mr.checksFabricCm.toFixed(2) : '',
            mColX[6],
            mY + 5,
            { width: mColW[6], align: 'center' }
          );
          mY += 18;
        });
        doc.y = mY + 10;
      }

      // Used fabrics table
      const colX = [42, 165, 225, 315, 395, 465];
      const headers = ['Fabric', 'Width', 'Per piece', 'Total (m)', 'Rate', 'Cost'];
      const tableY = doc.y;
      doc.fillColor(muted).font('Helvetica-Bold').fontSize(8.5);
      headers.forEach((h, i) => {
        doc.text(h, colX[i], tableY, { width: i === 0 ? 120 : 80 });
      });
      doc.moveTo(42, tableY + 13).lineTo(42 + pageW, tableY + 13).strokeColor(ink).lineWidth(0.75).stroke();

      let rowY = tableY + 19;
      for (const [fKey, fb] of Object.entries(parsed.fabrics)) {
        const orderFab = parsed.order?.fabrics[fKey];
        const totalM = orderFab?.total_m ?? (fb.final_cm / 100) * line.quantity;
        const rate = orderFab?.rate ?? Number(line.rates[fKey] ?? 0);
        const cost = orderFab?.cost ?? 0;

        doc.fillColor(ink).font('Helvetica').fontSize(9);
        doc.text(formatFabricName(fKey, fb, parsed.fabricNames), colX[0], rowY, { width: 120 });
        doc.text(`${formatNum(fb.width_in, 0)} in`, colX[1], rowY);
        doc.text(`${formatNum(fb.final_m)} m (${formatNum(fb.final_cm)} cm)`, colX[2], rowY, { width: 88 });
        doc.text(`${formatNum(totalM)} m`, colX[3], rowY);
        doc.text(formatInr(rate), colX[4], rowY);
        doc.font('Helvetica-Bold').text(formatInr(cost), colX[5], rowY, { width: 90 });

        rowY += 18;
        doc.moveTo(42, rowY - 4).lineTo(42 + pageW, rowY - 4).strokeColor(lineColor).lineWidth(0.5).stroke();
      }

      doc.y = rowY + 4;
      const lineTotal = parsed.order?.line_total ?? 0;
      doc
        .fillColor(ink)
        .font('Helvetica-Bold')
        .fontSize(10)
        .text(`Line total: ${formatInr(lineTotal)}`, 42, doc.y, { width: pageW, align: 'right' });

      // Pipeline steps table per used fabric
      doc.moveDown(0.8);
      if (doc.y > doc.page.height - 150) doc.addPage();
      doc.fillColor(ink).font('Helvetica-Bold').fontSize(10).text('Pipeline breakdown (cm per garment)', 42);
      doc.moveDown(0.3);
      for (const [fKey, fb] of Object.entries(parsed.fabrics)) {
        if (doc.y > doc.page.height - 105) doc.addPage();
        const s = fb.steps;
        doc
          .fillColor(ink)
          .font('Helvetica-Bold')
          .fontSize(9)
          .text(formatFabricName(fKey, fb, parsed.fabricNames), 42);
        const stepRows: Array<[string, number]> = [
          ['Ready consumption', s.ready_cm ?? 0],
          ['With allowance buffer', s.buffered_cm ?? 0],
          ['With shrinkage', s.shrunk_cm ?? 0],
          ['Final consumption', fb.final_cm],
        ];
        let sy = doc.y + 2;
        for (const [label, val] of stepRows) {
          doc.fillColor(muted).font('Helvetica').fontSize(8.5).text(label, 52, sy, { width: 220 });
          doc
            .fillColor(ink)
            .font(label === 'Final consumption' ? 'Helvetica-Bold' : 'Helvetica')
            .fontSize(8.5)
            .text(`${formatNum(val)} cm`, 290, sy, { width: 110, align: 'right' });
          sy += 13;
        }
        doc.y = sy + 4;
      }

      // Appendix: Part assignment table (part, fabric, area)
      doc.moveDown(0.4);
      if (doc.y > doc.page.height - 130) doc.addPage();
      doc.fillColor(ink).font('Helvetica-Bold').fontSize(10).text('Appendix: Part assignments and areas', 42);
      doc.moveDown(0.3);

      const pieceRows: Array<{ label: string; fabric: string; area: number }> = [];
      for (const comp of parsed.components) {
        if (comp.visible === false) continue;
        for (const p of comp.pieces) {
          const usedFb = parsed.fabrics[p.fabric];
          const fabDisplay = usedFb
            ? formatFabricName(p.fabric, usedFb, parsed.fabricNames)
            : p.fabric;
          pieceRows.push({
            label: p.label,
            fabric: fabDisplay,
            area: p.area_cm2,
          });
        }
      }

      if (pieceRows.length > 0) {
        let aY = doc.y;
        doc.fillColor(muted).font('Helvetica-Bold').fontSize(8.5);
        doc.text('Part', 42, aY, { width: 200 });
        doc.text('Fabric', 250, aY, { width: 165 });
        doc.text('Area (cm2)', 420, aY, { width: pageW - 378, align: 'right' });
        aY += 13;
        doc.moveTo(42, aY).lineTo(42 + pageW, aY).strokeColor(lineColor).lineWidth(0.6).stroke();
        aY += 4;
        for (const pr of pieceRows) {
          if (aY > doc.page.height - 80) {
            doc.addPage();
            aY = 50;
          }
          doc.fillColor(ink).font('Helvetica').fontSize(8.5).text(pr.label, 42, aY, { width: 200 });
          doc.fillColor(muted).font('Helvetica').fontSize(8.5).text(pr.fabric, 250, aY, { width: 165 });
          doc
            .fillColor(ink)
            .font('Helvetica')
            .fontSize(8.5)
            .text(formatNum(pr.area), 420, aY, { width: pageW - 378, align: 'right' });
          aY += 14;
        }
        doc.y = aY + 6;
      } else {
        let partY = doc.y;
        parsed.breakdown.forEach((b, bIdx) => {
          if (partY > doc.page.height - 90) {
            doc.addPage();
            partY = 50;
          }
          const col = bIdx % 2;
          const x = 42 + col * (pageW / 2);
          doc.fillColor(muted).font('Helvetica').fontSize(8.5).text(b.label, x, partY, { width: 155 });
          doc
            .fillColor(ink)
            .font('Helvetica-Bold')
            .fontSize(8.5)
            .text(`${formatNum(b.value)} ${b.unit ?? ''}`, x + 160, partY);
          if (col === 1 || bIdx === parsed.breakdown.length - 1) {
            partY += 14;
          }
        });
        doc.y = partY + 8;
      }

      if (doc.y > doc.page.height - 130) doc.addPage();
      doc.fillColor(ink).font('Helvetica-Bold').fontSize(10).text('Entered measurements', 42);
      doc.moveDown(0.3);
      const fieldMeta = fieldLabelsByVersion.get(line.garment_version_id) ?? [];
      const unusedPrefixes = ['contrast_1', 'contrast_2', 'bias'].filter((fk) => !parsed.fabrics[fk]);
      const entered = Object.entries(line.inputs).filter(
        ([k, v]) =>
          v !== null &&
          v !== undefined &&
          v !== '' &&
          !unusedPrefixes.some((pf) => k.startsWith(`${pf}_`))
      );
      let measY = doc.y;
      entered.forEach(([k, v], eIdx) => {
        if (measY > doc.page.height - 80) {
          doc.addPage();
          measY = 50;
        }
        const meta = fieldMeta.find((f) => f.key === k);
        const label = meta?.label ?? k;
        const unit = meta?.unit ? ` ${meta.unit}` : '';
        const col = eIdx % 2;
        const x = 42 + col * (pageW / 2);
        doc.fillColor(muted).font('Helvetica').fontSize(8.5).text(label, x, measY, { width: 155 });
        doc.fillColor(ink).font('Helvetica').fontSize(8.5).text(`${String(v)}${unit}`, x + 160, measY);
        if (col === 1 || eIdx === entered.length - 1) {
          measY += 14;
        }
      });
    });

    // Multi-garment summary page when 2+ lines
    if (estimate.lines.length >= 2) {
      doc.addPage();
      drawHeader('Estimate summary');
      doc.fillColor(ink).font('Helvetica-Bold').fontSize(12).text('All garment lines', 42);
      doc.moveDown(0.5);

      const fabricTotals = new Map<string, { label: string; totalM: number; cost: number }>();
      let grandTotal = 0;

      for (const line of estimate.lines) {
        const parsed = getLineResult(line);
        const lt = parsed.order?.line_total ?? 0;
        grandTotal += lt;
        doc
          .fillColor(ink)
          .font('Helvetica-Bold')
          .fontSize(10)
          .text(`${line.label} (${formatNum(line.quantity, 0)} pcs)`, 42, doc.y, { continued: true })
          .text(`  —  ${formatInr(lt)}`, { align: 'right' });

        for (const [fKey, fb] of Object.entries(parsed.fabrics)) {
          const orderFab = parsed.order?.fabrics[fKey];
          const m = orderFab?.total_m ?? 0;
          const c = orderFab?.cost ?? 0;
          const displayLabel = formatFabricName(fKey, fb, parsed.fabricNames);
          const cur = fabricTotals.get(displayLabel) ?? { label: displayLabel, totalM: 0, cost: 0 };
          cur.totalM += m;
          cur.cost += c;
          fabricTotals.set(displayLabel, cur);
        }
        doc.moveDown(0.3);
      }

      doc.moveDown(0.6);
      doc.fillColor(ink).font('Helvetica-Bold').fontSize(11).text('Total metres by fabric', 42);
      doc.moveDown(0.3);
      for (const agg of fabricTotals.values()) {
        doc
          .fillColor(ink)
          .font('Helvetica')
          .fontSize(9.5)
          .text(`${agg.label}: ${formatNum(agg.totalM)} m  (${formatInr(agg.cost)})`, 42);
      }

      doc.moveDown(0.8);
      doc
        .fillColor(ink)
        .font('Helvetica-Bold')
        .fontSize(13)
        .text(`Grand total: ${formatInr(grandTotal)}`, 42);
    }

    // Disclaimer footer on all buffered pages
    const pageCount = doc.bufferedPageRange().count;
    for (let i = 0; i < pageCount; i++) {
      doc.switchToPage(i);
      const y = doc.page.height - 46;
      doc.moveTo(42, y - 6).lineTo(42 + pageW, y - 6).strokeColor(lineColor).lineWidth(0.5).stroke();
      doc
        .fillColor(muted)
        .font('Helvetica')
        .fontSize(8)
        .text(
          'Estimate based on the values entered. Actual consumption depends on marker efficiency and fabric.',
          42,
          y,
          { width: pageW * 0.72 }
        );
      doc
        .fillColor(ink)
        .font('Helvetica-Bold')
        .fontSize(8)
        .text(env.COMPANY_NAME, 42, y, { width: pageW, align: 'right' });
    }

    doc.end();
  });
}
