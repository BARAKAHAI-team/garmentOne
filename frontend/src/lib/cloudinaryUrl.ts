/**
 * Detects whether a URL is served from Cloudinary.
 */
export function isCloudinaryUrl(url?: string | null): boolean {
  if (!url) return false;
  return /^https:\/\/res\.cloudinary\.com\//i.test(url.trim());
}

/**
 * Injects Cloudinary automatic format/quality/resize transforms (`f_auto,q_auto,w_<width>,c_limit`)
 * so images load directly from Cloudinary's edge CDN as compact WebP/AVIF instead of full-res originals.
 * Safe and idempotent: leaves non-Cloudinary or already-transformed URLs untouched.
 */
export function optimizeCloudinaryUrl(
  url: string,
  maxWidth = 800
): string {
  const trimmed = url.trim();
  if (!isCloudinaryUrl(trimmed)) return trimmed;

  const marker = '/upload/';
  const idx = trimmed.indexOf(marker);
  if (idx === -1) return trimmed;

  const afterUpload = trimmed.slice(idx + marker.length);
  // Skip if URL already starts with a transformation segment (e.g. f_auto, q_auto, w_800, c_fill)
  if (/^(?:[a-z]{1,3}_[^/,]+)(?:,[a-z]{1,3}_[^/,]+)*\//i.test(afterUpload)) {
    return trimmed;
  }

  return `${trimmed.slice(0, idx + marker.length)}f_auto,q_auto,w_${maxWidth},c_limit/${afterUpload}`;
}
