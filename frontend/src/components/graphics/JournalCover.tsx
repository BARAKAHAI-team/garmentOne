import Image from 'next/image';
import { isCloudinaryUrl, optimizeCloudinaryUrl } from '@/lib/cloudinaryUrl';
import { cn } from '@/lib/cn';
import type { Post } from '@/types';

/**
 * Renders either an article-specific cover photo (`post.coverImage`) or a unique
 * generated technical illustration in the hero's cutting-table drawing language.
 */
export function JournalCover({
  post,
  className,
  priority = false,
}: {
  post: Post;
  className?: string;
  priority?: boolean;
}) {
  const realPhoto =
    post.coverImage && !post.coverImage.startsWith('/images/cat-')
      ? post.coverImage
      : null;

  if (realPhoto) {
    const cloudinary = isCloudinaryUrl(realPhoto);
    const resolvedSrc = cloudinary
      ? optimizeCloudinaryUrl(realPhoto, priority ? 1200 : 800)
      : realPhoto;
    return (
      <div className={cn('relative aspect-[4/3] w-full overflow-hidden bg-placeholder', className)}>
        <Image
          src={resolvedSrc}
          alt={post.title}
          fill
          priority={priority}
          unoptimized={cloudinary}
          sizes="(max-width: 768px) 100vw, 50vw"
          className="object-cover"
        />
      </div>
    );
  }

  const slug = post.slug.toLowerCase();
  const variant = slug.includes('yarn')
    ? 'yarn'
    : slug.includes('master-pattern')
      ? 'armhole'
      : slug.includes('marker') || slug.includes('44-inch')
        ? 'marker'
        : slug.includes('gsm') || slug.includes('shrinkage')
          ? 'shrinkage'
          : slug.includes('tech-pack')
            ? 'techpack'
            : slug.includes('cambric') || slug.includes('poplin') || slug.includes('sourcing')
              ? 'weave'
              : post.category === 'Market Watch'
                ? 'yarn'
                : post.category === 'Pattern Room'
                  ? 'armhole'
                  : post.category === 'Sourcing'
                    ? 'weave'
                    : 'marker';

  const strokePrimary = 'var(--ink-900)';
  const strokeSecondary = 'var(--gold-deep)';
  const textColor = 'var(--text-600)';

  return (
    <div
      role="img"
      aria-label={`Technical diagram for ${post.title}`}
      className={cn(
        'relative flex aspect-[4/3] w-full items-center justify-center overflow-hidden bg-cream p-5 text-ink',
        className
      )}
    >
      <svg viewBox="0 0 320 220" className="h-full w-full" aria-hidden="true">
        {variant === 'yarn' && (
          <g fill="none" vectorEffect="non-scaling-stroke">
            {/* Conical yarn package + count gauge lines */}
            <polygon points="124,42 196,42 214,174 106,174" stroke={strokePrimary} strokeWidth="1.5" />
            <ellipse cx="160" cy="42" rx="36" ry="7" stroke={strokePrimary} strokeWidth="1.25" />
            <ellipse cx="160" cy="174" rx="54" ry="9" stroke={strokeSecondary} strokeWidth="1.25" strokeDasharray="4 3" />
            <path d="M118 76 L204 114 M114 110 L208 148 M122 52 L200 84 M110 140 L210 168" stroke={strokeSecondary} strokeWidth="1" opacity="0.7" />
            <path d="M196 42 C240 42 252 96 270 116" stroke={strokePrimary} strokeWidth="1.5" />
            <text x="26" y="198" fill={textColor} fontSize="11">30s combed cotton, Shankar-6</text>
          </g>
        )}

        {variant === 'marker' && (
          <g fill="none" vectorEffect="non-scaling-stroke">
            {/* 44-inch vs 58-inch marker lay comparison */}
            <rect x="28" y="32" width="264" height="54" stroke={strokeSecondary} strokeWidth="1.25" />
            <rect x="34" y="38" width="96" height="42" stroke={strokePrimary} strokeWidth="1.25" strokeDasharray="4 3" />
            <rect x="136" y="38" width="96" height="42" stroke={strokePrimary} strokeWidth="1.25" strokeDasharray="4 3" />
            <text x="238" y="63" fill={textColor} fontSize="10">44 in</text>

            <rect x="28" y="108" width="264" height="72" stroke={strokeSecondary} strokeWidth="1.25" />
            <rect x="34" y="114" width="84" height="28" stroke={strokePrimary} strokeWidth="1.5" />
            <rect x="122" y="114" width="84" height="28" stroke={strokePrimary} strokeWidth="1.5" />
            <rect x="210" y="114" width="76" height="28" stroke={strokePrimary} strokeWidth="1.5" />
            <rect x="34" y="146" width="112" height="28" stroke={strokePrimary} strokeWidth="1.5" />
            <rect x="150" y="146" width="98" height="28" stroke={strokePrimary} strokeWidth="1.5" />
            <text x="254" y="164" fill={textColor} fontSize="10">58 in</text>
            <text x="28" y="202" fill={textColor} fontSize="11">Marker lay efficiency comparison</text>
          </g>
        )}

        {variant === 'armhole' && (
          <g fill="none" vectorEffect="non-scaling-stroke">
            {/* Walking armhole cap & sleeve pitch notch balance */}
            <path d="M52 178 V52 L116 42 C106 106 138 144 176 146 V178" stroke={strokePrimary} strokeWidth="1.75" />
            <path d="M42 178 V44 L126 32 C116 98 146 134 186 138 V178" stroke={strokeSecondary} strokeWidth="1" strokeDasharray="4 3" />
            <path d="M188 158 C210 92 246 72 280 158" stroke={strokePrimary} strokeWidth="1.5" />
            <line x1="126" y1="96" x2="140" y2="92" stroke={strokePrimary} strokeWidth="1.5" />
            <line x1="214" y1="108" x2="224" y2="116" stroke={strokePrimary} strokeWidth="1.5" />
            <text x="52" y="200" fill={textColor} fontSize="11">Armhole pitch and seam-walk</text>
          </g>
        )}

        {variant === 'shrinkage' && (
          <g fill="none" vectorEffect="non-scaling-stroke">
            {/* 10x10 cm bench shrinkage test grid */}
            <rect x="80" y="34" width="160" height="136" stroke={strokeSecondary} strokeWidth="1.25" />
            <rect x="94" y="48" width="132" height="108" stroke={strokePrimary} strokeWidth="1.5" strokeDasharray="5 3" />
            <line x1="80" y1="102" x2="240" y2="102" stroke={strokeSecondary} strokeWidth="1" opacity="0.5" />
            <line x1="160" y1="34" x2="160" y2="170" stroke={strokeSecondary} strokeWidth="1" opacity="0.5" />
            <circle cx="94" cy="48" r="3" stroke={strokePrimary} strokeWidth="1.25" />
            <circle cx="226" cy="48" r="3" stroke={strokePrimary} strokeWidth="1.25" />
            <circle cx="94" cy="156" r="3" stroke={strokePrimary} strokeWidth="1.25" />
            <circle cx="226" cy="156" r="3" stroke={strokePrimary} strokeWidth="1.25" />
            <text x="80" y="196" fill={textColor} fontSize="11">Wash shrinkage and GSM gauge</text>
          </g>
        )}

        {variant === 'techpack' && (
          <g fill="none" vectorEffect="non-scaling-stroke">
            {/* Shirt POM callout sheet */}
            <path d="M114 44 L160 54 L206 44 L244 64 L232 96 L214 90 L214 166 H106 V90 L88 96 L76 64 Z" stroke={strokePrimary} strokeWidth="1.5" />
            <line x1="106" y1="110" x2="214" y2="110" stroke={strokeSecondary} strokeWidth="1" strokeDasharray="3 3" />
            <line x1="160" y1="54" x2="160" y2="166" stroke={strokeSecondary} strokeWidth="1" />
            <line x1="68" y1="110" x2="96" y2="110" stroke={strokePrimary} strokeWidth="1" />
            <line x1="224" y1="64" x2="262" y2="64" stroke={strokePrimary} strokeWidth="1" />
            <text x="34" y="114" fill={textColor} fontSize="10">Chest</text>
            <text x="266" y="68" fill={textColor} fontSize="10">Slope</text>
            <text x="106" y="196" fill={textColor} fontSize="11">POM measurement spec callout</text>
          </g>
        )}

        {variant === 'weave' && (
          <g fill="none" vectorEffect="non-scaling-stroke">
            {/* Plain 60x60 cambric vs 40s poplin thread intersection */}
            {[46, 74, 102, 130, 158].map((y) => (
              <line key={y} x1="48" y1={y} x2="272" y2={y} stroke={strokeSecondary} strokeWidth="1.25" />
            ))}
            {[84, 122, 160, 198, 236].map((x) => (
              <line key={x} x1={x} y1="30" x2={x} y2="174" stroke={strokePrimary} strokeWidth="1.5" />
            ))}
            <text x="48" y="198" fill={textColor} fontSize="11">60x60 cambric vs 40s poplin weave</text>
          </g>
        )}
      </svg>
    </div>
  );
}
