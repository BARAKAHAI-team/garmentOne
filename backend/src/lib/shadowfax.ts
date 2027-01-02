import { shadowfaxConfig, ShadowfaxConfigError } from '../config/shadowfax';

export class ShadowfaxApiError extends Error {}

async function request<T>(path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${shadowfaxConfig.baseUrl()}${path}`, {
      method: body === undefined ? 'GET' : 'POST',
      headers: {
        Authorization: `Token ${shadowfaxConfig.token()}`,
        'Content-Type': 'application/json',
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(20_000),
    });
  } catch (err) {
    if (err instanceof ShadowfaxConfigError) throw err;
    throw new ShadowfaxApiError(
      `Could not reach Shadowfax: ${err instanceof Error ? err.message : String(err)}`
    );
  }
  const text = await res.text();
  if (!res.ok) {
    throw new ShadowfaxApiError(`Shadowfax error ${res.status}: ${text.slice(0, 300)}`);
  }
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new ShadowfaxApiError('Shadowfax returned an invalid response.');
  }
}

/** Note: rejected orders also return HTTP 200, so callers must check `message`. */
export interface OrderResponse {
  message?: string;
  data?: { awb_number?: string; promised_delivery_date?: string } | null;
  errors?: unknown;
  AWB?: string;
}

export interface TrackingResponse {
  message?: string;
  order_details?: { status?: string; status_display?: string };
  tracking_details?: Array<{ created?: string; status_id?: string; status?: string }>;
}

export const shadowfax = {
  serviceability: (service: string, pincode: string) =>
    request<unknown>(
      `/v1/clients/serviceability/?service=${service}&pincodes=${encodeURIComponent(pincode)}`
    ),
  createForwardOrder: (payload: unknown) =>
    request<OrderResponse>('/v3/clients/orders/', payload),
  cancelForwardOrder: (awb: string, remarks: string) =>
    request<{ responseCode?: number; responseMsg?: string }>('/v3/clients/orders/cancel/', {
      request_id: awb,
      cancel_remarks: remarks,
    }),
  trackForward: (awb: string) =>
    request<TrackingResponse>(`/v4/clients/orders/${encodeURIComponent(awb)}/track/`),
  generateLabel: (awb: string) =>
    request<{ message?: string; data?: { label_url?: string } }>('/client/generate_label/', {
      awb_number: awb,
      file_type: 'pdf',
    }),
  createReversePickup: (payload: unknown) =>
    request<OrderResponse>('/v1/clients/pickup/orders/', payload),
  trackReverse: (awb: string) =>
    request<unknown>(`/v4/clients/requests/${encodeURIComponent(awb)}`),
};