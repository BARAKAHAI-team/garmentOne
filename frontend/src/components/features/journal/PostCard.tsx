import Link from 'next/link';
import { Card } from '@/components/ui/Card';
import { ProductImage } from '@/components/ui/ProductImage';
import { formatDate } from '@/lib/format';
import type { Post } from '@/types';

export function PostCard({ post }: { post: Post }) {
  const href = `/journal/${post.slug}`;

  return (
    <Card interactive className="flex h-full flex-col">
      <Link
        href={href}
        className="block focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
      >
        <ProductImage src={post.image} alt={post.title} type={post.illustration} />
      </Link>

      <div className="flex flex-1 flex-col p-4">
        <p className="text-[12px] font-medium text-muted">
          {post.category} · {formatDate(post.publishedAt)}
        </p>

        <h3 className="mt-1 text-[17px] font-extrabold leading-snug text-ink">
          <Link
            href={href}
            className="transition-colors duration-150 hover:text-gold-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
          >
            {post.title}
          </Link>
        </h3>

        <p className="mt-1.5 flex-1 text-[13px] leading-relaxed text-muted">{post.excerpt}</p>

        <div className="mt-4 border-t border-line pt-3">
          <Link
            href={href}
            className="text-[13px] font-bold text-gold-text transition-colors duration-150 hover:underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
          >
            Read article
          </Link>
        </div>
      </div>
    </Card>
  );
}
