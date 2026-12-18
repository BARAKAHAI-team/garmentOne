import Image from 'next/image';
import { PatternBlockDrawing } from '@/components/graphics/PatternBlockDrawing';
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
}

export function ProductImage({
  src,
  alt,
  type,
  className,
  sizes = '(max-width: 768px) 100vw, 33vw',
  priority = false,
  aspectRatio = '4/3',
}: ProductImageProps) {
  const ratioClass = aspectRatio === '4/5' ? 'aspect-[4/5]' : 'aspect-[4/3]';

  if (src) {
    return (
      <div className={cn('relative w-full overflow-hidden rounded-none bg-placeholder', ratioClass, className)}>
        <Image
          src={src}
          alt={alt}
          fill
          sizes={sizes}
          priority={priority}
          className="object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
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
