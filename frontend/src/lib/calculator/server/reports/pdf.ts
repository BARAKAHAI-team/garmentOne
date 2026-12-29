import fs from 'node:fs';
import path from 'node:path';
import { env } from '../config';
import { buildConsumptionMatrixRows, extractShrinkage } from '../../consumptionReport';
import type { StoredEstimate, StoredEstimateLine } from '../store';
import type { CalculateResult, FabricUsedResult, OrderFabricLine } from '../types';

function formatInr(amount: number): string {
  return `Rs. ${new Intl.NumberFormat('en-IN', {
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

function resolveLogoPath(): string | null {
  const candidates = [
    path.join(process.cwd(), 'public', 'RnD_logo-trimmed.png'),
    path.join(process.cwd(), 'frontend', 'public', 'RnD_logo-trimmed.png'),
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return null;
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
 * Generates a deterministic Quotation & Fabric Consumption PDF from the stored estimate snapshot.
 */
export async function generateEstimatePdf(
  estimate: StoredEstimate,
  fieldLabelsByVersion: Map<string, Array<{ key: string; label: string; unit: string | null }>>
): Promise<Buffer> {
  const { default: PDFDocument } = await import('pdfkit');
  const logoPath = resolveLogoPath();

  return new Promise((resolve, reject) => {
    const createdDate = new Date(estimate.created_at || '2026-01-01T00:00:00.000Z');
    const validUntil = new Date(createdDate.getTime() + 15 * 24 * 60 * 60 * 1000);
    const margin = 40;
    const doc = new PDFDocument({
      margin,
      size: 'A4',
      bufferPages: true,
      info: {
        Title: `Quotation - ${estimate.reference_no}`,
        Author: env.COMPANY_NAME,
        Subject: 'Fabric Consumption Quotation',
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
    const border = '#d8d2c3';
    const subtleBg = '#f7f5ef';
    const pageW = doc.page.width - margin * 2;
    const safeBottom = doc.page.height - 62;

    const drawTopHeader = (title: string, subtitle?: string) => {
      const topY = 34;
      if (logoPath) {
        try {
          doc.image(logoPath, margin, topY, { height: 28 });
        } catch {
          doc.fillColor(ink).font('Helvetica-Bold').fontSize(13).text(env.COMPANY_NAME, margin, topY + 6);
        }
      } else {
        doc.fillColor(ink).font('Helvetica-Bold').fontSize(13).text(env.COMPANY_NAME, margin, topY + 6);
      }

      doc
        .fillColor(ink)
        .font('Helvetica-Bold')
        .fontSize(16)
        .text(title, margin, topY, { width: pageW, align: 'right' });
      doc
        .fillColor(muted)
        .font('Helvetica')
        .fontSize(8.5)
        .text(
          `${estimate.reference_no}  |  Date: ${createdDate.toISOString().slice(0, 10)}  |  Valid: ${validUntil.toISOString().slice(0, 10)}`,
          margin,
          topY + 20,
          { width: pageW, align: 'right' }
        );

      doc.moveTo(margin, topY + 38).lineTo(margin + pageW, topY + 38).strokeColor(ink).lineWidth(1.25).stroke();

      if (subtitle) {
        doc.fillColor(muted).font('Helvetica').fontSize(8.5).text(subtitle, margin, topY + 45);
        doc.y = topY + 62;
      } else {
        doc.y = topY + 48;
      }
    };

    const firstShrink = extractShrinkage(estimate.lines[0]?.inputs);
    const metaEntries = [
      ['Buyer / Client', estimate.meta.buyer],
      ['Merchandiser', estimate.meta.merchandiser],
      ['Style Name', estimate.meta.style_name],
      ['Season', estimate.meta.season],
      ['Washing Type', estimate.meta.washing_type],
      ['Special Treatment', estimate.meta.special_treatment],
      ['Shrinkage (L / W)', `${firstShrink.lengthPct}% / ${firstShrink.widthPct}%`],
    ].filter(([, v]) => typeof v === 'string' && v.trim().length > 0) as Array<[string, string]>;

    // Page 1: Clean Quotation
    drawTopHeader('QUOTATION', `${env.COMPANY_NAME} — Fabric Consumption & Costing`);

    if (metaEntries.length > 0) {
      const rowsCount = Math.ceil(metaEntries.length / 2);
      const boxH = rowsCount * 16 + 22;
      const boxY = doc.y;
      doc.rect(margin, boxY, pageW, boxH).fillAndStroke(subtleBg, border);
      doc.fillColor(ink).font('Helvetica-Bold').fontSize(8.5).text('CLIENT & STYLE DETAILS', margin + 10, boxY + 7);
      metaEntries.forEach(([label, val], mIdx) => {
        const col = mIdx % 2;
        const row = Math.floor(mIdx / 2);
        const x = margin + 10 + col * (pageW / 2 - 4);
        const y = boxY + 22 + row * 16;
        doc.fillColor(muted).font('Helvetica').fontSize(8.5).text(`${label}:`, x, y, { width: 82 });
        doc.fillColor(ink).font('Helvetica-Bold').fontSize(8.5).text(val, x + 84, y, { width: 155 });
      });
      doc.y = boxY + boxH + 14;
    }

    let grandTotal = 0;
    let grandTotalMetres = 0;

    estimate.lines.forEach((line) => {
      const parsed = getLineResult(line);
      if (doc.y > safeBottom - 110) {
        doc.addPage();
        drawTopHeader('QUOTATION', `${line.label} — Continued`);
      }

      doc
        .fillColor(ink)
        .font('Helvetica-Bold')
        .fontSize(11)
        .text(`${line.label}  (${formatNum(line.quantity, 0)} pcs)`, margin, doc.y);
      doc.moveDown(0.35);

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
        doc.rect(margin, mTableY, pageW, mHeaderH).fillAndStroke(subtleBg, border);
        const mColX = [
          margin + 6,
          margin + 126,
          margin + 180,
          margin + 244,
          margin + 318,
          margin + 392,
          margin + 452,
        ];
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
            doc.rect(margin, mY, pageW, 18).fill('#fbfaf6');
          }
          doc.rect(margin, mY, pageW, 18).strokeColor(border).lineWidth(0.5).stroke();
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
        doc.y = mY + 8;
      }

      const tableY = doc.y;
      doc.rect(margin, tableY, pageW, 20).fillAndStroke(subtleBg, border);

      const colX = [margin + 8, margin + 32, margin + 180, margin + 228, margin + 298, margin + 345, margin + 402, margin + 455];
      doc.fillColor(ink).font('Helvetica-Bold').fontSize(7.8);
      doc.text('#', colX[0], tableY + 6, { width: 18 });
      doc.text('FABRIC DESCRIPTION', colX[1], tableY + 6, { width: 142 });
      doc.text('WIDTH', colX[2], tableY + 6, { width: 42, align: 'center' });
      doc.text('CONS./PC', colX[3], tableY + 6, { width: 62, align: 'right' });
      doc.text('QTY', colX[4], tableY + 6, { width: 40, align: 'right' });
      doc.text('TOTAL (M)', colX[5], tableY + 6, { width: 50, align: 'right' });
      doc.text('RATE', colX[6], tableY + 6, { width: 48, align: 'right' });
      doc.text('AMOUNT', colX[7], tableY + 6, { width: 52, align: 'right' });

      let rowY = tableY + 20;
      const entries = Object.entries(parsed.fabrics);
      entries.forEach(([fKey, fb], rIdx) => {
        if (rowY > safeBottom - 30) {
          doc.addPage();
          drawTopHeader('QUOTATION', `${line.label} — Continued`);
          rowY = doc.y;
        }
        const orderFab = parsed.order?.fabrics[fKey];
        const totalM = orderFab?.total_m ?? (fb.final_cm / 100) * line.quantity;
        const rate = orderFab?.rate ?? Number(line.rates[fKey] ?? 0);
        const cost = orderFab?.cost ?? 0;
        grandTotalMetres += totalM;

        if (rIdx % 2 === 1) {
          doc.rect(margin, rowY, pageW, 20).fill('#fbfaf6');
        }
        doc.rect(margin, rowY, pageW, 20).strokeColor(border).lineWidth(0.5).stroke();

        const textY = rowY + 6;
        doc.fillColor(muted).font('Helvetica').fontSize(8.5).text(String(rIdx + 1), colX[0], textY, { width: 18 });
        doc.fillColor(ink).font('Helvetica-Bold').fontSize(8.5).text(
          formatFabricName(fKey, fb, parsed.fabricNames),
          colX[1],
          textY,
          { width: 142 }
        );
        doc.font('Helvetica').text(`${formatNum(fb.width_in, 0)}"`, colX[2], textY, { width: 42, align: 'center' });
        doc.text(`${formatNum(fb.final_m)} m`, colX[3], textY, { width: 62, align: 'right' });
        doc.text(`${formatNum(line.quantity, 0)}`, colX[4], textY, { width: 40, align: 'right' });
        doc.text(`${formatNum(totalM)} m`, colX[5], textY, { width: 50, align: 'right' });
        doc.text(formatInr(rate), colX[6], textY, { width: 48, align: 'right' });
        doc.font('Helvetica-Bold').text(formatInr(cost), colX[7], textY, { width: 52, align: 'right' });

        rowY += 20;
      });

      const lineTotal = parsed.order?.line_total ?? 0;
      grandTotal += lineTotal;
      doc.y = rowY + 6;
      doc
        .fillColor(ink)
        .font('Helvetica-Bold')
        .fontSize(9.5)
        .text(`Subtotal: ${formatInr(lineTotal)}`, margin, doc.y, { width: pageW, align: 'right' });
      doc.moveDown(0.7);
    });

    // Total Box
    if (doc.y > safeBottom - 130) {
      doc.addPage();
      drawTopHeader('QUOTATION', 'Summary & Terms');
    }

    const sumW = 225;
    const sumX = margin + pageW - sumW;
    const sumY = doc.y + 4;
    doc.rect(sumX, sumY, sumW, 50).fillAndStroke(subtleBg, ink);
    doc.fillColor(muted).font('Helvetica').fontSize(8.5).text('Total Fabric Required:', sumX + 10, sumY + 10);
    doc.fillColor(ink).font('Helvetica-Bold').fontSize(9).text(`${formatNum(grandTotalMetres)} m`, sumX + 115, sumY + 10, { width: 100, align: 'right' });
    doc.moveTo(sumX + 10, sumY + 25).lineTo(sumX + sumW - 10, sumY + 25).strokeColor(border).lineWidth(0.5).stroke();
    doc.fillColor(ink).font('Helvetica-Bold').fontSize(10).text('QUOTATION TOTAL:', sumX + 10, sumY + 31);
    doc.fontSize(10.5).text(formatInr(grandTotal), sumX + 115, sumY + 31, { width: 100, align: 'right' });

    // Terms & Signatory side by side
    const termsY = sumY + 68;
    doc.fillColor(ink).font('Helvetica-Bold').fontSize(8.5).text('TERMS & CONDITIONS', margin, termsY);
    doc
      .fillColor(muted)
      .font('Helvetica')
      .fontSize(8)
      .text(
        '1. Consumption includes standard cutting allowance and shrinkage entered.\n' +
        '2. Bulk fabric requirement depends on marker efficiency and roll width.\n' +
        '3. Quotation valid for 15 days from the date of issue.',
        margin,
        termsY + 13,
        { width: pageW * 0.62 }
      );

    doc
      .fillColor(ink)
      .font('Helvetica-Bold')
      .fontSize(8.5)
      .text(`For ${env.COMPANY_NAME}`, margin, termsY + 8, { width: pageW, align: 'right' });
    doc.moveTo(margin + pageW - 130, termsY + 42).lineTo(margin + pageW, termsY + 42).strokeColor(border).lineWidth(0.75).stroke();
    doc
      .fillColor(muted)
      .font('Helvetica')
      .fontSize(8)
      .text('Authorized Signatory', margin, termsY + 46, { width: pageW, align: 'right' });

    // Technical Appendix (starts cleanly on page 2)
    estimate.lines.forEach((line) => {
      doc.addPage();
      const parsed = getLineResult(line);
      drawTopHeader('TECHNICAL APPENDIX', `${parsed.garmentName} — Breakdown & Part Assignments`);

      doc.fillColor(ink).font('Helvetica-Bold').fontSize(9.5).text('1. Pipeline Breakdown (cm per garment)', margin, doc.y);
      doc.moveDown(0.3);
      for (const [fKey, fb] of Object.entries(parsed.fabrics)) {
        if (doc.y > safeBottom - 80) {
          doc.addPage();
          drawTopHeader('TECHNICAL APPENDIX', `${parsed.garmentName} — Continued`);
        }
        const s = fb.steps;
        doc.fillColor(ink).font('Helvetica-Bold').fontSize(8.5).text(formatFabricName(fKey, fb, parsed.fabricNames), margin, doc.y);
        const stepRows: Array<[string, number]> = [
          ['Ready consumption', s.ready_cm ?? 0],
          ['With allowance buffer', s.buffered_cm ?? 0],
          ['With shrinkage', s.shrunk_cm ?? 0],
          ['Final consumption', fb.final_cm],
        ];
        let sy = doc.y + 2;
        for (const [label, val] of stepRows) {
          doc.fillColor(muted).font('Helvetica').fontSize(8).text(label, margin + 10, sy, { width: 200 });
          doc
            .fillColor(ink)
            .font(label === 'Final consumption' ? 'Helvetica-Bold' : 'Helvetica')
            .fontSize(8)
            .text(`${formatNum(val)} cm`, margin + 220, sy, { width: 100, align: 'right' });
          sy += 12;
        }
        doc.y = sy + 4;
      }

      const pieceRows: Array<{ label: string; fabric: string; area: number }> = [];
      for (const comp of parsed.components) {
        if (comp.visible === false) continue;
        for (const p of comp.pieces) {
          const usedFb = parsed.fabrics[p.fabric];
          const fabDisplay = usedFb
            ? formatFabricName(p.fabric, usedFb, parsed.fabricNames)
            : p.fabric;
          pieceRows.push({ label: p.label, fabric: fabDisplay, area: p.area_cm2 });
        }
      }

      if (pieceRows.length > 0) {
        doc.moveDown(0.3);
        if (doc.y > safeBottom - 90) {
          doc.addPage();
          drawTopHeader('TECHNICAL APPENDIX', `${parsed.garmentName} — Part Assignments`);
        }
        doc.fillColor(ink).font('Helvetica-Bold').fontSize(9.5).text('2. Part Assignments & Areas', margin, doc.y);
        doc.moveDown(0.25);

        let aY = doc.y;
        doc.fillColor(muted).font('Helvetica-Bold').fontSize(8);
        doc.text('Part', margin, aY, { width: 200 });
        doc.text('Fabric', margin + 210, aY, { width: 165 });
        doc.text('Area (cm2)', margin + 390, aY, { width: pageW - 390, align: 'right' });
        aY += 12;
        doc.moveTo(margin, aY).lineTo(margin + pageW, aY).strokeColor(border).lineWidth(0.6).stroke();
        aY += 4;
        for (const pr of pieceRows) {
          if (aY > safeBottom - 20) {
            doc.addPage();
            drawTopHeader('TECHNICAL APPENDIX', `${parsed.garmentName} — Part Assignments (cont.)`);
            aY = doc.y;
          }
          doc.fillColor(ink).font('Helvetica').fontSize(8).text(pr.label, margin, aY, { width: 200 });
          doc.fillColor(muted).font('Helvetica').fontSize(8).text(pr.fabric, margin + 210, aY, { width: 165 });
          doc.fillColor(ink).font('Helvetica').fontSize(8).text(formatNum(pr.area), margin + 390, aY, {
            width: pageW - 390,
            align: 'right',
          });
          aY += 13;
        }
        doc.y = aY + 6;
      }

      if (doc.y > safeBottom - 90) {
        doc.addPage();
        drawTopHeader('TECHNICAL APPENDIX', `${parsed.garmentName} — Entered Measurements`);
      }
      doc.fillColor(ink).font('Helvetica-Bold').fontSize(9.5).text('3. Entered Measurements', margin, doc.y);
      doc.moveDown(0.25);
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
        if (measY > safeBottom - 20) {
          doc.addPage();
          drawTopHeader('TECHNICAL APPENDIX', `${parsed.garmentName} — Entered Measurements (cont.)`);
          measY = doc.y;
        }
        const meta = fieldMeta.find((f) => f.key === k);
        const label = meta?.label ?? k;
        const unit = meta?.unit ? ` ${meta.unit}` : '';
        const col = eIdx % 2;
        const x = margin + col * (pageW / 2);
        doc.fillColor(muted).font('Helvetica').fontSize(8).text(label, x, measY, { width: 155 });
        doc.fillColor(ink).font('Helvetica').fontSize(8).text(`${String(v)}${unit}`, x + 160, measY, { width: 85 });
        if (col === 1 || eIdx === entered.length - 1) {
          measY += 13;
        }
      });
    });

    // Safe footer on all buffered pages (lineBreak: false + bottom margin 0 prevents pdfkit blank page creation)
    const pageCount = doc.bufferedPageRange().count;
    for (let i = 0; i < pageCount; i++) {
      doc.switchToPage(i);
      const prevBottom = doc.page.margins.bottom;
      doc.page.margins.bottom = 0;
      const y = doc.page.height - 32;
      doc.moveTo(margin, y - 6).lineTo(margin + pageW, y - 6).strokeColor(border).lineWidth(0.5).stroke();
      doc
        .fillColor(muted)
        .font('Helvetica')
        .fontSize(7.5)
        .text(`${env.COMPANY_NAME}  |  ${estimate.reference_no}`, margin, y, {
          width: pageW * 0.7,
          lineBreak: false,
        });
      doc
        .fillColor(muted)
        .font('Helvetica')
        .fontSize(7.5)
        .text(`Page ${i + 1} of ${pageCount}`, margin, y, {
          width: pageW,
          align: 'right',
          lineBreak: false,
        });
      doc.page.margins.bottom = prevBottom;
    }

    doc.end();
  });
}
