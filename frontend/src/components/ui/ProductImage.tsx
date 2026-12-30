import Image from 'next/image';
import { PatternBlockDrawing } from '@/components/graphics/PatternBlockDrawing';
import { isCloudinaryUrl, optimizeCloudinaryUrl } from '@/lib/cloudinaryUrl';
import { cn } from '@/lib/cn';
import type { GarmentIllustrationType } from '@/types';

interface ProductImageProps {
  src?: string | null;
  alt: string;
  type: GarmentIllustrationType;
  className?: string;
  sizes?: string;
  priority?: boolean;
  aspectRatio?: '4/3' | '4/5';
  fit?: 'contain' | 'cover';
}

export function ProductImage({
  src,
  alt,
  type,
  className,
  sizes = '(max-width: 768px) 100vw, 33vw',
  priority = false,
  aspectRatio = '4/3',
  fit = 'contain',
}: ProductImageProps) {
  const ratioClass = aspectRatio === '4/5' ? 'aspect-[4/5]' : 'aspect-[4/3]';

  if (src) {
    const cloudinary = isCloudinaryUrl(src);
    const resolvedSrc = cloudinary
      ? optimizeCloudinaryUrl(src, priority ? 1200 : 800)
      : src;
    return (
      <div
        className={cn(
          'relative w-full overflow-hidden rounded-none bg-paper',
          ratioClass,
          className
        )}
      >
        <Image
          src={resolvedSrc}
          alt={alt}
          fill
          sizes={sizes}
          priority={priority}
          unoptimized={cloudinary}
          className={cn(
            'transition-transform duration-300 ease-out group-hover:scale-[1.02]',
            fit === 'contain' ? 'object-contain p-2' : 'object-cover'
          )}
        />
      </div>
    );
  }

  return (
    <div
      className={cn(
        'relative flex w-full items-center justify-center overflow-hidden rounded-none bg-placeholder text-ink',
        ratioClass,
        className
      )}
    >
      <PatternBlockDrawing
        type={type}
        className="h-28 w-28 transition-transform duration-300 ease-out group-hover:scale-105"
      />
    </div>
  );
}
