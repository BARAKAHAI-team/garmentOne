'use client';

import * as React from 'react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { useAuth } from '@/context/AuthProvider';
import { useToast } from '@/context/ToastProvider';
import {
  CalculatorApiError,
  downloadEstimateReport,
  saveEstimateRequest,
} from '@/lib/calculator/api';
import {
  buildConsumptionMatrixRows,
  extractShrinkage,
} from '@/lib/calculator/consumptionReport';
import {
  buildNumericScope,
  formatAreaCm2,
  formatMetres,
  formatMoneyINR,
  parseDecimalInput,
  serializeInputsForApi,
} from '@/lib/calculator/format';
import { getEffectiveAssignments } from '@/lib/calculator/visibility';
import type {
  CalculateResponse,
  EstimateLineDraft,
  EstimateMeta,
  FabricUsedResult,
  PublicGarmentDefinition,
  StoredEstimate,
} from '@/lib/calculator/types';
import { createClient, isSupabaseConfigured } from '@/lib/supabase/client';

const SHORT_FABRIC_LABELS: Record<string, string> = {
  main: 'Main fabric',
  contrast_1: 'Contrast 1',
  contrast_2: 'Contrast 2',
  bias: 'Bias',
};

function formatFabricRowLabel(
  fKey: string,
  defaultLabel: string,
  customName?: string
): string {
  const short = SHORT_FABRIC_LABELS[fKey] ?? defaultLabel;
  const trimmed = customName?.trim();
  return trimmed ? `${short}, ${trimmed}` : defaultLabel;
}
interface ReviewDownloadSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  lines: EstimateLineDraft[];
  definitionsBySlug: Record<string, PublicGarmentDefinition>;
  resultsByLine: Record<string, CalculateResponse>;
  meta: EstimateMeta;
  onChangeMeta: (next: EstimateMeta) => void;
  onSaved: (est: StoredEstimate) => void;
  onStartNew: () => void;
}

export function ReviewDownloadSheet({
  open,
  onOpenChange,
  lines,
  definitionsBySlug,
  resultsByLine,
  meta,
  onChangeMeta,
  onSaved,
  onStartNew,
}: ReviewDownloadSheetProps) {
  const { status, openLogin } = useAuth();
  const { showToast } = useToast();

  const [saving, setSaving] = React.useState(false);
  const [downloading, setDownloading] = React.useState<'pdf' | 'xlsx' | null>(null);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [savedEstimate, setSavedEstimate] = React.useState<StoredEstimate | null>(null);
  const pendingSaveAfterLoginRef = React.useRef(false);

  // Compute estimate summary rows using Decimal-exact server line results (with per-fabric sub-rows)
  const lineSummaries = React.useMemo(() => {
    const rows = lines.map((line) => {
      const res = resultsByLine[line.id];
      const qty = Math.max(1, Math.trunc(parseDecimalInput(line.quantityRaw) ?? 1));
      const usedEntries =
        res?.status === 'ok'
          ? Object.entries(res.fabrics).filter(([, fb]) => fb.used)
          : [];
      const lineTotalM = res?.order?.total_m ?? 0;
      const lineCost = res?.order?.line_total ?? 0;

      const fabricRows = usedEntries.map(([fKey, fbRaw]) => {
        const fb = fbRaw as FabricUsedResult;
        const orderFab = res?.order?.fabrics[fKey];
        const customName =
          fb.name ?? res?.fabric_names?.[fKey] ?? line.fabricNames[fKey];
        const totalM =
          orderFab?.total_m ?? Number(((fb.final_cm / 100) * qty).toFixed(2));
        const rate = orderFab?.rate ?? (parseDecimalInput(line.ratesRaw[fKey]) ?? 0);
        const cost = orderFab?.cost ?? 0;
        return {
          fabricKey: fKey,
          fabricLabel: formatFabricRowLabel(fKey, fb.label, customName),
          widthIn: fb.width_in,
          perGarmentM: fb.final_m,
          totalM,
          rate,
          cost,
        };
      });

      return {
        id: line.id,
        label: line.label,
        qty,
        totalM: lineTotalM,
        cost: lineCost,
        fabricRows,
      };
    });

    const totalMetres = rows.reduce((sum, r) => sum + r.totalM, 0);
    const grandTotal = rows.reduce((sum, r) => sum + r.cost, 0);

    return {
      rows,
      totalMetres: Number(totalMetres.toFixed(2)),
      grandTotal: Number(grandTotal.toFixed(2)),
    };
  }, [lines, resultsByLine]);

  const getAccessToken = async (): Promise<string | null> => {
    if (!isSupabaseConfigured()) return null;
    try {
      const supabase = createClient();
      const { data } = await supabase.auth.getSession();
      if (data.session?.access_token) {
        return data.session.access_token;
      }
      const refreshed = await supabase.auth.refreshSession().catch(() => null);
      return refreshed?.data.session?.access_token ?? null;
    } catch {
      return null;
    }
  };

  const performSave = React.useCallback(async () => {
    setErrorMsg(null);
    const token = await getAccessToken();

    setSaving(true);
    try {
      const payloadLines = lines.map((line) => {
        const def = definitionsBySlug[line.garmentSlug];
        const qty = Math.max(1, Math.trunc(parseDecimalInput(line.quantityRaw) ?? 1));
        const rates: Record<string, number> = {};
        for (const [k, raw] of Object.entries(line.ratesRaw)) {
          const parsed = parseDecimalInput(raw);
          if (parsed !== null && parsed >= 0) rates[k] = Number(parsed.toFixed(2));
        }
        const scope = def ? buildNumericScope(def.fields, line.rawInputs) : {};
        const activeExtra = new Set(line.addedFabrics);
        const assignments = def
          ? getEffectiveAssignments(def, line.assignments, line.addedFabrics, scope)
          : {};
        const fabricNames: Record<string, string> = {};
        for (const fk of ['main', ...line.addedFabrics]) {
          const cleaned = (line.fabricNames[fk] ?? '').trim();
          if (cleaned) fabricNames[fk] = cleaned.slice(0, 60);
        }

        return {
          garment_slug: line.garmentSlug,
          label: line.label,
          quantity: qty,
          inputs: def ? serializeInputsForApi(def.fields, line.rawInputs, activeExtra) : {},
          assignments,
          ...(Object.keys(fabricNames).length > 0 ? { fabric_names: fabricNames } : {}),
          rates,
        };
      });

      // Always send credentials: 'include' so Google OAuth cookie sessions work even if token refresh is empty.
      const saved = await saveEstimateRequest({ lines: payloadLines, meta }, token);
      setSavedEstimate(saved);
      onSaved(saved);
      showToast(`Saved estimate ${saved.reference_no}.`);
    } catch (err) {
      setErrorMsg(err instanceof CalculatorApiError ? err.message : 'Could not save estimate.');
    } finally {
      setSaving(false);
    }
  }, [lines, definitionsBySlug, meta, onSaved, showToast]);

  React.useEffect(() => {
    if (pendingSaveAfterLoginRef.current && status === 'authenticated') {
      pendingSaveAfterLoginRef.current = false;
      void performSave();
    }
  }, [status, performSave]);

  const handleSaveClick = async () => {
    if (status === 'loading') return;
    if (status !== 'authenticated') {
      pendingSaveAfterLoginRef.current = true;
      openLogin(() => {
        // Ref effect triggers save once session settles
      });
      return;
    }
    await performSave();
  };

  const handleDownload = async (kind: 'pdf' | 'xlsx') => {
    if (!savedEstimate) return;
    setErrorMsg(null);
    const token = await getAccessToken();
    setDownloading(kind);
    try {
      await downloadEstimateReport(savedEstimate.id, kind, savedEstimate.reference_no, token);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not download report.');
    } finally {
      setDownloading(null);
    }
  };

  const updateMeta = (key: keyof EstimateMeta, value: string) => {
    setSavedEstimate(null);
    onChangeMeta({ ...meta, [key]: value });
  };

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={savedEstimate ? `Estimate ${savedEstimate.reference_no}` : 'Review and download'}
      description={
        savedEstimate
          ? 'Saved to your account. Download PDF or Excel reports anytime.'
          : 'Confirm line quantities, add optional report details, then save to download.'
      }
      maxWidthClassName="max-w-[820px]"
    >
      <div className="space-y-6">
        {/* 0. Costing Consumption Report Matrix (matches PRINT sheet) */}
        {lines.map((line) => {
          const res = resultsByLine[line.id];
          if (!res || res.status !== 'ok') return null;
          const shrink = extractShrinkage(line.rawInputs);
          const matrix = buildConsumptionMatrixRows(res.fabrics, line.rawInputs, line.fabricNames);
          return (
            <div key={`matrix-${line.id}`} className="overflow-x-auto rounded-[6px] border border-ink/30">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-cream px-4 py-2 text-[12px] font-bold uppercase tracking-[0.04em] text-ink">
                <span>Costing Consumption Report — {line.label}</span>
                <span className="text-muted tabular-nums">
                  Shrinkage: Length {shrink.lengthPct}% · Width {shrink.widthPct}%
                </span>
              </div>
              <table className="w-full min-w-[660px] border-collapse text-left text-[13px] tabular-nums">
                <thead>
                  <tr className="border-b border-line bg-cream/60 text-[11px] font-bold uppercase text-muted">
                    <th className="border-r border-line px-3 py-2">Fabric</th>
                    <th className="border-r border-line px-2.5 py-2 text-center">Fabric width (in)</th>
                    <th className="border-r border-line px-2.5 py-2 text-right">Standard (cm)</th>
                    <th className="border-r border-line px-2.5 py-2 text-right">One garment one way (cm)</th>
                    <th className="border-r border-line px-2.5 py-2 text-right">All garment one way (cm)</th>
                    <th className="border-r border-line px-2.5 py-2 text-right">CSV (cm)</th>
                    <th className="px-3 py-2 text-right">Checks fabric</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {matrix.map((row) => (
                    <tr key={row.key} className="bg-paper">
                      <td className="border-r border-line px-3 py-2 font-semibold text-ink">
                        {row.label}
                      </td>
                      <td className="border-r border-line px-2.5 py-2 text-center text-muted">
                        {formatAreaCm2(row.widthIn)}
                      </td>
                      <td className="border-r border-line px-2.5 py-2 text-right font-semibold text-ink">
                        {row.standardCm.toFixed(2)}
                      </td>
                      <td className="border-r border-line px-2.5 py-2 text-right text-ink">
                        {row.oneGarmentOneWayCm !== null ? row.oneGarmentOneWayCm.toFixed(2) : ''}
                      </td>
                      <td className="border-r border-line px-2.5 py-2 text-right text-ink">
                        {row.allGarmentOneWayCm !== null ? row.allGarmentOneWayCm.toFixed(2) : ''}
                      </td>
                      <td className="border-r border-line px-2.5 py-2 text-right text-ink">
                        {row.csvCm !== null ? row.csvCm.toFixed(2) : ''}
                      </td>
                      <td className="px-3 py-2 text-right text-ink">
                        {row.checksFabricCm !== null ? row.checksFabricCm.toFixed(2) : ''}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        })}

        {/* 1. Lines table with per-fabric sub-rows */}
        <div className="overflow-x-auto rounded-[6px] border border-line">
          <table className="w-full text-left text-[14px] tabular-nums">
            <thead>
              <tr className="border-b border-line bg-cream text-[13px] text-muted">
                <th className="px-4 py-2.5 font-medium">Fabric / Line</th>
                <th className="px-4 py-2.5 text-right font-medium">Width</th>
                <th className="px-4 py-2.5 text-right font-medium">Per garment</th>
                <th className="px-4 py-2.5 text-right font-medium">Total m</th>
                <th className="px-4 py-2.5 text-right font-medium">Rate</th>
                <th className="px-4 py-2.5 text-right font-medium">Cost</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {lineSummaries.rows.map((row) => (
                <React.Fragment key={row.id}>
                  <tr className="bg-cream/40">
                    <td className="px-4 py-2.5 font-semibold text-ink" colSpan={5}>
                      {row.label} — {row.qty} {row.qty === 1 ? 'pc' : 'pcs'}
                    </td>
                    <td className="px-4 py-2.5 text-right font-semibold text-ink">
                      {formatMoneyINR(row.cost, false)}
                    </td>
                  </tr>
                  {row.fabricRows.map((fr) => (
                    <tr key={`${row.id}-${fr.fabricKey}`}>
                      <td className="px-4 py-2.5 pl-6 text-ink">{fr.fabricLabel}</td>
                      <td className="px-4 py-2.5 text-right text-muted">
                        {formatAreaCm2(fr.widthIn)} in
                      </td>
                      <td className="px-4 py-2.5 text-right text-ink">
                        {formatMetres(fr.perGarmentM)} m
                      </td>
                      <td className="px-4 py-2.5 text-right font-medium text-ink">
                        {formatMetres(fr.totalM)} m
                      </td>
                      <td className="px-4 py-2.5 text-right text-muted">
                        {formatMoneyINR(fr.rate, true)}
                      </td>
                      <td className="px-4 py-2.5 text-right text-ink">
                        {formatMoneyINR(fr.cost, false)}
                      </td>
                    </tr>
                  ))}
                </React.Fragment>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t border-ink bg-cream font-semibold text-ink">
                <td className="px-4 py-3" colSpan={3}>
                  Total ({lineSummaries.rows.length}{' '}
                  {lineSummaries.rows.length === 1 ? 'line' : 'lines'})
                </td>
                <td className="px-4 py-3 text-right">{formatMetres(lineSummaries.totalMetres)} m</td>
                <td className="px-4 py-3" />
                <td className="px-4 py-3 text-right text-[16px]">
                  {formatMoneyINR(lineSummaries.grandTotal, false)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>

        {/* 2. Report details (all optional) */}
        <div>
          <h3 className="text-[15px] font-semibold text-ink">Report details (optional)</h3>
          <p className="mt-0.5 text-[13px] text-muted">
            Printed in the header of the PDF and Excel costing report. Empty fields are omitted.
          </p>
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3">
            <Input
              label="Merchandiser"
              value={meta.merchandiser ?? ''}
              onChange={(e) => updateMeta('merchandiser', e.target.value)}
              placeholder="Name"
            />
            <Input
              label="Buyer"
              value={meta.buyer ?? ''}
              onChange={(e) => updateMeta('buyer', e.target.value)}
              placeholder="Buyer name"
            />
            <Input
              label="Season"
              value={meta.season ?? ''}
              onChange={(e) => updateMeta('season', e.target.value)}
              placeholder="e.g. SS27"
            />
            <Input
              label="Style name"
              value={meta.style_name ?? ''}
              onChange={(e) => updateMeta('style_name', e.target.value)}
              placeholder="Style reference"
            />
            <Input
              label="Washing type"
              value={meta.washing_type ?? ''}
              onChange={(e) => updateMeta('washing_type', e.target.value)}
              placeholder="e.g. Enzyme wash"
            />
            <Input
              label="Special treatment"
              value={meta.special_treatment ?? ''}
              onChange={(e) => updateMeta('special_treatment', e.target.value)}
              placeholder="e.g. Bio-polish"
            />
          </div>
        </div>

        {errorMsg && (
          <p role="alert" className="rounded-[6px] border border-error/40 bg-error-tint px-3.5 py-2.5 text-[14px] text-error">
            {errorMsg}
          </p>
        )}

        {/* 3. Save / Auth / Download actions */}
        {!savedEstimate ? (
          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-line pt-4">
            <p className="text-[13px] text-muted">
              {status === 'authenticated'
                ? 'Saving stores an immutable versioned snapshot for exact future reprints.'
                : 'Sign in required to save estimates and download reports. Your draft stays intact.'}
            </p>
            <Button
              type="button"
              variant="primary"
              disabled={saving}
              onClick={handleSaveClick}
            >
              {saving
                ? 'Saving...'
                : status === 'authenticated'
                  ? 'Save estimate'
                  : 'Sign in to save & download'}
            </Button>
          </div>
        ) : (
          <div className="space-y-4 border-t border-line pt-4">
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-[6px] border border-line bg-cream px-4 py-3">
              <div>
                <p className="text-[13px] text-muted">Reference number</p>
                <p className="text-[18px] font-semibold text-ink tabular-nums">
                  {savedEstimate.reference_no}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <Button
                  type="button"
                  variant="primary"
                  disabled={downloading !== null}
                  onClick={() => handleDownload('pdf')}
                >
                  {downloading === 'pdf' ? 'Preparing PDF...' : 'Download PDF'}
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  disabled={downloading !== null}
                  onClick={() => handleDownload('xlsx')}
                >
                  {downloading === 'xlsx' ? 'Preparing Excel...' : 'Download Excel'}
                </Button>
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => {
                  setSavedEstimate(null);
                  onOpenChange(false);
                  onStartNew();
                }}
                className="min-h-[44px] text-[14px] font-medium text-gold-text underline underline-offset-4 hover:text-ink cursor-pointer"
              >
                Start a new estimate
              </button>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
