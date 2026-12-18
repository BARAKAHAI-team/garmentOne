export const SHIPPING_CONFIG = {
  flatRateInr: 80,
  freeAboveInr: 1500,
} as const;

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
