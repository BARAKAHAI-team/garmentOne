'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { calculateGarment, CalculatorApiError } from '@/lib/calculator/api';
import {
  buildNumericScope,
  parseDecimalInput,
  serializeInputsForApi,
} from '@/lib/calculator/format';
import { getEffectiveAssignments } from '@/lib/calculator/visibility';
import type {
  CalculateResponse,
  EstimateLineDraft,
  PublicGarmentDefinition,
} from '@/lib/calculator/types';

const MAX_CACHE_ENTRIES = 20;

export function useCalculation(
  line: EstimateLineDraft | null,
  definition: PublicGarmentDefinition | null
) {
  const [resultsByLine, setResultsByLine] = useState<Record<string, CalculateResponse>>({});
  const [isUpdating, setIsUpdating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [retryCounter, setRetryCounter] = useState(0);

  const cacheRef = useRef<Map<string, CalculateResponse>>(new Map());
  const abortRef = useRef<AbortController | null>(null);
  const requestSeqRef = useRef(0);

  const payload = useMemo(() => {
    if (!line || !definition) return null;
    const numericScope = buildNumericScope(definition.fields, line.rawInputs);
    const activeExtraFabrics = new Set(line.addedFabrics);
    const inputs = serializeInputsForApi(definition.fields, line.rawInputs, activeExtraFabrics);
    const effectiveAssignments = getEffectiveAssignments(
      definition,
      line.assignments,
      line.addedFabrics,
      numericScope
    );
    const fabricNames: Record<string, string> = {};
    for (const key of ['main', ...line.addedFabrics]) {
      const cleaned = (line.fabricNames[key] ?? '').trim();
      if (cleaned) fabricNames[key] = cleaned.slice(0, 60);
    }

    const qtyNum = Math.max(1, Math.trunc(parseDecimalInput(line.quantityRaw) ?? 1));
    const rates: Record<string, number | string> = {};
    for (const [k, raw] of Object.entries(line.ratesRaw)) {
      const parsed = parseDecimalInput(raw);
      if (parsed !== null && parsed >= 0) {
        rates[k] = Number(parsed.toFixed(2));
      }
    }
    return {
      inputs,
      assignments: effectiveAssignments,
      ...(Object.keys(fabricNames).length > 0 ? { fabric_names: fabricNames } : {}),
      order: { quantity: qtyNum, rates },
    };
  }, [line, definition]);

  const requestHash = useMemo(() => {
    if (!line || !definition || !payload) return '';
    return `${definition.slug}:${definition.version}:${JSON.stringify(payload)}`;
  }, [line, definition, payload]);

  useEffect(() => {
    if (!line || !definition || !payload || !requestHash) return;

    const lineId = line.id;
    const cached = cacheRef.current.get(requestHash);
    if (cached && retryCounter === 0) {
      cacheRef.current.delete(requestHash);
      cacheRef.current.set(requestHash, cached);
      const seq = ++requestSeqRef.current;
      const hitTimer = window.setTimeout(() => {
        if (seq !== requestSeqRef.current) return;
        setResultsByLine((prev) => ({ ...prev, [lineId]: cached }));
        setErrorMsg(null);
        setIsUpdating(false);
      }, 0);
      return () => window.clearTimeout(hitTimer);
    }

    const seq = ++requestSeqRef.current;
    const timer = window.setTimeout(async () => {
      setIsUpdating(true);
      if (abortRef.current) {
        abortRef.current.abort();
      }
      const controller = new AbortController();
      abortRef.current = controller;

      try {
        const res = await calculateGarment(definition.slug, payload, controller.signal);
        if (seq !== requestSeqRef.current) return;

        // Memoise up to MAX_CACHE_ENTRIES
        cacheRef.current.set(requestHash, res);
        if (cacheRef.current.size > MAX_CACHE_ENTRIES) {
          const oldestKey = cacheRef.current.keys().next().value;
          if (oldestKey) cacheRef.current.delete(oldestKey);
        }

        setResultsByLine((prev) => ({ ...prev, [lineId]: res }));
        setErrorMsg(null);
      } catch (err) {
        if ((err as Error).name === 'AbortError' || seq !== requestSeqRef.current) {
          return;
        }
        if (err instanceof CalculatorApiError && err.status === 429) {
          setErrorMsg('Too many requests. Wait a moment.');
        } else {
          setErrorMsg("Couldn't update the result. Try again");
        }
      } finally {
        if (seq === requestSeqRef.current) {
          setIsUpdating(false);
        }
      }
    }, 250);

    return () => {
      window.clearTimeout(timer);
    };
  }, [line, definition, payload, requestHash, retryCounter]);

  const retry = useCallback(() => {
    setRetryCounter((c) => c + 1);
  }, []);

  const currentResult = line ? (resultsByLine[line.id] ?? null) : null;

  return {
    result: currentResult,
    resultsByLine,
    setResultsByLine,
    isUpdating,
    errorMsg,
    retry,
  };
}
