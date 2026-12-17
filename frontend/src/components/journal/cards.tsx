import Link from 'next/link';
import { ArrowUpRight, ArrowRight, Clock3, MessageCircle } from 'lucide-react';
import type { Story } from '@/types/journal';
import { Cover } from './picture';
import { dateText } from '@/lib/format';

export function Details({ story }: { story: Story }) {
  return (
    <div className="story-details">
      {story.publish_at && <time dateTime={story.publish_at}>{dateText(story.publish_at)}</time>}
      <span>
        <Clock3 />
        {story.minutes} min read
      </span>
      {story.comment_count > 0 && (
        <span>
          <MessageCircle />
          {story.comment_count}
        </span>
      )}
    </div>
  );
}
export function Feature({ story }: { story: Story }) {
  return (
    <Link href={'/journal/' + story.slug} className="lead-story group">
      <Cover story={story} eager />
      <div className="lead-copy">
        <div className="kicker">
          <span className="dash" />
          {story.featured ? 'Editor’s pick' : story.kind === 'news' ? 'Industry news' : 'Latest story'}{' '}
          <span className="dot" /> {story.category?.name}
        </div>
        <h2>{story.title}</h2>
        <p>{story.excerpt}</p>
        <Details story={story} />
        <span className="read-cta">
          Read article <ArrowRight size={18} />
        </span>
      </div>
    </Link>
  );
}
export function Cards({ stories }: { stories: Story[] }) {
  return (
    <div className="card-grid">
      {stories.map((story) => (
        <Link className="story-card group" href={'/journal/' + story.slug} key={story.id}>
          <Cover story={story} />
          <div className="kicker">
            {story.category?.name} <span className="dot" /> {story.kind === 'news' ? 'News' : 'Blog'}
          </div>
          <div className="card-heading">
            <h3>{story.title}</h3>
            <ArrowUpRight aria-hidden size={21} />
          </div>
          <p>{story.excerpt}</p>
          <Details story={story} />
        </Link>
      ))}
    </div>
  );
}
