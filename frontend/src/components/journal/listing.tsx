import Link from 'next/link';
import { Search, X } from 'lucide-react';
import { api, query } from '@/lib/api';
import { Cards, Feature } from './cards';
import { MarketWidget } from './rates';
import { Pager, Unavailable } from '@/components/ui/feedback';
import type { Story, List, Rate, Topics } from '@/types/journal';

export type Params = Record<string, string | string[] | undefined>;
const clean = (v: Params[string]) =>
  typeof v === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(v) && v.length <= 120 ? v : '';
export default async function Listing({ params }: { params: Params }) {
  const page = Math.max(1, Math.min(100000, Math.floor(Number(params.page) || 1)));
  const q = typeof params.q === 'string' ? params.q.trim().slice(0, 100) : '';
  const category = clean(params.category),
    tag = clean(params.tag);
  const kind = ['news', 'blog'].includes(String(params.kind)) ? clean(params.kind) : '';
  const filter = { kind, category, tag, q };
  const href = (change: Record<string, string | number>) => '/journal' + query({ ...filter, ...change });
  const filtered = !!(q || category || tag || kind);
  const useLead = !filtered && page === 1;
  const limit = 9;
  const [posts, topics, rates] = await Promise.all([
    api<List<Story>>('/posts' + query({ ...filter, page, limit })).catch(() => null),
    api<Topics>('/blog-topics').catch(() => null),
    api<Rate[]>('/market-rates').catch(() => []),
  ]);
  if (!posts)
    return (
      <div className="shell">
        <Unavailable />
      </div>
    );
  const lead = useLead ? posts.items[0] : null;
  const items = lead ? posts.items.slice(1) : posts.items;
  const tagName = topics?.tags.find((t) => t.slug === tag)?.name || tag;
  return (
    <div className="shell listing">
      <div className="title-row">
        <h1>
          {kind === 'news' ? 'Industry News' : kind === 'blog' ? 'The Blog' : 'Industry Journal'}
          <i>.</i>
        </h1>
        <form className="searchbar" role="search" method="get" action="/journal" key={q}>
          <button type="submit" aria-label="Search">
            <Search size={18} />
          </button>
          <input
            aria-label="Search articles"
            type="search"
            name="q"
            placeholder="Search articles…"
            maxLength={100}
            defaultValue={q}
          />
          {Object.entries({ kind, category, tag }).map(
            ([key, value]) => value && <input key={key} type="hidden" name={key} value={value} />,
          )}
        </form>
      </div>
      <nav className="journal-sections" aria-label="Journal sections">
        <Link href={href({ kind: '' })} aria-current={!kind ? 'page' : undefined}>
          All stories
        </Link>
        <Link href={href({ kind: 'blog' })} aria-current={kind === 'blog' ? 'page' : undefined}>
          Blog
        </Link>
        <Link href={href({ kind: 'news' })} aria-current={kind === 'news' ? 'page' : undefined}>
          Industry news
        </Link>
        <Link href="/market-rates">Market rates</Link>
      </nav>
      {lead && <Feature story={lead} />}
      <section className="stories-section" id="stories">
        <div className="stories-top">
          <h2>{q ? 'Search results' : filtered || page > 1 ? 'Articles' : 'Latest stories'}</h2>
          <nav className="filters" aria-label="Categories">
            <Link href={href({ category: '' })} aria-current={!category ? 'page' : undefined}>
              All topics
            </Link>
            {topics?.categories.map((c) => (
              <Link
                key={c.id}
                href={href({ category: c.slug })}
                aria-current={category === c.slug ? 'page' : undefined}
              >
                {c.name}
              </Link>
            ))}
          </nav>
        </div>
        {(q || tag || category) && (
          <div className="active-filters">
            <span>
              {posts.total} {posts.total === 1 ? 'article' : 'articles'}
              {q ? ' for “' + q + '”' : ''}
              {tag ? ' tagged #' + tagName : ''}
            </span>
            <Link className="text-link" href={'/journal' + query({ kind })}>
              Clear filters <X size={14} />
            </Link>
          </div>
        )}
        {items.length > 0 ? (
          <Cards stories={items} />
        ) : (
          !lead && (
            <div className="empty">
              <h3>{filtered || page > 1 ? 'No matching articles' : 'No articles published yet'}</h3>
              <p>
                {filtered || page > 1
                  ? 'Try another search or browse all stories.'
                  : 'New stories will appear here when they’re published.'}
              </p>
              {(filtered || page > 1) && (
                <Link className="text-link" href="/journal">
                  Browse all stories
                </Link>
              )}
            </div>
          )
        )}
        <Pager page={page} total={posts.total} limit={limit} href={(p) => href({ page: p }) + '#stories'} />
      </section>
      <MarketWidget rates={rates} />
    </div>
  );
}
