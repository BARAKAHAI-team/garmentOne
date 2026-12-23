import type { Pattern, PatternCategorySlug } from '@/types';

const SLUG_TO_PATTERN_IMAGE: Record<string, string> = {
  'classic-mens-shirt-block': '/images/pat-shirt-block.jpg',
  'apparel-measurement-size-chart-template': '/images/pat-size-chart.jpg',
  'mens-pleated-chino-trouser-block': '/images/pat-chino-trouser.jpg',
  'womens-straight-kurta-pattern-kit': '/images/pat-kurta-kit.jpg',
  'infant-kimono-romper-free-block': '/images/pat-kids-romper.jpg',
  'kids-woven-polo-and-shorts-set': '/images/cat-kids-india.jpg',
  'oversized-drop-shoulder-tee-block': '/images/pat-knit-tee.jpg',
  'athletic-tapered-jogger-block': '/images/cat-activewear-india.jpg',
  'fabric-costing-and-bom-workbook': '/images/pat-size-chart.jpg',
  'womens-a-line-tiered-dress-block': '/images/cat-womens-india.jpg',
  'womens-wide-leg-palazzo-trouser': '/images/pat-kurta-kit.jpg',
  'mens-bandhgala-nehru-jacket-block': '/images/cat-mens-india.jpg',
};

const CATEGORY_FALLBACK_IMAGE: Record<PatternCategorySlug, string> = {
  infants: '/images/pat-kids-romper.jpg',
  kids: '/images/cat-kids-india.jpg',
  mens: '/images/pat-shirt-block.jpg',
  womens: '/images/pat-kurta-kit.jpg',
};

export function isRenderableImageUrl(src: string | null | undefined): src is string {
  return Boolean(src && (src.startsWith('https://') || src.startsWith('/')));
}

/**
 * Resolve a high-resolution studio image for a pattern card or detail view.
 * Uploaded admin URLs take priority, followed by slug-specific flat-lays and category fallbacks.
 */
export function getPatternPreviewImage(pattern: Pattern): string {
  if (isRenderableImageUrl(pattern.image)) {
    return pattern.image;
  }
  const bySlug = SLUG_TO_PATTERN_IMAGE[pattern.slug];
  if (bySlug) return bySlug;

  const slug = pattern.slug.toLowerCase();
  if (slug.includes('size-chart') || slug.includes('measurement') || slug.includes('costing') || slug.includes('bom')) {
    return '/images/pat-size-chart.jpg';
  }
  if (slug.includes('chino') || slug.includes('trouser')) {
    return '/images/pat-chino-trouser.jpg';
  }
  if (slug.includes('kurta') || slug.includes('dress') || slug.includes('palazzo')) {
    return '/images/pat-kurta-kit.jpg';
  }
  if (slug.includes('romper') || slug.includes('kid')) {
    return '/images/pat-kids-romper.jpg';
  }
  if (slug.includes('tee') || slug.includes('jogger') || slug.includes('active')) {
    return '/images/pat-knit-tee.jpg';
  }

  return CATEGORY_FALLBACK_IMAGE[pattern.category] ?? '/images/pat-shirt-block.jpg';
}
