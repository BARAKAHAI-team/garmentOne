import type {
  CalculateResponse,
  EstimateMeta,
  GarmentsListResponse,
  PublicGarmentDefinition,
  StoredEstimate,
} from './types';

const BASE = '/api/v1/calculator';

export class CalculatorApiError extends Error {
  constructor(
    message: string,
    public readonly status: number
  ) {
    super(message);
    this.name = 'CalculatorApiError';
  }
}

export async function fetchCalculatorGarments(
  signal?: AbortSignal
): Promise<GarmentsListResponse> {
  const res = await fetch(`${BASE}/garments`, {
    signal,
    cache: 'no-store',
  });
  if (!res.ok) {
    throw new CalculatorApiError('Could not load garments list.', res.status);
  }
  return (await res.json()) as GarmentsListResponse;
}

export async function fetchGarmentDefinition(
  slug: string,
  signal?: AbortSignal
): Promise<PublicGarmentDefinition> {
  const res = await fetch(`${BASE}/garments/${encodeURIComponent(slug)}`, {
    signal,
    cache: 'no-store',
  });
  if (!res.ok) {
    throw new CalculatorApiError('Could not load garment definition.', res.status);
  }
  return (await res.json()) as PublicGarmentDefinition;
}

export async function calculateGarment(
  slug: string,
  payload: {
    inputs: Record<string, number | boolean | null>;
    assignments?: Record<string, string>;
    fabric_names?: Record<string, string>;
    order?: { quantity: number; rates?: Record<string, number | string> };
  },
  signal?: AbortSignal
): Promise<CalculateResponse> {
  const res = await fetch(`${BASE}/garments/${encodeURIComponent(slug)}/calculate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal,
  });

  if (res.status === 429) {
    throw new CalculatorApiError('Too many requests. Wait a moment.', 429);
  }
  if (!res.ok) {
    throw new CalculatorApiError("Couldn't update the result. Try again", res.status);
  }
  return (await res.json()) as CalculateResponse;
}

export async function saveEstimateRequest(
  payload: {
    lines: Array<{
      garment_slug: string;
      label: string;
      quantity: number;
      inputs: Record<string, number | boolean | null>;
      assignments: Record<string, string>;
      fabric_names?: Record<string, string>;
      rates: Record<string, number | string>;
    }>;
    meta: EstimateMeta;
  },
  token?: string | null
): Promise<StoredEstimate> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${BASE}/estimates`, {
    method: 'POST',
    credentials: 'include',
    headers,
    body: JSON.stringify(payload),
  });

  if (res.status === 401) {
    throw new CalculatorApiError('Please sign in to save your estimate.', 401);
  }
  if (!res.ok) {
    let message = 'Could not save estimate.';
    try {
      const body = (await res.json()) as { error?: string };
      if (body.error) message = body.error;
    } catch {
      // ignore json parse failure
    }
    throw new CalculatorApiError(message, res.status);
  }
  return (await res.json()) as StoredEstimate;
}

export async function listMyEstimates(
  token?: string | null,
  page = 1,
  pageSize = 20
): Promise<{ items: StoredEstimate[]; page: number; page_size: number; total: number }> {
  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${BASE}/estimates?page=${page}&page_size=${pageSize}`, {
    credentials: 'include',
    headers,
    cache: 'no-store',
  });
  if (!res.ok) {
    throw new CalculatorApiError('Could not load saved estimates.', res.status);
  }
  return (await res.json()) as {
    items: StoredEstimate[];
    page: number;
    page_size: number;
    total: number;
  };
}

export async function getMyEstimate(
  idOrRef: string,
  token?: string | null
): Promise<StoredEstimate> {
  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${BASE}/estimates/${encodeURIComponent(idOrRef)}`, {
    credentials: 'include',
    headers,
    cache: 'no-store',
  });
  if (!res.ok) {
    throw new CalculatorApiError('Estimate not found.', res.status);
  }
  return (await res.json()) as StoredEstimate;
}

export async function downloadEstimateReport(
  idOrRef: string,
  kind: 'pdf' | 'xlsx',
  referenceNo: string,
  token?: string | null
): Promise<void> {
  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(
    `${BASE}/estimates/${encodeURIComponent(idOrRef)}/report.${kind}`,
    {
      credentials: 'include',
      headers,
    }
  );
  if (res.status === 429) {
    throw new CalculatorApiError('Too many requests. Wait a moment.', 429);
  }
  if (!res.ok) {
    throw new CalculatorApiError(`Could not download ${kind.toUpperCase()} report.`, res.status);
  }

  const blob = await res.blob();
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${referenceNo}.${kind}`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.URL.revokeObjectURL(url);
}
