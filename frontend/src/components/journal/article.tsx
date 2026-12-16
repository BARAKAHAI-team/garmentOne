import Link from 'next/link';
import { MessageCircle } from 'lucide-react';
import type { Article } from '@/types/journal';
import { Body } from './body';
import { Picture } from './picture';
import { dateText } from '@/lib/format';
import Share from './share';

export default function ArticleView({ story, preview = false }: { story: Article; preview?: boolean }) {
  return (
    <article className="article">
      <header className="reader-head">
        <div className="kicker">
          {story.kind === 'blog' ? 'Blog' : 'Industry news'}
          {story.category && (
            <>
              <span className="dot" />
              {story.category.name}
            </>
          )}
        </div>
        <h1>{story.title}</h1>
        <p className="dek">{story.excerpt}</p>
        <div className="byline">
          <div>
            <b>{story.author}</b>
            <p>
              {story.publish_at ? dateText(story.publish_at) : 'Draft'} <span>·</span> {story.minutes} min
              read
            </p>
          </div>
          {!preview && (
            <div className="flex items-center gap-4">
              <a
                href="#comments"
                aria-label={'Go to comments (' + story.comment_count + ')'}
                className="flex items-center gap-1 text-sm"
              >
                <MessageCircle size={17} />
                {story.comment_count}
              </a>
              <Share title={story.title} />
            </div>
          )}
        </div>
      </header>
      {story.cover_url && (
        <figure className="reader-hero">
          <Picture
            eager
            src={story.cover_url}
            alt={story.cover_alt}
            focus={story.cover_focus}
            sizes="(max-width: 1060px) 100vw, 1060px"
          />
          {story.cover_caption && <figcaption>{story.cover_caption}</figcaption>}
        </figure>
      )}
      <Body body={story.body} />
      {!preview && (
        <nav className="reader-tags" aria-label="Article topics">
          {story.category && (
            <Link href={'/journal?category=' + story.category.slug}>{story.category.name}</Link>
          )}
          {story.tags.map((tag) => (
            <Link key={tag.id} href={'/journal?tag=' + tag.slug}>
              #{tag.name}
            </Link>
          ))}
        </nav>
      )}
    </article>
  );
}
