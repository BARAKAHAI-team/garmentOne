'use client';
import Guard from '@/components/admin/guard';
import { useState } from 'react';
import { Pencil, Trash2 } from 'lucide-react';
import { useAdmin, useChange } from '@/components/admin/data';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Alert, Loading } from '@/components/ui/feedback';
import { slugify } from '@/lib/format';
import type { Topic, Topics } from '@/types/journal';

function Manage({ type, rows }: { type: keyof Topics; rows: Topic[] }) {
  const label = type === 'categories' ? 'Category' : 'Tag';
  const path = '/blog-' + type;
  const blank = { id: '', name: '', slug: '' };
  const [item, setItem] = useState(blank);
  const update = useChange();
  function remove(row: Topic) {
    if (confirm('Delete “' + row.name + '”? Linked topics must first be removed from their articles.'))
      update.mutate(
        { path: path + '/' + row.id, method: 'DELETE' },
        {
          onSuccess: () => {
            if (item.id === row.id) setItem(blank);
          },
        },
      );
  }
  return (
    <section className="panel">
      <h2>{type === 'categories' ? 'Categories' : 'Tags'}</h2>
      <form
        className="stack my-5"
        onSubmit={(e) => {
          e.preventDefault();
          update.mutate(
            {
              path: path + (item.id ? '/' + item.id : ''),
              method: item.id ? 'PUT' : 'POST',
              data: { name: item.name, slug: item.slug },
            },
            { onSuccess: () => setItem(blank) },
          );
        }}
      >
        <label>
          {label} name
          <Input
            required
            maxLength={60}
            value={item.name}
            onChange={(e) =>
              setItem({
                ...item,
                name: e.target.value,
                slug: !item.id && item.slug === slugify(item.name) ? slugify(e.target.value) : item.slug,
              })
            }
          />
        </label>
        <label>
          {label} slug
          <Input
            required
            pattern="[a-z0-9]+(-[a-z0-9]+)*"
            maxLength={120}
            value={item.slug}
            onChange={(e) => setItem({ ...item, slug: e.target.value })}
          />
        </label>
        <div className="actions">
          <Button type="submit" disabled={update.isPending}>
            {item.id ? 'Save changes' : 'Add ' + label.toLowerCase()}
          </Button>
          {item.id && (
            <Button variant="outline" onClick={() => setItem(blank)}>
              Cancel
            </Button>
          )}
        </div>
        <Alert message={update.error?.message} />
      </form>
      {rows.map((row) => (
        <div key={row.id} className="topic-row">
          <div>
            <b>{row.name}</b>
            <small>{row.slug}</small>
          </div>
          <div className="actions">
            <Button
              variant="ghost"
              size="icon"
              aria-label={'Edit ' + row.name}
              onClick={() => {
                setItem(row);
                update.reset();
              }}
            >
              <Pencil />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="danger"
              disabled={update.isPending}
              aria-label={'Delete ' + row.name}
              onClick={() => remove(row)}
            >
              <Trash2 />
            </Button>
          </div>
        </div>
      ))}
    </section>
  );
}
function Taxonomy() {
  const { data, error, isPending } = useAdmin<Topics>('/blog-topics');
  return (
    <>
      <div className="toolhead">
        <h1>Categories &amp; tags</h1>
      </div>
      {isPending ? (
        <Loading />
      ) : error ? (
        <Alert message={error.message} />
      ) : (
        <div className="grid md:grid-cols-2 gap-6 items-start">
          <Manage type="categories" rows={data.categories} />
          <Manage type="tags" rows={data.tags} />
        </div>
      )}
    </>
  );
}

export default function Page() {
  return (
    <Guard>
      <Taxonomy />
    </Guard>
  );
}
