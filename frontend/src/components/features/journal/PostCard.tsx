import Link from 'next/link';
import { Card } from '@/components/ui/Card';
import { ProductImage } from '@/components/ui/ProductImage';
import { formatDate } from '@/lib/format';
import type { Post } from '@/types';

export function PostCard({ post }: { post: Post }) {
  const href = `/journal/${post.slug}`;

  return (
    <Card interactive className="group flex h-full flex-col">
      <Link
        href={href}
        className="block border-b border-line focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-gold"
      >
        <ProductImage
          src={post.image}
          alt={post.title}
          type={post.illustration}
          aspectRatio="4/3"
        />
      </Link>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-center justify-between gap-2 text-[13px] text-muted">
          <span className="font-medium text-gold-text">{post.category}</span>
          <time dateTime={post.publishedAt} className="tabular-nums">
            {formatDate(post.publishedAt)}
          </time>
        </div>

        <h3 className="mt-2 text-[18px] font-semibold leading-snug text-ink">
          <Link
            href={href}
            className="transition-colors duration-150 hover:text-gold-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
          >
            {post.title}
          </Link>
        </h3>

        <p className="mt-2 flex-1 text-[14px] leading-relaxed text-muted">{post.excerpt}</p>

        <div className="mt-4 flex items-center justify-between border-t border-line pt-3">
          <span className="text-[13px] text-muted">{post.author}</span>
          <Link
            href={href}
            className="text-[14px] font-medium text-gold-text underline underline-offset-4 transition-colors duration-150 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
          >
            Read article
          </Link>
        </div>
      </div>
    </Card>
  );
}
