export const SHIPPING_CONFIG = {
  flatRateInr: 80,
  freeAboveInr: 1500,
} as const;

export const DEFAULT_PHYSICAL_SHEET_PRICE_INR = 240;

export const PHYSICAL_SHEET_OPTIONS = [
  {
    id: 'brown',
    label: 'Brown Sheet',
    description: 'Full-scale A0 sheets plotted on 90 GSM kraft brown pattern paper.',
  },
  {
    id: 'white',
    label: 'White Sheet',
    description: 'Full-scale A0 sheets plotted on 90 GSM white plotter bond paper.',
  },
] as const;

export type PhysicalSheetType = (typeof PHYSICAL_SHEET_OPTIONS)[number]['id'];

export const PATTERN_CATEGORY_LABELS: Record<'infants' | 'kids' | 'mens' | 'womens', string> = {
  infants: 'Infants',
  kids: 'Kids wear',
  mens: 'Men',
  womens: 'Women',
};

export const ADULT_TOP_SIZE_OPTIONS = [
  'XXS (32)',
  'XS (34)',
  'S (36)',
  'M (38)',
  'L (40)',
  'XL (42)',
  '2XL (44)',
  '3XL (46)',
  '4XL (48)',
] as const;

export const TROUSER_SIZE_OPTIONS = [
  'XXS (26)',
  'XS (28)',
  'S (30)',
  'M (32)',
  'L (34)',
  'XL (36)',
  '2XL (38)',
  '3XL (40)',
  '4XL (42)',
] as const;

export const PATTERN_CATEGORY_SIZE_PRESETS: Record<
  'infants' | 'kids' | 'mens' | 'womens',
  { groupLabel: string; summary: string; options: readonly string[] }
> = {
  infants: {
    groupLabel: 'Infants age sizes',
    summary: '0–3 months, 3–6 months, 6–9 months, 9–12 months, 12–18 months',
    options: ['0–3 months', '3–6 months', '6–9 months', '9–12 months', '12–18 months'],
  },
  kids: {
    groupLabel: 'Kids wear age sizes',
    summary: '2–3 years, 4–5 years, 6–7 years, 8–9 years, 10–11 years, 12–13 years, 14–16 years',
    options: ['2–3 years', '4–5 years', '6–7 years', '8–9 years', '10–11 years', '12–13 years', '14–16 years'],
  },
  mens: {
    groupLabel: 'Men — Adults (32–48)',
    summary: ADULT_TOP_SIZE_OPTIONS.join(', '),
    options: ADULT_TOP_SIZE_OPTIONS,
  },
  womens: {
    groupLabel: 'Women — Adults (32–48)',
    summary: ADULT_TOP_SIZE_OPTIONS.join(', '),
    options: ADULT_TOP_SIZE_OPTIONS,
  },
};

export function patternMatchesSizeFilter(sizesCovered: string, sizeFilter: string): boolean {
  if (!sizeFilter || sizeFilter === 'all') return true;
  const normalize = (v: string) => v.toLowerCase().replace(/[–—]/g, '-').trim();
  const hay = normalize(sizesCovered);
  const needle = normalize(sizeFilter);
  const needleBase = needle.split('(')[0].trim();

  if (hay.includes('xxs to 4xl')) {
    const adultSizes = ['xxs', 'xs', 's', 'm', 'l', 'xl', '2xl', '3xl', '4xl'];
    if (adultSizes.includes(needleBase)) return true;
  }

  const tokens = hay
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean);
  if (tokens.includes(needle)) return true;
  return hay.includes(needle);
}

export const JOB_UPLOAD_CONFIG = {
  maxFiles: 5,
  maxSizeBytes: 10 * 1024 * 1024, // 10 MB
  allowedExtensions: ['.pdf', '.jpg', '.jpeg', '.png', '.xlsx', '.xls', '.doc', '.docx'],
  acceptAttribute: '.pdf,.jpg,.jpeg,.png,.xlsx,.xls,.doc,.docx',
} as const;

export function calculateShipping(physicalSubtotal: number): number {
  if (physicalSubtotal <= 0) return 0;
  if (physicalSubtotal >= SHIPPING_CONFIG.freeAboveInr) return 0;
  return SHIPPING_CONFIG.flatRateInr;
}
