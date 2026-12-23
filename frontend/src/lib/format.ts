const inrFormatter = new Intl.NumberFormat('en-IN', {
  maximumFractionDigits: 0,
});

const inrDecimalFormatter = new Intl.NumberFormat('en-IN', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const numberFormatter = new Intl.NumberFormat('en-IN', {
  maximumFractionDigits: 2,
});

const measurementFormatter = new Intl.NumberFormat('en-IN', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatINR(amount: number, withDecimals = false): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return `₹${withDecimals ? inrDecimalFormatter.format(safe) : inrFormatter.format(safe)}`;
}

export function formatIndianNumber(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return numberFormatter.format(safe);
}

export function formatMeasurement(value: number, unit: 'm' | 'kg'): string {
  const safe = Number.isFinite(value) ? value : 0;
  return `${measurementFormatter.format(safe)} ${unit}`;
}

const KNOWN_SIZE_SCALES = [
  ['XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', '2XL', '3XL', '4XL'],
  ['0-3M', '3-6M', '6-12M', '12-18M', '18-24M'],
  ['1Y', '2Y', '3Y', '4Y', '5Y', '6Y', '7Y', '8Y', '9Y', '10Y', '12Y'],
];

/**
 * Formats size strings like "38, 40, 42, 44, 46 (chest in inches)" or
 * "XS, S, M, L, XL, XXL" into clean readable ranges ("Sizes 38 to 46", "XS to XXL").
 */
export function formatSizeRange(raw: string): string {
  const cleaned = raw.replace(/\s*\([^)]*\)/g, '').trim();
  if (!cleaned) return '';

  // Handle "XS to 3XL / 28 to 40" or already-formatted "X to Y"
  if (cleaned.includes(' to ')) {
    const primary = cleaned.split('/')[0].trim();
    return primary;
  }

  const parts = cleaned
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  if (parts.length < 2) return cleaned;

  // Numeric progression (e.g. 38, 40, 42, 44, 46)
  if (parts.every((p) => /^\d+$/.test(p))) {
    const nums = parts.map(Number);
    if (nums.length >= 2) {
      const diffs = new Set(nums.slice(1).map((n, i) => n - nums[i]));
      if (diffs.size === 1) {
        return `Sizes ${nums[0]} to ${nums[nums.length - 1]}`;
      }
    }
  }

  // Known letter/age scale or even year progression (2Y, 4Y, 6Y, 8Y, 10Y)
  if (parts.every((p) => /^\d+Y$/i.test(p))) {
    const years = parts.map((p) => parseInt(p, 10));
    const diffs = new Set(years.slice(1).map((y, i) => y - years[i]));
    if (diffs.size === 1) {
      return `${parts[0].toUpperCase()} to ${parts[parts.length - 1].toUpperCase()}`;
    }
  }

  // Month or year range lists ("0–3 months, ..., 12–18 months" or "2–3 years, ..., 14–16 years")
  if (
    parts.every((p) => /months?$/i.test(p)) ||
    parts.every((p) => /years?$/i.test(p))
  ) {
    return `${parts[0]} to ${parts[parts.length - 1]}`;
  }

  for (const scale of KNOWN_SIZE_SCALES) {
    const indices = parts.map((p) => scale.indexOf(p.toUpperCase()));
    if (indices.every((i) => i !== -1)) {
      const contiguous = indices.every((idx, pos) => pos === 0 || idx === indices[pos - 1] + 1);
      if (contiguous) {
        return `${parts[0]} to ${parts[parts.length - 1]}`;
      }
    }
  }

  // Non-contiguous list fallback
  return parts.join(', ');
}

export function formatDate(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return isoDate;
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  return `${(kb / 1024).toFixed(1)} MB`;
}
