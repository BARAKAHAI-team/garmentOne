import Link from 'next/link';
import { Card } from '@/components/ui/Card';
import { JournalCover } from '@/components/graphics/JournalCover';
import { formatDate } from '@/lib/format';
import type { Post } from '@/types';

export function PostCard({ post }: { post: Post }) {
  const href = `/journal/${post.slug}`;

  return (
    <Card interactive className="flex h-full flex-col">
      <Link
        href={href}
        className="group flex h-full flex-col focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-gold"
      >
        <div className="overflow-hidden border-b border-line">
          <JournalCover
            post={post}
            className="transition-transform duration-300 ease-out group-hover:scale-[1.03]"
          />
        </div>

        <div className="flex flex-1 flex-col p-4">
          <div className="flex items-center justify-between gap-2 text-[13px] text-muted">
            <span className="font-medium text-gold-text">{post.category}</span>
            <time dateTime={post.publishedAt} className="tabular-nums">
              {formatDate(post.publishedAt)}
            </time>
          </div>

          <h3 className="mt-2 text-[18px] font-semibold leading-snug text-ink underline decoration-transparent decoration-2 underline-offset-[5px] transition-colors duration-150 group-hover:text-gold-text group-hover:decoration-gold">
            {post.title}
          </h3>

          <p className="mt-2 flex-1 text-[14px] leading-relaxed text-muted">{post.excerpt}</p>

          <div className="mt-4 flex items-center justify-between border-t border-line pt-3 text-[13px]">
            <span className="text-muted">{post.author}</span>
            <span className="font-medium text-gold-text underline-offset-4 group-hover:underline">
              Read guide
            </span>
          </div>
        </div>
      </Link>
    </Card>
  );
}
