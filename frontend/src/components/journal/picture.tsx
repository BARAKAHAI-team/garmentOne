import type { Story } from '@/types/journal';
import { cn } from '@/lib/utils';

// The Cloudinary CDN serves responsive derivatives directly, without a second optimisation hop.
export function pictureUrl(url: string, width: number) {
  return url.startsWith('https://res.cloudinary.com/')
    ? url.replace('/image/upload/', '/image/upload/f_auto,q_auto,c_limit,w_' + width + '/')
    : url;
}
export function Picture({
  src,
  alt,
  eager = false,
  focus = 'center',
  sizes = '(max-width: 740px) 100vw, 740px',
}: {
  src: string;
  alt: string;
  eager?: boolean;
  focus?: string;
  sizes?: string;
}) {
  const responsive = src.startsWith('https://res.cloudinary.com/');
  const srcSet = responsive
    ? [420, 720, 960, 1280, 1600, 2200].map((w) => pictureUrl(src, w) + ' ' + w + 'w').join(', ')
    : undefined;
  return (
    // eslint-disable-next-line @next/next/no-img-element -- Cloudinary supplies optimized srcSet variants.
    <img
      alt={alt}
      src={pictureUrl(src, 1280)}
      srcSet={srcSet}
      sizes={srcSet ? sizes : undefined}
      decoding="async"
      fetchPriority={eager ? 'high' : 'auto'}
      loading={eager ? 'eager' : 'lazy'}
      style={{ objectPosition: 'center ' + focus }}
    />
  );
}
export function Cover({
  story,
  eager = false,
  className,
}: {
  story: Story;
  eager?: boolean;
  className?: string;
}) {
  return (
    <div className={cn('cover', className)}>
      {story.cover_url ? (
        <Picture
          src={story.cover_url}
          alt={story.cover_alt}
          focus={story.cover_focus}
          eager={eager}
          sizes={
            eager
              ? '(max-width: 780px) 100vw, 720px'
              : '(max-width: 680px) 100vw, (max-width: 980px) 50vw, 410px'
          }
        />
      ) : (
        <span className="woven" aria-hidden="true">
          G<span>O</span>
        </span>
      )}
    </div>
  );
}
