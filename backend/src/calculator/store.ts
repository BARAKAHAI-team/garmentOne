import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { env } from '../config/env';
import { getSupabaseAdmin } from '../lib/supabase';
import { calculate, EngineError, validateDefinition } from './engine';
import type { CalculatorTestCaseRecord, GarmentDefinition } from './types';

export interface PublishedGarmentVersion {
  garmentId: string;
  versionId: string;
  slug: string;
  name: string;
  versionNo: number;
  definition: GarmentDefinition;
  definitionHash: string;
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
  result: Record<string, unknown>;
  position: number;
}

export interface StoredEstimate {
  id: string;
  reference_no: string;
  user_id: string;
  meta: Record<string, unknown>;
  totals: Record<string, unknown>;
  status: string;
  created_at: string;
  lines: StoredEstimateLine[];
}

export function computeDefinitionHash(defn: GarmentDefinition): string {
  const canonical = JSON.stringify(defn, Object.keys(defn).sort());
  return crypto.createHash('sha256').update(canonical).digest('hex');
}

function stableStringify(val: unknown): string {
  if (Array.isArray(val)) return `[${val.map(stableStringify).join(',')}]`;
  if (val && typeof val === 'object') {
    const entries = Object.entries(val as Record<string, unknown>).sort(([a], [b]) =>
      a.localeCompare(b)
    );
    return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${stableStringify(v)}`).join(',')}}`;
  }
  return JSON.stringify(val);
}

export function hashDefinitionCanonical(defn: GarmentDefinition): string {
  return crypto.createHash('sha256').update(stableStringify(defn)).digest('hex');
}

function isMissingRelationError(err: { code?: string; message?: string } | null | undefined): boolean {
  if (!err) return false;
  return (
    err.code === 'PGRST205' ||
    err.code === '42P01' ||
    err.code === '42501' ||
    (err.message ?? '').includes('Could not find the table') ||
    (err.message ?? '').includes('does not exist') ||
    (err.message ?? '').includes('permission denied')
  );
}

export class CalculatorStore {
  private memGarments = new Map<string, PublishedGarmentVersion>();
  private memVersionsById = new Map<string, PublishedGarmentVersion>();
  private memTestCases = new Map<string, CalculatorTestCaseRecord[]>();
  private memEstimates = new Map<string, StoredEstimate>();
  private memSeq = new Map<number, number>();
  private memSeeded = false;
  private warnedFallback = false;

  constructor(private readonly mode: 'auto' | 'supabase' | 'memory' = env.CALC_STORE_MODE) {}

  private shouldUseMemoryOnly(): boolean {
    if (this.mode === 'memory') return true;
    if (this.mode === 'auto' && (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY)) {
      return true;
    }
    return false;
  }

  private ensureMemSeeded(): void {
    if (this.memSeeded) return;
    this.memSeeded = true;
    const shirtPath = path.resolve(__dirname, '../../definitions/shirt.json');
    if (fs.existsSync(shirtPath)) {
      const defn = JSON.parse(fs.readFileSync(shirtPath, 'utf-8')) as GarmentDefinition;
      this.seedInMemory(defn, 'Initial seed v1');
    }
  }

  private seedInMemory(defn: GarmentDefinition, notes?: string): {
    created: boolean;
    version: PublishedGarmentVersion;
  } {
    void notes;
    const hash = hashDefinitionCanonical(defn);
    const existing = this.memGarments.get(defn.garment.slug);
    if (existing && existing.definitionHash === hash) {
      return { created: false, version: existing };
    }

    const versionNo = existing ? existing.versionNo + 1 : defn.garment.version || 1;
    const garmentId = existing?.garmentId ?? crypto.randomUUID();
    const versionId = crypto.randomUUID();
    const storedDef: GarmentDefinition = {
      ...defn,
      garment: { ...defn.garment, version: versionNo },
    };

    const record: PublishedGarmentVersion = {
      garmentId,
      versionId,
      slug: defn.garment.slug,
      name: defn.garment.name,
      versionNo,
      definition: storedDef,
      definitionHash: hash,
    };

    this.memGarments.set(record.slug, record);
    this.memVersionsById.set(record.versionId, record);
    return { created: true, version: record };
  }

  private warnFallbackOnce(context: string): void {
    if (this.warnedFallback) return;
    this.warnedFallback = true;
    console.warn(
      `[calculator] Supabase calculator tables unavailable (${context}); using built-in in-memory store. Apply supabase/migrations/20261216_calculator.sql to enable Postgres persistence.`
    );
  }

  async listPublishedGarments(): Promise<Array<{ slug: string; name: string; version: number }>> {
    if (this.shouldUseMemoryOnly()) {
      this.ensureMemSeeded();
      return Array.from(this.memGarments.values()).map((g) => ({
        slug: g.slug,
        name: g.name,
        version: g.versionNo,
      }));
    }

    const sb = getSupabaseAdmin();
    const { data, error } = await sb
      .from('calc_garments')
      .select('slug, name, current_version_id, calc_garment_versions!calc_garments_current_version_fk(version_no)')
      .eq('status', 'published')
      .order('name', { ascending: true });

    if (error) {
      if (this.mode === 'auto' && isMissingRelationError(error)) {
        this.warnFallbackOnce(error.message);
        this.ensureMemSeeded();
        return Array.from(this.memGarments.values()).map((g) => ({
          slug: g.slug,
          name: g.name,
          version: g.versionNo,
        }));
      }
      throw new Error(`Failed to list garments: ${error.message}`);
    }

    const list = (data ?? []).map((row) => {
      const verObj = Array.isArray(row.calc_garment_versions)
        ? row.calc_garment_versions[0]
        : row.calc_garment_versions;
      return {
        slug: String(row.slug),
        name: String(row.name),
        version: Number((verObj as { version_no?: number } | null)?.version_no ?? 1),
      };
    });

    if (list.length === 0 && this.mode === 'auto') {
      const shirtPath = path.resolve(__dirname, '../../definitions/shirt.json');
      if (fs.existsSync(shirtPath)) {
        try {
          const defn = JSON.parse(fs.readFileSync(shirtPath, 'utf-8')) as GarmentDefinition;
          const seeded = await this.seedAndPublishDefinition(defn, { notes: 'Auto-seed v1' });
          return [{ slug: seeded.version.slug, name: seeded.version.name, version: seeded.version.versionNo }];
        } catch {
          this.ensureMemSeeded();
          return Array.from(this.memGarments.values()).map((g) => ({
            slug: g.slug,
            name: g.name,
            version: g.versionNo,
          }));
        }
      }
    }

    return list;
  }

  async getPublishedGarment(slug: string): Promise<PublishedGarmentVersion | null> {
    if (this.shouldUseMemoryOnly()) {
      this.ensureMemSeeded();
      return this.memGarments.get(slug) ?? null;
    }

    const sb = getSupabaseAdmin();
    const { data, error } = await sb
      .from('calc_garments')
      .select(
        'id, slug, name, status, current_version_id, calc_garment_versions!calc_garments_current_version_fk(id, version_no, definition, definition_hash)'
      )
      .eq('slug', slug)
      .eq('status', 'published')
      .maybeSingle();

    if (error) {
      if (this.mode === 'auto' && isMissingRelationError(error)) {
        this.warnFallbackOnce(error.message);
        this.ensureMemSeeded();
        return this.memGarments.get(slug) ?? null;
      }
      throw new Error(`Failed to fetch garment '${slug}': ${error.message}`);
    }

    if (!data) {
      if (this.mode === 'auto' && slug === 'shirt') {
        const shirtPath = path.resolve(__dirname, '../../definitions/shirt.json');
        if (fs.existsSync(shirtPath)) {
          try {
            const defn = JSON.parse(fs.readFileSync(shirtPath, 'utf-8')) as GarmentDefinition;
            const seeded = await this.seedAndPublishDefinition(defn, { notes: 'Auto-seed v1' });
            return seeded.version;
          } catch {
            this.ensureMemSeeded();
            return this.memGarments.get(slug) ?? null;
          }
        }
      }
      return null;
    }

    const verRaw = Array.isArray(data.calc_garment_versions)
      ? data.calc_garment_versions[0]
      : data.calc_garment_versions;
    const ver = verRaw as {
      id: string;
      version_no: number;
      definition: GarmentDefinition;
      definition_hash: string;
    } | null;
    if (!ver) return null;

    return {
      garmentId: String(data.id),
      versionId: String(ver.id),
      slug: String(data.slug),
      name: String(data.name),
      versionNo: Number(ver.version_no),
      definition: {
        ...ver.definition,
        garment: { ...ver.definition.garment, version: Number(ver.version_no) },
      },
      definitionHash: String(ver.definition_hash),
    };
  }

  async getVersionById(versionId: string): Promise<PublishedGarmentVersion | null> {
    if (this.shouldUseMemoryOnly()) {
      this.ensureMemSeeded();
      return this.memVersionsById.get(versionId) ?? null;
    }

    const sb = getSupabaseAdmin();
    const { data, error } = await sb
      .from('calc_garment_versions')
      .select('id, garment_id, version_no, definition, definition_hash')
      .eq('id', versionId)
      .maybeSingle();

    if (error) {
      if (this.mode === 'auto' && isMissingRelationError(error)) {
        this.warnFallbackOnce(error.message);
        this.ensureMemSeeded();
        return this.memVersionsById.get(versionId) ?? null;
      }
      throw new Error(`Failed to load garment version '${versionId}': ${error.message}`);
    }

    if (!data) {
      return this.memVersionsById.get(versionId) ?? null;
    }

    const def = data.definition as GarmentDefinition;

    return {
      garmentId: String(data.garment_id),
      versionId: String(data.id),
      slug: String(def.garment?.slug ?? 'garment'),
      name: String(def.garment?.name ?? 'Garment'),
      versionNo: Number(data.version_no),
      definition: {
        ...def,
        garment: { ...def.garment, version: Number(data.version_no) },
      },
      definitionHash: String(data.definition_hash),
    };
  }

  async runTestCasesForDefinition(
    defn: GarmentDefinition,
    cases: CalculatorTestCaseRecord[]
  ): Promise<Array<{ name: string; passed: boolean; error?: string }>> {
    const results: Array<{ name: string; passed: boolean; error?: string }> = [];
    for (const tc of cases) {
      try {
        const res = calculate(defn, tc.inputs, tc.assignments ?? {}, {
          strict: tc.strict ?? false,
        });
        if (res.status !== 'ok') {
          results.push({
            name: tc.name,
            passed: false,
            error: `Calculation returned invalid: ${res.errors.map((e) => e.message).join(', ')}`,
          });
          continue;
        }
        for (const [key, expVal] of Object.entries(tc.expected)) {
          const fabricKey = key.replace('_final_cm', '');
          const fb = res.fabrics[fabricKey] ?? res.fabrics[key];
          if (!fb || !fb.used) {
            throw new Error(`Expected fabric '${key}' not used`);
          }
          const diff = Math.abs(fb.final_cm - expVal);
          if (diff > (tc.tolerance ?? 1e-6)) {
            throw new Error(`Expected ${expVal}, got ${fb.final_cm} (diff ${diff})`);
          }
        }
        results.push({ name: tc.name, passed: true });
      } catch (err) {
        results.push({ name: tc.name, passed: false, error: (err as Error).message });
      }
    }
    return results;
  }

  async seedAndPublishDefinition(
    defn: GarmentDefinition,
    options: {
      notes?: string;
      publishedBy?: string | null;
      testCases?: Array<Omit<CalculatorTestCaseRecord, 'id' | 'garment_id'>>;
    } = {}
  ): Promise<{ created: boolean; version: PublishedGarmentVersion }> {
    const problems = validateDefinition(defn);
    if (problems.length > 0) {
      throw new EngineError(`Validation failed: ${problems.join('; ')}`);
    }

    // Run supplied or preset self-checks before publishing
    if (options.testCases && options.testCases.length > 0) {
      const checks = await this.runTestCasesForDefinition(
        defn,
        options.testCases.map((tc, i) => ({
          id: `inline-${i}`,
          garment_id: 'inline',
          ...tc,
        }))
      );
      const failed = checks.filter((c) => !c.passed);
      if (failed.length > 0) {
        throw new EngineError(
          `Test cases failed: ${failed.map((f) => `${f.name} (${f.error})`).join('; ')}`
        );
      }
    }

    if (this.shouldUseMemoryOnly()) {
      const res = this.seedInMemory(defn, options.notes);
      if (options.testCases) {
        this.memTestCases.set(
          res.version.garmentId,
          options.testCases.map((tc, idx) => ({
            id: `${res.version.garmentId}-tc-${idx}`,
            garment_id: res.version.garmentId,
            ...tc,
          }))
        );
      }
      return res;
    }

    const sb = getSupabaseAdmin();
    const hash = hashDefinitionCanonical(defn);
    const slug = defn.garment.slug;

    // 1. Check existing garment + current version hash for idempotency
    const { data: existingGarment, error: gErr } = await sb
      .from('calc_garments')
      .select('id, slug, name, current_version_id')
      .eq('slug', slug)
      .maybeSingle();

    if (gErr) {
      if (this.mode === 'auto' && isMissingRelationError(gErr)) {
        this.warnFallbackOnce(gErr.message);
        return this.seedInMemory(defn, options.notes);
      }
      throw new Error(`Failed reading calc_garments: ${gErr.message}`);
    }

    let garmentId = existingGarment?.id as string | undefined;
    if (!garmentId) {
      const { data: insertedGarment, error: insGErr } = await sb
        .from('calc_garments')
        .insert({
          slug,
          name: defn.garment.name,
          status: 'draft',
        })
        .select('id')
        .single();
      if (insGErr || !insertedGarment) {
        throw new Error(`Failed creating garment '${slug}': ${insGErr?.message}`);
      }
      garmentId = String(insertedGarment.id);
    }

    // Check latest version for same hash
    const { data: latestVers, error: lvErr } = await sb
      .from('calc_garment_versions')
      .select('id, version_no, definition, definition_hash, status')
      .eq('garment_id', garmentId)
      .order('version_no', { ascending: false })
      .limit(1);

    if (lvErr) throw new Error(`Failed reading versions: ${lvErr.message}`);
    const latest = latestVers?.[0] as
      | {
          id: string;
          version_no: number;
          definition: GarmentDefinition;
          definition_hash: string;
          status: string;
        }
      | undefined;

    if (latest && latest.definition_hash === hash && latest.status === 'published') {
      return {
        created: false,
        version: {
          garmentId,
          versionId: latest.id,
          slug,
          name: defn.garment.name,
          versionNo: latest.version_no,
          definition: latest.definition,
          definitionHash: latest.definition_hash,
        },
      };
    }

    // Run any existing stored test cases in DB before publishing new version
    const { data: dbTests } = await sb
      .from('calc_test_cases')
      .select('*')
      .eq('garment_id', garmentId);

    if (dbTests && dbTests.length > 0) {
      const checks = await this.runTestCasesForDefinition(
        defn,
        dbTests as CalculatorTestCaseRecord[]
      );
      const failed = checks.filter((c) => !c.passed);
      if (failed.length > 0) {
        throw new EngineError(
          `Saved test cases failed: ${failed.map((f) => `${f.name} (${f.error})`).join('; ')}`
        );
      }
    }

    const nextVersion = latest ? latest.version_no + 1 : (defn.garment.version || 1);
    const storedDef: GarmentDefinition = {
      ...defn,
      garment: { ...defn.garment, version: nextVersion },
    };

    const { data: createdVer, error: cvErr } = await sb
      .from('calc_garment_versions')
      .insert({
        garment_id: garmentId,
        version_no: nextVersion,
        definition: storedDef,
        definition_hash: hash,
        status: 'published',
        notes: options.notes ?? null,
        published_by: options.publishedBy ?? null,
        published_at: new Date().toISOString(),
      })
      .select('id, version_no')
      .single();

    if (cvErr || !createdVer) {
      throw new Error(`Failed publishing version ${nextVersion}: ${cvErr?.message}`);
    }

    await sb
      .from('calc_garments')
      .update({
        name: defn.garment.name,
        status: 'published',
        current_version_id: createdVer.id,
      })
      .eq('id', garmentId);

    if (options.testCases && options.testCases.length > 0) {
      for (const tc of options.testCases) {
        await sb.from('calc_test_cases').upsert(
          {
            garment_id: garmentId,
            name: tc.name,
            inputs: tc.inputs,
            assignments: tc.assignments,
            expected: tc.expected,
            tolerance: tc.tolerance,
            source: tc.source,
          },
          { onConflict: 'garment_id,name' }
        );
      }
    }

    return {
      created: true,
      version: {
        garmentId,
        versionId: String(createdVer.id),
        slug,
        name: defn.garment.name,
        versionNo: Number(createdVer.version_no),
        definition: storedDef,
        definitionHash: hash,
      },
    };
  }

  async nextReferenceNo(year = new Date().getUTCFullYear()): Promise<string> {
    if (this.shouldUseMemoryOnly()) {
      const next = (this.memSeq.get(year) ?? 0) + 1;
      this.memSeq.set(year, next);
      return `GO-EST-${year}-${String(next).padStart(6, '0')}`;
    }

    const sb = getSupabaseAdmin();
    const { data, error } = await sb.rpc('next_calc_reference_no', { p_year: year });
    if (error) {
      if (this.mode === 'auto' && isMissingRelationError(error)) {
        this.warnFallbackOnce(error.message);
        const next = (this.memSeq.get(year) ?? 0) + 1;
        this.memSeq.set(year, next);
        return `GO-EST-${year}-${String(next).padStart(6, '0')}`;
      }
      throw new Error(`Failed allocating estimate reference number: ${error.message}`);
    }
    return String(data);
  }

  async createEstimate(params: {
    userId: string;
    meta: Record<string, unknown>;
    totals: Record<string, unknown>;
    lines: Array<{
      garment_version_id: string;
      garment_slug: string;
      garment_name: string;
      version_no: number;
      label: string;
      quantity: number;
      inputs: Record<string, unknown>;
      assignments: Record<string, string>;
      fabric_names?: Record<string, string>;
      rates: Record<string, number | string>;
      result: Record<string, unknown>;
      position: number;
    }>;
  }): Promise<StoredEstimate> {
    const referenceNo = await this.nextReferenceNo();
    const nowIso = new Date().toISOString();

    if (this.shouldUseMemoryOnly()) {
      const estId = crypto.randomUUID();
      const storedLines: StoredEstimateLine[] = params.lines.map((l) => ({
        id: crypto.randomUUID(),
        estimate_id: estId,
        ...l,
      }));
      const est: StoredEstimate = {
        id: estId,
        reference_no: referenceNo,
        user_id: params.userId,
        meta: params.meta,
        totals: params.totals,
        status: 'saved',
        created_at: nowIso,
        lines: storedLines,
      };
      this.memEstimates.set(estId, est);
      return est;
    }

    const sb = getSupabaseAdmin();
    const { data: estRow, error: estErr } = await sb
      .from('calc_estimates')
      .insert({
        reference_no: referenceNo,
        user_id: params.userId,
        meta: params.meta,
        totals: params.totals,
        status: 'saved',
      })
      .select('id, reference_no, user_id, meta, totals, status, created_at')
      .single();

    if (estErr) {
      if (this.mode === 'auto' && isMissingRelationError(estErr)) {
        this.warnFallbackOnce(estErr.message);
        const estId = crypto.randomUUID();
        const est: StoredEstimate = {
          id: estId,
          reference_no: referenceNo,
          user_id: params.userId,
          meta: params.meta,
          totals: params.totals,
          status: 'saved',
          created_at: nowIso,
          lines: params.lines.map((l) => ({ id: crypto.randomUUID(), estimate_id: estId, ...l })),
        };
        this.memEstimates.set(estId, est);
        return est;
      }
      throw new Error(`Failed saving estimate: ${estErr.message}`);
    }

    const linePayloads = params.lines.map((l) => ({
      estimate_id: estRow.id,
      garment_version_id: l.garment_version_id,
      label: l.label,
      quantity: l.quantity,
      inputs: l.inputs,
      assignments: l.assignments,
      rates: l.rates,
      result: {
        ...l.result,
        garment_slug: l.garment_slug,
        garment_name: l.garment_name,
        version_no: l.version_no,
        ...(l.fabric_names && Object.keys(l.fabric_names).length > 0
          ? { fabric_names: l.fabric_names }
          : {}),
      },
      position: l.position,
    }));

    const { data: insertedLines, error: lineErr } = await sb
      .from('calc_estimate_lines')
      .insert(linePayloads)
      .select('*');

    if (lineErr) {
      await sb.from('calc_estimates').delete().eq('id', estRow.id);
      throw new Error(`Failed saving estimate lines: ${lineErr.message}`);
    }

    return {
      id: String(estRow.id),
      reference_no: String(estRow.reference_no),
      user_id: String(estRow.user_id),
      meta: (estRow.meta ?? {}) as Record<string, unknown>,
      totals: (estRow.totals ?? {}) as Record<string, unknown>,
      status: String(estRow.status),
      created_at: String(estRow.created_at),
      lines: ((insertedLines ?? []) as StoredEstimateLine[]).map((row, idx) => ({
        ...row,
        garment_slug: params.lines[idx]?.garment_slug,
        garment_name: params.lines[idx]?.garment_name,
        version_no: params.lines[idx]?.version_no,
      })),
    };
  }

  async listEstimatesForUser(
    userId: string,
    page = 1,
    pageSize = 20
  ): Promise<{ items: StoredEstimate[]; total: number }> {
    const offset = (page - 1) * pageSize;

    if (this.shouldUseMemoryOnly()) {
      const all = Array.from(this.memEstimates.values())
        .filter((e) => e.user_id === userId)
        .sort((a, b) => b.created_at.localeCompare(a.created_at));
      return { items: all.slice(offset, offset + pageSize), total: all.length };
    }

    const sb = getSupabaseAdmin();
    const { data, error, count } = await sb
      .from('calc_estimates')
      .select('id, reference_no, user_id, meta, totals, status, created_at, calc_estimate_lines(*)', {
        count: 'exact',
      })
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .range(offset, offset + pageSize - 1);

    if (error) {
      if (this.mode === 'auto' && isMissingRelationError(error)) {
        this.warnFallbackOnce(error.message);
        const all = Array.from(this.memEstimates.values())
          .filter((e) => e.user_id === userId)
          .sort((a, b) => b.created_at.localeCompare(a.created_at));
        return { items: all.slice(offset, offset + pageSize), total: all.length };
      }
      throw new Error(`Failed listing estimates: ${error.message}`);
    }

    const items = (data ?? []).map((row) => ({
      id: String(row.id),
      reference_no: String(row.reference_no),
      user_id: String(row.user_id),
      meta: (row.meta ?? {}) as Record<string, unknown>,
      totals: (row.totals ?? {}) as Record<string, unknown>,
      status: String(row.status),
      created_at: String(row.created_at),
      lines: (((row.calc_estimate_lines as StoredEstimateLine[]) ?? [])).sort(
        (a, b) => a.position - b.position
      ),
    }));

    return { items, total: count ?? items.length };
  }

  async getEstimateForUser(idOrRef: string, userId: string): Promise<StoredEstimate | null> {
    if (this.shouldUseMemoryOnly()) {
      const found =
        this.memEstimates.get(idOrRef) ??
        Array.from(this.memEstimates.values()).find((e) => e.reference_no === idOrRef);
      if (!found || found.user_id !== userId) return null;
      return found;
    }

    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(idOrRef);
    const sb = getSupabaseAdmin();
    const query = sb
      .from('calc_estimates')
      .select('id, reference_no, user_id, meta, totals, status, created_at, calc_estimate_lines(*)')
      .eq('user_id', userId);

    const { data, error } = isUuid
      ? await query.eq('id', idOrRef).maybeSingle()
      : await query.eq('reference_no', idOrRef).maybeSingle();

    if (error) {
      if (this.mode === 'auto' && isMissingRelationError(error)) {
        this.warnFallbackOnce(error.message);
        const found =
          this.memEstimates.get(idOrRef) ??
          Array.from(this.memEstimates.values()).find((e) => e.reference_no === idOrRef);
        if (!found || found.user_id !== userId) return null;
        return found;
      }
      throw new Error(`Failed loading estimate: ${error.message}`);
    }

    if (!data) {
      const mem =
        this.memEstimates.get(idOrRef) ??
        Array.from(this.memEstimates.values()).find((e) => e.reference_no === idOrRef);
      if (mem && mem.user_id === userId) return mem;
      return null;
    }

    return {
      id: String(data.id),
      reference_no: String(data.reference_no),
      user_id: String(data.user_id),
      meta: (data.meta ?? {}) as Record<string, unknown>,
      totals: (data.totals ?? {}) as Record<string, unknown>,
      status: String(data.status),
      created_at: String(data.created_at),
      lines: (((data.calc_estimate_lines as StoredEstimateLine[]) ?? [])).sort(
        (a, b) => a.position - b.position
      ),
    };
  }
}

export const defaultCalculatorStore = new CalculatorStore();
