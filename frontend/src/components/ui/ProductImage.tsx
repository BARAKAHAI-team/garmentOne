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
  cornerLabel?: string;
}

function GarmentLineDrawing({ type }: { type: GarmentIllustrationType }) {
  const outer = {
    stroke: 'currentColor',
    strokeWidth: 1.5,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
  };
  const stitch = {
    stroke: 'currentColor',
    strokeWidth: 0.9,
    strokeDasharray: '2.5 2.5',
    strokeLinecap: 'round' as const,
    fill: 'none',
    opacity: 0.65,
  };

  switch (type) {
    case 'shirt':
      return (
        <svg viewBox="0 0 160 120" className="h-28 w-36 text-ink" aria-hidden="true">
          {/* Base garment fill */}
          <path
            d="M58 18 L80 26 L102 18 L130 33 L122 57 L109 52 L109 102 L51 102 L51 52 L38 57 L30 33 Z"
            fill="var(--color-white)"
            {...outer}
          />
          {/* Collar + stand */}
          <path d="M58 18 L68 35 L80 27 L92 35 L102 18" fill="var(--color-cream-warm)" {...outer} />
          <path d="M64 16 C72 22 88 22 96 16" fill="none" {...outer} />
          {/* Centre placket + buttons */}
          <rect x="77" y="27" width="6" height="75" fill="var(--color-cream)" stroke="currentColor" strokeWidth="1" />
          <circle cx="80" cy="39" r="1.3" fill="var(--color-gold-deep)" />
          <circle cx="80" cy="54" r="1.3" fill="var(--color-gold-deep)" />
          <circle cx="80" cy="69" r="1.3" fill="var(--color-gold-deep)" />
          <circle cx="80" cy="84" r="1.3" fill="var(--color-gold-deep)" />
          {/* Pocket + topstitch */}
          <path d="M90 48 H103 V62 L96.5 65 L90 62 Z" fill="var(--color-cream-warm)" {...outer} />
          <line x1="54" y1="97" x2="106" y2="97" {...stitch} />
          <line x1="42" y1="31" x2="51" y2="52" {...stitch} />
          <line x1="118" y1="31" x2="109" y2="52" {...stitch} />
        </svg>
      );
    case 'kurta':
      return (
        <svg viewBox="0 0 160 120" className="h-28 w-36 text-ink" aria-hidden="true">
          <path
            d="M60 16 L80 24 L100 16 L126 31 L119 56 L106 51 L109 105 L51 105 L54 51 L41 56 L34 31 Z"
            fill="var(--color-white)"
            {...outer}
          />
          {/* Mandarin placket */}
          <path d="M67 18 L80 39 L93 18" fill="var(--color-gold-tint)" {...outer} />
          <rect x="78" y="38" width="4" height="22" fill="var(--color-gold-tint)" stroke="currentColor" strokeWidth="1" />
          <circle cx="80" cy="44" r="1.2" fill="var(--color-gold-deep)" />
          <circle cx="80" cy="52" r="1.2" fill="var(--color-gold-deep)" />
          {/* Side slits & hem stitch */}
          <line x1="52" y1="80" x2="52" y2="105" stroke="var(--color-gold-deep)" strokeWidth="1.4" />
          <line x1="108" y1="80" x2="108" y2="105" stroke="var(--color-gold-deep)" strokeWidth="1.4" />
          <line x1="55" y1="100" x2="105" y2="100" {...stitch} />
        </svg>
      );
    case 'trousers':
      return (
        <svg viewBox="0 0 160 120" className="h-28 w-36 text-ink" aria-hidden="true">
          <path
            d="M52 16 H108 L112 104 H85 L80 54 L75 104 H48 Z"
            fill="var(--color-white)"
            {...outer}
          />
          {/* Waistband */}
          <rect x="52" y="16" width="56" height="9" fill="var(--color-cream-warm)" {...outer} />
          <circle cx="80" cy="20.5" r="1.5" fill="var(--color-gold-deep)" />
          {/* Fly J-stitch + pleats */}
          <path d="M80 25 V44 C80 48 76 50 74 50" {...stitch} />
          <path d="M52 30 L63 43" fill="none" {...outer} />
          <path d="M108 30 L97 43" fill="none" {...outer} />
          <line x1="65" y1="25" x2="63" y2="38" stroke="var(--color-gold-deep)" strokeWidth="1.2" />
          <line x1="95" y1="25" x2="97" y2="38" stroke="var(--color-gold-deep)" strokeWidth="1.2" />
          {/* Hem turn */}
          <line x1="50" y1="98" x2="73" y2="98" {...stitch} />
          <line x1="87" y1="98" x2="110" y2="98" {...stitch} />
        </svg>
      );
    case 'tshirt':
      return (
        <svg viewBox="0 0 160 120" className="h-28 w-36 text-ink" aria-hidden="true">
          <path
            d="M59 20 C67 28 93 28 101 20 L131 33 L123 56 L107 51 L107 101 L53 101 L53 51 L37 56 L29 33 Z"
            fill="var(--color-white)"
            {...outer}
          />
          {/* Rib neckband */}
          <path d="M59 20 C67 32 93 32 101 20 C93 26 67 26 59 20 Z" fill="var(--color-gold-tint)" {...outer} />
          {/* Twin-needle coverstitch lines */}
          <line x1="54" y1="94" x2="106" y2="94" {...stitch} />
          <line x1="54" y1="97" x2="106" y2="97" {...stitch} />
          <line x1="39" y1="33" x2="53" y2="51" {...stitch} />
          <line x1="121" y1="33" x2="107" y2="51" {...stitch} />
        </svg>
      );
    case 'kids':
      return (
        <svg viewBox="0 0 160 120" className="h-28 w-36 text-ink" aria-hidden="true">
          <path
            d="M62 22 L80 28 L98 22 L122 35 L115 53 L103 49 L103 84 L90 98 H70 L57 84 L57 49 L45 53 L38 35 Z"
            fill="var(--color-white)"
            {...outer}
          />
          <path d="M62 22 C69 33 91 33 98 22" fill="var(--color-gold-tint)" {...outer} />
          {/* Wrap seam + snaps */}
          <path d="M68 29 L96 76" fill="none" stroke="var(--color-gold-deep)" strokeWidth="1.2" />
          <circle cx="74" cy="91" r="1.6" fill="var(--color-gold-deep)" />
          <circle cx="80" cy="91" r="1.6" fill="var(--color-gold-deep)" />
          <circle cx="86" cy="91" r="1.6" fill="var(--color-gold-deep)" />
        </svg>
      );
    case 'activewear':
      return (
        <svg viewBox="0 0 160 120" className="h-28 w-36 text-ink" aria-hidden="true">
          <path
            d="M56 18 H65 L68 37 C73 41 87 41 92 37 L95 18 H104 L112 54 L104 100 H56 L48 54 Z"
            fill="var(--color-white)"
            {...outer}
          />
          {/* Support band + seam panels */}
          <rect x="55" y="60" width="50" height="8" fill="var(--color-gold-tint)" stroke="currentColor" strokeWidth="1" />
          <path d="M64 42 L61 98" {...stitch} />
          <path d="M96 42 L99 98" {...stitch} />
          <line x1="57" y1="93" x2="103" y2="93" {...stitch} />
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
  cornerLabel,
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
          className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
        />
        {cornerLabel && (
          <span className="absolute left-3 top-3 rounded-[4px] border border-line bg-white/95 px-2 py-0.5 text-[11px] font-bold text-ink">
            {cornerLabel}
          </span>
        )}
      </div>
    );
  }

  return (
    <div
      className={cn(
        'relative flex aspect-[4/3] w-full items-center justify-center overflow-hidden bg-placeholder bg-drafting-grid-light',
        className
      )}
      aria-label={alt || undefined}
      role={alt ? 'img' : undefined}
    >
      {/* Subtle architectural corner ticks */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute left-3 top-3 h-2.5 w-2.5 border-l border-t border-ink/25"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute right-3 bottom-3 h-2.5 w-2.5 border-b border-r border-ink/25"
      />

      {cornerLabel && (
        <span className="absolute left-3 top-3 rounded-[4px] border border-line bg-white/95 px-2 py-0.5 text-[11px] font-bold text-ink">
          {cornerLabel}
        </span>
      )}

      <div className="transition-transform duration-200 group-hover:scale-[1.04]">
        <GarmentLineDrawing type={type} />
      </div>
    </div>
  );
}
