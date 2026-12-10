import Image from 'next/image';
import { cn } from '@/lib/cn';
import type { GarmentIllustrationType } from '@/types';

interface ProductImageProps {
  src?: string | null;
  alt: string;
  type: GarmentIllustrationType;
  className?: string;
  sizes?: string;
  priority?: boolean;
}

function GarmentLineDrawing({ type }: { type: GarmentIllustrationType }) {
  const strokeProps = {
    stroke: 'currentColor',
    strokeWidth: 1.25,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    fill: 'none',
  };

  switch (type) {
    case 'shirt':
      return (
        <svg viewBox="0 0 120 96" className="h-20 w-24 text-muted" aria-hidden="true">
          <path
            d="M44 16 L60 24 L76 16 L98 28 L92 48 L82 44 L82 82 L38 82 L38 44 L28 48 L22 28 Z"
            {...strokeProps}
          />
          <path d="M44 16 L52 30 L60 24 L68 30 L76 16" {...strokeProps} />
          <line x1="60" y1="24" x2="60" y2="82" {...strokeProps} />
          <rect x="66" y="42" width="10" height="11" {...strokeProps} />
        </svg>
      );
    case 'kurta':
      return (
        <svg viewBox="0 0 120 96" className="h-20 w-24 text-muted" aria-hidden="true">
          <path
            d="M46 14 L60 22 L74 14 L95 26 L90 48 L79 44 L81 84 L39 84 L41 44 L30 48 L25 26 Z"
            {...strokeProps}
          />
          <path d="M51 16 L60 34 L69 16" {...strokeProps} />
          <line x1="60" y1="34" x2="60" y2="48" {...strokeProps} />
          <line x1="40" y1="68" x2="40" y2="84" {...strokeProps} />
          <line x1="80" y1="68" x2="80" y2="84" {...strokeProps} />
        </svg>
      );
    case 'trousers':
      return (
        <svg viewBox="0 0 120 96" className="h-20 w-24 text-muted" aria-hidden="true">
          <path
            d="M38 14 L82 14 L84 84 L64 84 L60 44 L56 84 L36 84 Z"
            {...strokeProps}
          />
          <line x1="38" y1="22" x2="82" y2="22" {...strokeProps} />
          <line x1="60" y1="14" x2="60" y2="34" {...strokeProps} />
          <path d="M38 26 L46 36" {...strokeProps} />
          <path d="M82 26 L74 36" {...strokeProps} />
        </svg>
      );
    case 'tshirt':
      return (
        <svg viewBox="0 0 120 96" className="h-20 w-24 text-muted" aria-hidden="true">
          <path
            d="M45 18 C50 24 70 24 75 18 L98 28 L92 46 L80 42 L80 80 L40 80 L40 42 L28 46 L22 28 Z"
            {...strokeProps}
          />
          <path d="M45 18 C51 28 69 28 75 18" {...strokeProps} />
          <line x1="40" y1="74" x2="80" y2="74" {...strokeProps} />
        </svg>
      );
    case 'kids':
      return (
        <svg viewBox="0 0 120 96" className="h-20 w-24 text-muted" aria-hidden="true">
          <path
            d="M46 20 L60 26 L74 20 L92 30 L87 44 L77 41 L77 68 L67 78 L53 78 L43 68 L43 41 L33 44 L28 30 Z"
            {...strokeProps}
          />
          <path d="M46 20 C52 29 68 29 74 20" {...strokeProps} />
          <circle cx="56" cy="73" r="1.2" {...strokeProps} />
          <circle cx="64" cy="73" r="1.2" {...strokeProps} />
        </svg>
      );
    case 'activewear':
      return (
        <svg viewBox="0 0 120 96" className="h-20 w-24 text-muted" aria-hidden="true">
          <path
            d="M42 16 L48 16 L50 30 C54 34 66 34 70 30 L72 16 L78 16 L84 44 L78 80 L42 80 L36 44 Z"
            {...strokeProps}
          />
          <line x1="41" y1="48" x2="79" y2="48" {...strokeProps} />
          <line x1="42" y1="72" x2="78" y2="72" {...strokeProps} />
        </svg>
      );
  }
}

export function ProductImage({
  src,
  alt,
  type,
  className,
  sizes = '(max-width: 768px) 100vw, 33vw',
  priority = false,
}: ProductImageProps) {
  if (src) {
    return (
      <div className={cn('relative aspect-[4/3] w-full overflow-hidden bg-placeholder', className)}>
        <Image
          src={src}
          alt={alt}
          fill
          sizes={sizes}
          priority={priority}
          className="object-cover"
        />
      </div>
    );
  }

  return (
    <div
      className={cn(
        'flex aspect-[4/3] w-full items-center justify-center bg-placeholder',
        className
      )}
      aria-label={alt || undefined}
      role={alt ? 'img' : undefined}
    >
      <GarmentLineDrawing type={type} />
    </div>
  );
}
