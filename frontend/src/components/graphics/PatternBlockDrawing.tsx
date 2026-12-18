import { cn } from '@/lib/cn';
import type { GarmentIllustrationType, Pattern } from '@/types';

export type PatternDrawingKind =
  | GarmentIllustrationType
  | 'size-chart'
  | 'costing-sheet'
  | 'nehru-jacket'
  | 'dress'
  | 'kimono-romper'
  | 'palazzo'
  | 'jogger';

export function getPatternDrawingKind(pattern: Pattern): PatternDrawingKind {
  const slug = pattern.slug.toLowerCase();
  if (slug.includes('size-chart') || slug.includes('measurement') || (pattern.formats.length === 1 && pattern.formats[0] === 'XLSX' && !slug.includes('costing'))) {
    return 'size-chart';
  }
  if (slug.includes('costing') || slug.includes('bom') || slug.includes('workbook')) {
    return 'costing-sheet';
  }
  if (slug.includes('nehru') || slug.includes('bandhgala') || slug.includes('jacket')) {
    return 'nehru-jacket';
  }
  if (slug.includes('dress')) {
    return 'dress';
  }
  if (slug.includes('kimono') || slug.includes('romper')) {
    return 'kimono-romper';
  }
  if (slug.includes('palazzo') || slug.includes('wide-leg')) {
    return 'palazzo';
  }
  if (slug.includes('jogger') || slug.includes('track')) {
    return 'jogger';
  }
  return pattern.illustration;
}

/**
 * Crisp 1.5px stroke pattern block drawings matching the hero's cutting-table language:
 * cutting line (1.5px currentColor), dashed seam allowance (1px), single vertical grainline.
 */
export function PatternBlockDrawing({
  type,
  className,
}: {
  type: PatternDrawingKind;
  className?: string;
}) {
  const cut = {
    stroke: 'currentColor',
    strokeWidth: 1.5,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    fill: 'none',
    vectorEffect: 'non-scaling-stroke' as const,
  };
  const seam = {
    stroke: 'currentColor',
    strokeWidth: 1,
    strokeDasharray: '4 3',
    opacity: 0.45,
    fill: 'none',
    vectorEffect: 'non-scaling-stroke' as const,
  };
  const mark = {
    stroke: 'currentColor',
    strokeWidth: 1,
    opacity: 0.7,
    fill: 'none',
    vectorEffect: 'non-scaling-stroke' as const,
  };

  switch (type) {
    case 'shirt':
      return (
        <svg viewBox="0 0 120 120" className={cn('h-24 w-24', className)} aria-hidden="true">
          <path d="M25 22 C34 22 41 16 42 10 L79 20 C73 39 81 55 95 57 L92 84 L95 107 C76 110 45 109 25 109 Z" {...seam} />
          <path d="M30 26 C38 26 45 20 46 15 L76 23 C70 40 77 54 90 56 L87 83 L90 103 C73 106 47 105 30 105 Z" {...cut} />
          <line x1="36" y1="26" x2="36" y2="105" {...mark} />
          <line x1="50" y1="36" x2="50" y2="90" {...mark} />
          <polyline points="47,41 50,36 53,41" {...mark} />
          <polyline points="47,85 50,90 53,85" {...mark} />
        </svg>
      );

    case 'nehru-jacket':
      return (
        <svg viewBox="0 0 120 120" className={cn('h-24 w-24', className)} aria-hidden="true">
          {/* Structured jacket front + stand collar piece */}
          <path d="M26 12 H46 V20 L78 27 C72 45 78 58 92 61 L89 109 C74 111 45 110 26 110 Z" {...seam} />
          <path d="M31 16 H44 V24 L74 30 C69 46 74 58 87 61 L84 105 C71 107 47 106 31 106 Z" {...cut} />
          {/* Welt pocket + front dart */}
          <line x1="54" y1="68" x2="72" y2="68" {...cut} />
          <path d="M52 36 L55 78 L52 98 L49 78 Z" {...mark} />
          <line x1="38" y1="32" x2="38" y2="94" {...mark} />
          <polyline points="35,37 38,32 41,37" {...mark} />
          <polyline points="35,89 38,94 41,89" {...mark} />
        </svg>
      );

    case 'kurta':
      return (
        <svg viewBox="0 0 120 120" className={cn('h-24 w-24', className)} aria-hidden="true">
          {/* Kurta front half-block with Mandarin notch & tall side slit */}
          <path d="M27 22 C36 22 43 15 44 9 L76 18 C70 36 77 51 91 53 L96 111 H27 Z" {...seam} />
          <path d="M32 26 C40 26 47 19 48 13 L73 21 C68 38 74 51 86 53 L91 107 H32 Z" {...cut} />
          {/* Neck placket & high side slit tick */}
          <line x1="32" y1="26" x2="32" y2="54" {...cut} />
          <line x1="83" y1="78" x2="94" y2="78" {...mark} />
          <path d="M84 58 L64 54 L84 51" {...mark} />
          <line x1="52" y1="34" x2="52" y2="94" {...mark} />
          <polyline points="49,39 52,34 55,39" {...mark} />
          <polyline points="49,89 52,94 55,89" {...mark} />
        </svg>
      );

    case 'dress':
      return (
        <svg viewBox="0 0 120 120" className={cn('h-24 w-24', className)} aria-hidden="true">
          {/* A-line tiered dress bodice & flared skirt panel */}
          <path d="M32 14 C39 20 49 20 53 12 L75 18 C71 32 76 41 84 44 L102 109 C78 113 48 112 28 110 Z" {...seam} />
          <path d="M36 18 C42 24 50 24 54 16 L71 21 C68 34 73 42 80 45 L96 105 C75 109 49 108 32 106 Z" {...cut} />
          {/* Waist & tier gather lines */}
          <line x1="34" y1="50" x2="80" y2="50" {...mark} />
          <line x1="33" y1="78" x2="88" y2="78" {...mark} />
          <line x1="52" y1="30" x2="52" y2="96" {...mark} />
          <polyline points="49,35 52,30 55,35" {...mark} />
          <polyline points="49,91 52,96 55,91" {...mark} />
        </svg>
      );

    case 'kids':
      return (
        <svg viewBox="0 0 120 120" className={cn('h-24 w-24', className)} aria-hidden="true">
          <path d="M30 20 C42 27 78 27 90 20 L107 33 L99 51 L86 47 L86 82 L71 104 H49 L34 82 L34 47 L21 51 L13 33 Z" {...seam} />
          <path d="M34 24 C45 30 75 30 86 24 L101 35 L95 47 L82 44 L82 80 L69 99 H51 L38 80 L38 44 L25 47 L19 35 Z" {...cut} />
          <circle cx="53" cy="92" r="1.5" fill="currentColor" />
          <circle cx="60" cy="92" r="1.5" fill="currentColor" />
          <circle cx="67" cy="92" r="1.5" fill="currentColor" />
          <line x1="60" y1="40" x2="60" y2="82" {...mark} />
          <polyline points="57,45 60,40 63,45" {...mark} />
          <polyline points="57,77 60,82 63,77" {...mark} />
        </svg>
      );

    case 'kimono-romper':
      return (
        <svg viewBox="0 0 120 120" className={cn('h-24 w-24', className)} aria-hidden="true">
          {/* Asymmetrical wrap kimono romper front */}
          <path d="M36 18 L54 24 L78 18 L104 33 L96 50 L82 46 L82 80 L69 102 H51 L34 80 L34 46 L20 50 L14 33 Z" {...seam} />
          <path d="M39 22 L56 27 L76 22 L98 35 L92 46 L78 43 L78 78 L67 97 H53 L38 78 L38 43 L24 46 L19 35 Z" {...cut} />
          {/* Diagonal wrap fold & tie marks */}
          <path d="M56 27 L38 66" {...cut} />
          <circle cx="38" cy="66" r="2" fill="currentColor" />
          <circle cx="78" cy="66" r="2" fill="currentColor" />
          <line x1="60" y1="38" x2="60" y2="86" {...mark} />
          <polyline points="57,43 60,38 63,43" {...mark} />
          <polyline points="57,81 60,86 63,81" {...mark} />
        </svg>
      );

    case 'activewear':
    case 'tshirt':
      return (
        <svg viewBox="0 0 120 120" className={cn('h-24 w-24', className)} aria-hidden="true">
          <path d="M35 16 C45 24 75 24 85 16 L104 31 L96 52 L84 48 L84 106 H36 L36 48 L24 52 L16 31 Z" {...seam} />
          <path d="M39 20 C48 27 72 27 81 20 L98 33 L92 48 L80 44 L80 101 H40 L40 44 L28 48 L22 33 Z" {...cut} />
          <line x1="44" y1="22" x2="40" y2="44" {...mark} />
          <line x1="76" y1="22" x2="80" y2="44" {...mark} />
          <line x1="40" y1="95" x2="80" y2="95" {...mark} />
          <line x1="60" y1="38" x2="60" y2="86" {...mark} />
          <polyline points="57,43 60,38 63,43" {...mark} />
          <polyline points="57,81 60,86 63,81" {...mark} />
        </svg>
      );

    case 'trousers':
      return (
        <svg viewBox="0 0 120 120" className={cn('h-24 w-24', className)} aria-hidden="true">
          <path d="M35 12 H82 L88 45 C78 52 75 59 73 108 H41 L35 45 Z" {...seam} />
          <path d="M39 16 H78 L83 45 C74 51 71 58 69 104 H45 L39 45 Z" {...cut} />
          <line x1="76" y1="16" x2="76" y2="38" {...mark} />
          <line x1="58" y1="28" x2="58" y2="94" {...mark} />
          <polyline points="55,33 58,28 61,33" {...mark} />
          <polyline points="55,89 58,94 61,89" {...mark} />
        </svg>
      );

    case 'palazzo':
      return (
        <svg viewBox="0 0 120 120" className={cn('h-24 w-24', className)} aria-hidden="true">
          {/* High-waist wide-leg palazzo trouser leg block */}
          <path d="M34 12 H76 L86 42 C76 52 79 80 86 108 H30 L34 45 Z" {...seam} />
          <path d="M38 16 H72 L81 42 C72 51 75 78 81 104 H34 L38 45 Z" {...cut} />
          <line x1="38" y1="26" x2="75" y2="26" {...mark} />
          <line x1="56" y1="34" x2="56" y2="94" {...mark} />
          <polyline points="53,39 56,34 59,39" {...mark} />
          <polyline points="53,89 56,94 59,89" {...mark} />
        </svg>
      );

    case 'jogger':
      return (
        <svg viewBox="0 0 120 120" className={cn('h-24 w-24', className)} aria-hidden="true">
          {/* Tapered jogger leg + elasticated waistband + rib ankle cuff */}
          <path d="M34 12 H78 L84 44 C73 54 68 78 66 100 H44 L34 45 Z" {...seam} />
          <path d="M38 16 H74 L79 44 C69 53 64 76 62 96 H47 L38 45 Z" {...cut} />
          <rect x="47" y="96" width="15" height="9" {...cut} />
          <line x1="38" y1="25" x2="75" y2="25" {...mark} />
          <line x1="56" y1="34" x2="56" y2="88" {...mark} />
          <polyline points="53,39 56,34 59,39" {...mark} />
          <polyline points="53,83 56,88 59,83" {...mark} />
        </svg>
      );

    case 'size-chart':
      return (
        <svg viewBox="0 0 120 120" className={cn('h-24 w-24', className)} aria-hidden="true">
          {/* POM measurement table & graduated scale ruler */}
          <rect x="16" y="18" width="88" height="62" {...cut} />
          <line x1="16" y1="33" x2="104" y2="33" {...cut} />
          <line x1="48" y1="18" x2="48" y2="80" {...mark} />
          <line x1="67" y1="18" x2="67" y2="80" {...mark} />
          <line x1="86" y1="18" x2="86" y2="80" {...mark} />
          <line x1="16" y1="49" x2="104" y2="49" {...mark} />
          <line x1="16" y1="64" x2="104" y2="64" {...mark} />
          {/* Ruler bar at bottom */}
          <rect x="16" y="91" width="88" height="12" {...cut} />
          <line x1="27" y1="91" x2="27" y2="97" {...mark} />
          <line x1="38" y1="91" x2="38" y2="99" {...mark} />
          <line x1="49" y1="91" x2="49" y2="97" {...mark} />
          <line x1="60" y1="91" x2="60" y2="100" {...mark} />
          <line x1="71" y1="91" x2="71" y2="97" {...mark} />
          <line x1="82" y1="91" x2="82" y2="99" {...mark} />
          <line x1="93" y1="91" x2="93" y2="97" {...mark} />
        </svg>
      );

    case 'costing-sheet':
      return (
        <svg viewBox="0 0 120 120" className={cn('h-24 w-24', className)} aria-hidden="true">
          {/* Fabric marker lay diagram + roll width arrows */}
          <rect x="14" y="24" width="92" height="54" {...cut} />
          <rect x="20" y="30" width="38" height="20" {...seam} />
          <rect x="62" y="30" width="38" height="20" {...seam} />
          <rect x="20" y="54" width="50" height="18" {...seam} />
          <rect x="74" y="54" width="26" height="18" {...seam} />
          {/* Width arrow below */}
          <line x1="14" y1="93" x2="106" y2="93" {...cut} />
          <polyline points="20,89 14,93 20,97" {...cut} />
          <polyline points="100,89 106,93 100,97" {...cut} />
        </svg>
      );
  }
}
