import { cn } from '@/lib/cn';
import type { GarmentIllustrationType, Pattern } from '@/types';

/**
 * Garment block line drawings drafted in the same technical language as the hero:
 * 1.5px cutting line in currentColor, dashed seam allowance, single vertical grainline.
 */
export function PatternBlockDrawing({
  type,
  className,
}: {
  type: GarmentIllustrationType;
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
    opacity: 0.65,
    fill: 'none',
    vectorEffect: 'non-scaling-stroke' as const,
  };

  switch (type) {
    case 'shirt':
      return (
        <svg viewBox="0 0 120 120" className={cn('h-16 w-16', className)} aria-hidden="true">
          {/* Shirt front cutting piece */}
          <path d="M26 24 C34 24 41 18 42 11 L78 21 C72 39 80 55 94 57 L91 84 L94 106 C76 109 46 108 26 108 Z" {...seam} />
          <path d="M31 28 C38 28 45 22 46 16 L75 24 C69 40 76 54 89 56 L86 83 L89 102 C73 105 48 104 31 104 Z" {...cut} />
          {/* Placket line + pocket */}
          <line x1="36" y1="28" x2="36" y2="104" {...mark} />
          <path d="M56 49 H72 V66 L64 70 L56 66 Z" {...mark} />
          {/* Vertical grainline */}
          <line x1="48" y1="38" x2="48" y2="90" {...mark} />
          <polyline points="45,43 48,38 51,43" {...mark} />
          <polyline points="45,85 48,90 51,85" {...mark} />
        </svg>
      );

    case 'kurta':
      return (
        <svg viewBox="0 0 120 120" className={cn('h-16 w-16', className)} aria-hidden="true">
          {/* Kurta front half-block */}
          <path d="M28 24 C36 24 43 16 44 10 L76 19 C70 36 77 51 90 53 L95 109 H28 Z" {...seam} />
          <path d="M33 28 C40 28 47 20 48 14 L73 22 C68 38 74 51 85 53 L90 105 H33 Z" {...cut} />
          {/* Neckline notch & bust dart */}
          <line x1="33" y1="44" x2="40" y2="44" {...mark} />
          <path d="M86 64 L66 60 L85 57" {...mark} />
          {/* Grainline */}
          <line x1="52" y1="36" x2="52" y2="94" {...mark} />
          <polyline points="49,41 52,36 55,41" {...mark} />
          <polyline points="49,89 52,94 55,89" {...mark} />
        </svg>
      );

    case 'kids':
      return (
        <svg viewBox="0 0 120 120" className={cn('h-16 w-16', className)} aria-hidden="true">
          {/* Romper / children's bodice piece */}
          <path d="M30 22 C42 29 78 29 90 22 L106 34 L98 51 L86 47 L86 82 L71 102 H49 L34 82 L34 47 L22 51 L14 34 Z" {...seam} />
          <path d="M34 25 C45 31 75 31 86 25 L100 35 L94 47 L82 44 L82 80 L69 97 H51 L38 80 L38 44 L26 47 L20 35 Z" {...cut} />
          {/* Snap marks + grainline */}
          <circle cx="53" cy="91" r="1.4" fill="currentColor" />
          <circle cx="60" cy="91" r="1.4" fill="currentColor" />
          <circle cx="67" cy="91" r="1.4" fill="currentColor" />
          <line x1="60" y1="40" x2="60" y2="82" {...mark} />
          <polyline points="57,45 60,40 63,45" {...mark} />
          <polyline points="57,77 60,82 63,77" {...mark} />
        </svg>
      );

    case 'activewear':
    case 'tshirt':
      return (
        <svg viewBox="0 0 120 120" className={cn('h-16 w-16', className)} aria-hidden="true">
          {/* Knit tee / activewear raglan block */}
          <path d="M35 16 C45 24 75 24 85 16 L104 31 L96 52 L84 48 L84 105 H36 L36 48 L24 52 L16 31 Z" {...seam} />
          <path d="M39 20 C48 27 72 27 81 20 L98 33 L92 48 L80 44 L80 100 H40 L40 44 L28 48 L22 33 Z" {...cut} />
          {/* Raglan seam lines */}
          <line x1="44" y1="22" x2="40" y2="44" {...mark} />
          <line x1="76" y1="22" x2="80" y2="44" {...mark} />
          {/* Grainline */}
          <line x1="60" y1="38" x2="60" y2="88" {...mark} />
          <polyline points="57,43 60,38 63,43" {...mark} />
          <polyline points="57,83 60,88 63,83" {...mark} />
        </svg>
      );

    case 'trousers':
      return (
        <svg viewBox="0 0 120 120" className={cn('h-16 w-16', className)} aria-hidden="true">
          {/* Trouser front leg piece */}
          <path d="M35 14 H82 L88 45 C78 52 75 59 73 106 H41 L35 45 Z" {...seam} />
          <path d="M39 18 H78 L83 45 C74 51 71 58 69 102 H45 L39 45 Z" {...cut} />
          {/* Crease / grainline + fly mark */}
          <line x1="76" y1="18" x2="76" y2="38" {...mark} />
          <line x1="58" y1="30" x2="58" y2="92" {...mark} />
          <polyline points="55,35 58,30 61,35" {...mark} />
          <polyline points="55,87 58,92 61,87" {...mark} />
        </svg>
      );
  }
}

export function PatternSheetPreview({
  pattern,
  className,
}: {
  pattern: Pattern;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'relative flex aspect-[4/5] w-full flex-col justify-between border-b border-line bg-cream p-5',
        className
      )}
    >
      {/* A4 paper sheet frame */}
      <div className="flex flex-1 flex-col justify-between border border-line bg-paper p-4">
        <div className="flex items-start justify-between gap-2 text-[12px] text-muted tabular-nums">
          <span>{pattern.formats.join(', ')}</span>
          <span>1:1</span>
        </div>

        <div className="my-auto flex items-center justify-center py-3 text-ink">
          <PatternBlockDrawing type={pattern.illustration} className="h-36 w-36" />
        </div>

        <div className="border-t border-line pt-2.5 text-[12px] text-muted tabular-nums">
          {pattern.sizesCovered.split('(')[0].trim()}
        </div>
      </div>
    </div>
  );
}
