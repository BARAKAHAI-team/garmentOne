import 'dotenv/config';

const read = (key: string, fallback = '') => (process.env[key] ?? fallback).trim();

export interface ShadowfaxAddress {
  name: string;
  contact: string;
  address_line_1: string;
  city: string;
  state: string;
  pincode: number;
}

export class ShadowfaxConfigError extends Error {}

/** Read lazily so the server still boots when Shadowfax is not configured. */
export const shadowfaxConfig = {
  baseUrl: () =>
    read('SHADOWFAX_BASE_URL', 'https://dale.staging.shadowfax.in/api').replace(/\/+$/, ''),
  token: () => {
    const token = read('SHADOWFAX_API_TOKEN');
    if (!token) throw new ShadowfaxConfigError('SHADOWFAX_API_TOKEN is not set.');
    return token;
  },
  webhookSecret: () => read('SHADOWFAX_WEBHOOK_SECRET'),
  isSurface: () => read('SHADOWFAX_SERVICE', 'regular').toLowerCase() === 'surface',
  pickupType: (): 'seller' | 'warehouse' =>
    read('SHADOWFAX_PICKUP_TYPE', 'seller') === 'warehouse' ? 'warehouse' : 'seller',
  itemWeightGrams: () => Number(read('SHADOWFAX_ITEM_WEIGHT_GRAMS')) || 500,
  trackingUrl: (awb: string) => {
    const template = read('SHADOWFAX_TRACKING_URL_TEMPLATE');
    return template ? template.replace('{awb}', encodeURIComponent(awb)) : null;
  },
  address(kind: 'PICKUP' | 'RETURN'): ShadowfaxAddress {
    const get = (field: string) => {
      const key = `SHADOWFAX_${kind}_${field}`;
      const value = read(key);
      if (!value) throw new ShadowfaxConfigError(`${key} is not set.`);
      return value;
    };
    const pincode = get('PINCODE');
    if (!/^\d{6}$/.test(pincode)) {
      throw new ShadowfaxConfigError(`SHADOWFAX_${kind}_PINCODE must be 6 digits.`);
    }
    return {
      name: get('NAME'),
      contact: get('CONTACT'),
      address_line_1: get('ADDRESS'),
      city: get('CITY'),
      state: get('STATE'),
      pincode: Number(pincode),
    };
  },
};