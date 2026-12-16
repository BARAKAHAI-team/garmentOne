'use client';
import Guard from '@/components/admin/guard';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { Plus, Trash2, SquarePen, ExternalLink, Star, Search } from 'lucide-react';
import { useAdmin, useChange } from '@/components/admin/data';
import { Alert, Loading, Pager } from '@/components/ui/feedback';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Cover } from '@/components/journal/picture';
import { dateText } from '@/lib/format';
import { query } from '@/lib/api';
import type { List, Story } from '@/types/journal';

function Posts() {
  const params = useSearchParams();
  const [status, setStatus] = useState('');
  const [kind, setKind] = useState('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const limit = 12;
  const { data, error, isPending } = useAdmin<List<Story>>(
    '/posts' + query({ status, kind, q, page, limit }),
  );
  const change = useChange();
  function remove(story: Story) {
    if (!confirm('Delete “' + story.title + '” and all its comments? This cannot be undone.')) return;
    change.mutate(
      { path: '/posts/' + story.id, method: 'DELETE', data: { version: story.version } },
      {
        onSuccess: () => {
          if (data?.items.length === 1 && page > 1) setPage(page - 1);
        },
      },
    );
  }
  return (
    <>
      <div className="toolhead">
        <h1>Articles</h1>
        <Button asChild>
          <Link href="/admin/journal/new">
            <Plus /> New article
          </Link>
        </Button>
      </div>
      {params.has('saved') && (
        <p className="notice mb-5" role="status">
          Article saved.
        </p>
      )}
      <div className="tools">
        <form
          className="flex gap-2 flex-1"
          onSubmit={(e) => {
            e.preventDefault();
            setQ(String(new FormData(e.currentTarget).get('search') ?? '').trim());
            setPage(1);
          }}
        >
          <Input
            name="search"
            type="search"
            aria-label="Search articles"
            placeholder="Search articles…"
            maxLength={100}
            onChange={(e) => {
              if (!e.target.value) {
                setQ('');
                setPage(1);
              }
            }}
          />
          <Button type="submit" variant="outline" aria-label="Search">
            <Search />
          </Button>
        </form>
        <select
          className="control"
          aria-label="Article type"
          value={kind}
          onChange={(e) => {
            setKind(e.target.value);
            setPage(1);
          }}
        >
          <option value="">All types</option>
          <option value="blog">Blog</option>
          <option value="news">Industry news</option>
        </select>
        <select
          className="control"
          aria-label="Publication status"
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setPage(1);
          }}
        >
          <option value="">All statuses</option>
          <option value="draft">Draft</option>
          <option value="scheduled">Scheduled</option>
          <option value="published">Published</option>
        </select>
      </div>
      <Alert message={change.error?.message || error?.message} />
      {isPending ? (
        <Loading />
      ) : (
        data && (
          <>
            {!data.total && <div className="empty">No articles found. Use New article to get started.</div>}
            {data.items.map((story) => (
              <div className="post-row" key={story.id}>
                <Cover story={story} />
                <div className="post-title">
                  <Link href={'/admin/journal/' + story.id}>{story.title}</Link>
                  <small>
                    {story.kind === 'blog' ? 'Blog' : 'Industry news'} ·{' '}
                    {story.category?.name || 'No category'} · {story.comment_count} approved comments
                  </small>
                </div>
                <div className="post-state">
                  <div className="flex items-center gap-2">
                    <span className={'status ' + story.status}>{story.status}</span>
                    {story.featured && <Star size={15} fill="#efbf40" aria-label="Featured" />}
                  </div>
                  <small>{dateText(story.publish_at || story.updated_at, true)} IST</small>
                </div>
                <div className="actions">
                  {story.status === 'published' && (
                    <Button asChild size="icon" variant="ghost">
                      <Link
                        href={'/journal/' + story.slug}
                        title="View article"
                        aria-label={'View ' + story.title}
                      >
                        <ExternalLink />
                      </Link>
                    </Button>
                  )}
                  <Button asChild size="sm" variant="outline">
                    <Link href={'/admin/journal/' + story.id}>
                      <SquarePen /> Edit
                    </Link>
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="danger"
                    title="Delete article"
                    aria-label={'Delete ' + story.title}
                    onClick={() => remove(story)}
                    disabled={change.isPending}
                  >
                    <Trash2 />
                  </Button>
                </div>
              </div>
            ))}
            <Pager total={data.total} page={page} limit={limit} onPage={setPage} />
          </>
        )
      )}
    </>
  );
}

export default function Page() {
  return (
    <Guard>
      <Posts />
    </Guard>
  );
}
