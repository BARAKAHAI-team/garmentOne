'use client';
import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowLeft, Eye, ImagePlus, Plus } from 'lucide-react';
import type { JSONContent } from '@tiptap/react';
import type { Article, Topics } from '@/types/journal';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Alert, Loading } from '@/components/ui/feedback';
import { useSession } from '@/components/session';
import { slugify } from '@/lib/format';
import ArticleView from '@/components/journal/article';
import { Picture } from '@/components/journal/picture';
import { useAdmin, useChange } from './data';
import { ImagePicker } from './media';
import { Dialog } from './dialog';

const RichEditor = dynamic(() => import('./rich-editor'), { ssr: false, loading: () => <Loading /> });
const fields = z
  .object({
    title: z.string().trim().min(1, 'Add a title.').max(180),
    slug: z
      .string()
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Use a lowercase URL slug with letters, digits and hyphens.')
      .max(120),
    kind: z.enum(['blog', 'news']),
    author: z.string().trim().min(1, 'Add an author name.').max(80),
    excerpt: z.string().trim().max(360),
    category_id: z.string(),
    tag_ids: z.array(z.string()).max(12, 'Select up to 12 tags.'),
    cover_url: z.string().nullable(),
    cover_alt: z.string().trim().max(200),
    cover_caption: z.string().trim().max(300),
    cover_focus: z.enum(['top', 'center', 'bottom']),
    body: z.custom<JSONContent>(),
    status: z.enum(['draft', 'scheduled', 'published']),
    schedule: z.string(),
    featured: z.boolean(),
    comments_enabled: z.boolean(),
    seo_title: z.string().trim().max(80),
    seo_description: z.string().trim().max(180),
  })
  .superRefine((values, ctx) => {
    const issue = (key: string, message: string) => ctx.addIssue({ code: 'custom', path: [key], message });
    if (values.status !== 'draft') {
      if (!values.category_id) issue('category_id', 'Select or create a category.');
      if (!values.excerpt) issue('excerpt', 'Write a short summary before publishing.');
      if (!storyText(values.body).trim()) issue('body', 'Write the article body before publishing.');
    }
    if (values.cover_url && !values.cover_alt) issue('cover_alt', 'Add alternative text for your cover.');
    if (values.status === 'scheduled' && !(Date.parse(values.schedule + ':00+05:30') > Date.now()))
      issue('schedule', 'Choose a future date and time in IST.');
  });
type Fields = z.infer<typeof fields>;
const storyText = (node: JSONContent): string => node.text ?? node.content?.map(storyText).join(' ') ?? '';

function initial(post?: Article, author?: string | null): Fields {
  return {
    title: post?.title ?? '',
    slug: post?.slug ?? '',
    kind: post?.kind ?? 'blog',
    author: post?.author ?? author ?? 'Garments One Editorial',
    excerpt: post?.excerpt ?? '',
    category_id: post?.category_id ?? '',
    tag_ids: post?.tags.map((t) => t.id) ?? [],
    cover_url: post?.cover_url ?? null,
    cover_alt: post?.cover_alt ?? '',
    cover_caption: post?.cover_caption ?? '',
    cover_focus: post?.cover_focus ?? 'center',
    body: post?.body ?? { type: 'doc', content: [{ type: 'paragraph' }] },
    status: post?.status ?? 'draft',
    schedule: post?.publish_at
      ? new Date(Date.parse(post.publish_at) + 330 * 60000).toISOString().slice(0, 16)
      : '',
    featured: post?.featured ?? false,
    comments_enabled: post?.comments_enabled ?? true,
    seo_title: post?.seo_title ?? '',
    seo_description: post?.seo_description ?? '',
  };
}
function publishDate(values: Fields, post?: Article) {
  if (values.status === 'scheduled' && values.schedule) {
    const date = new Date(values.schedule + ':00+05:30');
    if (Number.isFinite(date.valueOf())) return date.toISOString();
  }
  if (values.status === 'published') return post?.status === 'published' ? post.publish_at : null;
  return null;
}
function NewTopic({
  type,
  done,
  close,
}: {
  type: keyof Topics;
  done: (id: string) => void;
  close: () => void;
}) {
  const add = useChange();
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const label = type === 'categories' ? 'category' : 'tag';
  return (
    <Dialog title={'New ' + label} close={close}>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          add.mutate(
            { path: '/blog-' + type, method: 'POST', data: { name, slug } },
            { onSuccess: (row) => done(row.id) },
          );
        }}
      >
        <label>
          Name
          <Input
            required
            maxLength={60}
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setSlug(slugify(e.target.value));
            }}
          />
        </label>
        <label>
          Slug
          <Input
            required
            maxLength={120}
            pattern="[a-z0-9]+(-[a-z0-9]+)*"
            value={slug}
            onChange={(e) => setSlug(e.target.value)}
          />
        </label>
        <Alert message={add.error?.message} />
        <Button type="submit" disabled={add.isPending}>
          Create {label}
        </Button>
      </form>
    </Dialog>
  );
}
export function EditorForm({ post }: { post?: Article }) {
  const { profile } = useSession();
  const topics = useAdmin<Topics>('/blog-topics');
  const save = useChange();
  const [picker, setPicker] = useState(false);
  const [preview, setPreview] = useState(false);
  const [add, setAdd] = useState<keyof Topics | null>(null);
  const committed = useRef(false);
  const [defaults] = useState(() => initial(post, profile?.name));
  const form = useForm<Fields>({ resolver: zodResolver(fields), defaultValues: defaults });
  const {
    register,
    handleSubmit,
    control,
    setValue,
    formState: { errors, isDirty },
  } = form;
  const values = useWatch({ control }) as Fields;
  const dirty = { shouldDirty: true, shouldValidate: true };
  useEffect(() => {
    if (!isDirty) return;
    function leaving(e: BeforeUnloadEvent) {
      if (!committed.current) {
        e.preventDefault();
        e.returnValue = true;
      }
    }
    window.addEventListener('beforeunload', leaving);
    return () => window.removeEventListener('beforeunload', leaving);
  }, [isDirty]);
  function submit(data: Fields) {
    const { schedule, ...payload } = data;
    const publish_at = publishDate({ ...payload, schedule }, post);
    save.mutate(
      {
        method: post ? 'PUT' : 'POST',
        path: '/posts' + (post ? '/' + post.id : ''),
        data: { ...payload, category_id: payload.category_id || null, publish_at, version: post?.version },
      },
      {
        onSuccess: () => {
          committed.current = true;
          window.location.replace('/admin/journal?saved=1');
        },
      },
    );
  }
  const previewPost: Article = {
    ...values,
    id: post?.id ?? '',
    title: values.title || 'Untitled article',
    version: post?.version ?? 1,
    publish_at: publishDate(values, post),
    updated_at: post?.updated_at ?? '',
    category: topics.data?.categories.find((c) => c.id === values.category_id) ?? null,
    tags: topics.data?.tags.filter((t) => values.tag_ids.includes(t.id)) ?? [],
    related: [],
    comment_count: post?.comment_count ?? 0,
    minutes: Math.max(1, Math.ceil(storyText(values.body).trim().split(/\s+/).length / 210)),
  };
  const title = register('title');
  const saveText =
    values.status === 'published'
      ? post?.status === 'published'
        ? 'Save changes'
        : 'Publish article'
      : values.status === 'draft'
        ? post?.status === 'published'
          ? 'Unpublish to draft'
          : 'Save draft'
        : 'Schedule article';
  const problem =
    Object.values(errors)
      .map((err) => err.message)
      .filter(Boolean)
      .join(' ') || save.error?.message;
  return (
    <>
      <Link
        className="back"
        href="/admin/journal"
        onClick={(e) => {
          if (isDirty && !confirm('Discard unsaved changes?')) e.preventDefault();
        }}
      >
        <ArrowLeft size={16} /> Articles
      </Link>
      <form onSubmit={(event) => handleSubmit(submit)(event)} className="edit-form" noValidate>
        <div className="toolhead">
          <h1>{post ? 'Edit article' : 'New article'}</h1>
          <div className="actions">
            <Button variant="outline" onClick={() => setPreview(true)}>
              <Eye /> Preview
            </Button>
            <Button type="submit" disabled={save.isPending}>
              {save.isPending ? 'Saving…' : saveText}
            </Button>
          </div>
        </div>
        <Alert message={problem} />
        <div className="editor-grid">
          <div className="stack min-w-0">
            <section className="panel stack">
              <label>
                Title
                <Input
                  className="title-field"
                  maxLength={180}
                  placeholder="Article title"
                  {...title}
                  onChange={(e) => {
                    if (!post && values.slug === slugify(values.title))
                      setValue('slug', slugify(e.target.value));
                    title.onChange(e);
                  }}
                />
              </label>
              <label>
                URL slug
                <Input maxLength={120} {...register('slug')} />
                <small>/journal/{values.slug}</small>
              </label>
              <label>
                Summary
                <textarea
                  className="control"
                  rows={3}
                  maxLength={360}
                  {...register('excerpt')}
                  placeholder="Give readers a reason to open the article."
                />
              </label>
            </section>
            <section className="panel stack">
              <div className="row-title">
                <h2>Cover image</h2>
                <Button variant="outline" size="sm" onClick={() => setPicker(true)}>
                  <ImagePlus />
                  {values.cover_url ? 'Change image' : 'Add cover'}
                </Button>
              </div>
              {values.cover_url ? (
                <>
                  <div className="editor-cover">
                    <Picture src={values.cover_url} alt={values.cover_alt} focus={values.cover_focus} />
                  </div>
                  <label>
                    Alternative text
                    <Input {...register('cover_alt')} maxLength={200} />
                  </label>
                  <label>
                    Cover caption
                    <Input {...register('cover_caption')} maxLength={300} />
                  </label>
                  <label>
                    Crop focus
                    <select className="control" {...register('cover_focus')}>
                      <option value="center">Centre</option>
                      <option value="top">Top</option>
                      <option value="bottom">Bottom</option>
                    </select>
                  </label>
                  <Button
                    className="danger self-start"
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setValue('cover_url', null, dirty);
                      setValue('cover_alt', '');
                      setValue('cover_caption', '');
                    }}
                  >
                    Remove cover
                  </Button>
                </>
              ) : (
                <small>A landscape photo works best. Without a cover, the article opens with text.</small>
              )}
            </section>
            <section className="panel stack">
              <div className="row-title">
                <h2>Article body</h2>
                <small>{previewPost.minutes} min read</small>
              </div>
              <RichEditor
                value={defaults.body}
                change={(doc) => setValue('body', doc, { shouldDirty: true })}
              />
              <small>
                Place the cursor between paragraphs to add an image. Select an image to edit its size or
                caption.
              </small>
            </section>
            <details className="panel">
              <summary className="font-semibold">Search appearance (SEO)</summary>
              <div className="stack mt-5">
                <label>
                  SEO title
                  <Input maxLength={80} {...register('seo_title')} placeholder={values.title} />
                </label>
                <label>
                  SEO description
                  <textarea
                    className="control"
                    maxLength={180}
                    rows={3}
                    {...register('seo_description')}
                    placeholder={values.excerpt}
                  />
                </label>
                <small>Empty fields use the title and summary.</small>
              </div>
            </details>
          </div>
          <aside className="stack min-w-0">
            <section className="panel stack">
              <h2>Publishing</h2>
              <label>
                Type
                <select className="control" {...register('kind')}>
                  <option value="blog">Blog</option>
                  <option value="news">Industry news</option>
                </select>
              </label>
              <label>
                Author
                <Input maxLength={80} {...register('author')} />
              </label>
              <label>
                Status
                <select className="control" {...register('status')}>
                  <option value="draft">Draft</option>
                  <option value="published">Published</option>
                  <option value="scheduled">Scheduled</option>
                </select>
              </label>
              {values.status === 'scheduled' && (
                <label>
                  Publish date and time (IST)
                  <Input type="datetime-local" step="60" {...register('schedule')} />
                </label>
              )}
              <label className="check">
                <input type="checkbox" {...register('featured')} /> Feature on the journal
              </label>
              <label className="check">
                <input type="checkbox" {...register('comments_enabled')} /> Allow new comments
              </label>
            </section>
            <section className="panel stack">
              <h2>Topics</h2>
              <Alert message={topics.error?.message} />
              <label>
                Category
                <select className="control" {...register('category_id')} value={values.category_id}>
                  <option value="">Choose a category</option>
                  {topics.data?.categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>
              <Button size="sm" variant="outline" onClick={() => setAdd('categories')}>
                <Plus /> New category
              </Button>
              <div className="label">Tags</div>
              <div className="tag-options">
                {topics.data?.tags.map((t) => (
                  <label key={t.id} className="check">
                    <input
                      type="checkbox"
                      checked={values.tag_ids.includes(t.id)}
                      onChange={(e) =>
                        setValue(
                          'tag_ids',
                          e.target.checked
                            ? [...values.tag_ids, t.id]
                            : values.tag_ids.filter((id) => id !== t.id),
                          dirty,
                        )
                      }
                    />
                    {t.name}
                  </label>
                ))}
              </div>
              <Button size="sm" variant="outline" onClick={() => setAdd('tags')}>
                <Plus /> New tag
              </Button>
            </section>
          </aside>
        </div>
        <Alert message={problem} />
        <div className="actions justify-end mt-6">
          <Button variant="outline" onClick={() => setPreview(true)}>
            <Eye /> Preview
          </Button>
          <Button type="submit" disabled={save.isPending}>
            {saveText}
          </Button>
        </div>
      </form>
      {add && (
        <NewTopic
          type={add}
          close={() => setAdd(null)}
          done={(id) => {
            if (add === 'categories') setValue('category_id', id, dirty);
            else setValue('tag_ids', [...values.tag_ids, id], dirty);
            setAdd(null);
          }}
        />
      )}
      {picker && (
        <ImagePicker
          cover
          close={() => setPicker(false)}
          select={(image) => {
            setValue('cover_url', image.src, dirty);
            setValue('cover_alt', image.alt, dirty);
            setValue('cover_caption', image.title, dirty);
          }}
        />
      )}
      {preview && (
        <Dialog title="Article preview" large close={() => setPreview(false)}>
          <ArticleView story={previewPost} preview />
        </Dialog>
      )}
    </>
  );
}
