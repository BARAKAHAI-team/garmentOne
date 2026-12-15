'use client';

import { useEffect, useState } from 'react';
import { Pencil, Plus, Trash2, Upload } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { ProductImage } from '@/components/ui/ProductImage';
import { Select } from '@/components/ui/Select';
import { Skeleton } from '@/components/ui/Skeleton';
import { EmptyState, ErrorState } from '@/components/ui/StateViews';
import { Textarea } from '@/components/ui/Textarea';
import { useToast } from '@/context/ToastProvider';
import {
  adminDeletePost,
  adminGetPosts,
  adminSavePost,
  slugify,
  uploadPublicAsset,
  type AdminPostRow,
} from '@/lib/supabase/adminData';
import { formatDate } from '@/lib/format';
import type { GarmentIllustrationType, Post, PostCategory } from '@/types';

const CATEGORY_OPTIONS: Array<{ value: PostCategory; label: string }> = [
  { value: 'Market Watch', label: 'Market Watch' },
  { value: 'Pattern Room', label: 'Pattern Room' },
  { value: 'Production', label: 'Production' },
  { value: 'Sourcing', label: 'Sourcing' },
];

const ILLUSTRATION_OPTIONS = [
  { value: 'shirt', label: 'Shirt' },
  { value: 'kurta', label: 'Kurta' },
  { value: 'tshirt', label: 'T-Shirt' },
  { value: 'activewear', label: 'Activewear' },
];

function serializeBody(body: Post['body']): string {
  return body
    .map((block) => {
      if (block.type === 'heading') return `## ${block.text}`;
      if (block.type === 'list') return block.items.map((item) => `- ${item}`).join('\n');
      if (block.type === 'quote') {
        return `> ${block.text}${block.attribution ? ` — ${block.attribution}` : ''}`;
      }
      return block.text;
    })
    .join('\n\n');
}

function parseBody(raw: string): Post['body'] {
  const chunks = raw
    .split(/\n\s*\n/)
    .map((c) => c.trim())
    .filter(Boolean);

  return chunks.map((chunk) => {
    if (chunk.startsWith('## ')) {
      return { type: 'heading', text: chunk.slice(3).trim() };
    }
    if (chunk.startsWith('> ')) {
      const content = chunk.slice(2).trim();
      const [quoteText, attribution] = content.split(' — ');
      return {
        type: 'quote',
        text: quoteText.trim(),
        ...(attribution ? { attribution: attribution.trim() } : {}),
      };
    }
    const lines = chunk.split('\n').map((l) => l.trim());
    if (lines.every((l) => l.startsWith('- '))) {
      return { type: 'list', items: lines.map((l) => l.slice(2).trim()).filter(Boolean) };
    }
    return { type: 'paragraph', text: chunk };
  });
}

export default function AdminJournalPage() {
  const { showToast } = useToast();

  const [posts, setPosts] = useState<AdminPostRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<AdminPostRow | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);

  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [category, setCategory] = useState<PostCategory>('Production');
  const [author, setAuthor] = useState('Garments One Editorial');
  const [readTimeMinutes, setReadTimeMinutes] = useState('4');
  const [publishedAt, setPublishedAt] = useState(new Date().toISOString().slice(0, 10));
  const [illustration, setIllustration] = useState<GarmentIllustrationType>('shirt');
  const [featured, setFeatured] = useState(false);
  const [published, setPublished] = useState(true);
  const [excerpt, setExcerpt] = useState('');
  const [bodyText, setBodyText] = useState('');
  const [imageUrl, setImageUrl] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const list = await adminGetPosts();
        if (!cancelled) setPosts(list);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Could not load articles.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  const openNew = () => {
    setEditing(null);
    setTitle('');
    setSlug('');
    setCategory('Production');
    setAuthor('Garments One Editorial');
    setReadTimeMinutes('4');
    setPublishedAt(new Date().toISOString().slice(0, 10));
    setIllustration('shirt');
    setFeatured(false);
    setPublished(true);
    setExcerpt('');
    setBodyText(
      'Write your opening paragraph here.\n\n## Key takeaways\n\n- First production point\n- Second pattern-room note'
    );
    setImageUrl(null);
    setModalOpen(true);
  };

  const openEdit = (post: AdminPostRow) => {
    setEditing(post);
    setTitle(post.title);
    setSlug(post.slug);
    setCategory(post.category);
    setAuthor(post.author);
    setReadTimeMinutes(String(post.readTimeMinutes));
    setPublishedAt(post.publishedAt.slice(0, 10));
    setIllustration(post.illustration);
    setFeatured(Boolean(post.featured));
    setPublished(post.published);
    setExcerpt(post.excerpt);
    setBodyText(serializeBody(post.body));
    setImageUrl(post.image);
    setModalOpen(true);
  };

  const handleImageUpload = async (file: File | undefined) => {
    if (!file) return;
    setUploadingImage(true);
    try {
      const url = await uploadPublicAsset(file, 'posts', slug || slugify(title));
      setImageUrl(url);
      showToast('Cover image uploaded.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploadingImage(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanSlug = (slug || slugify(title)).trim();
    if (!title.trim() || !cleanSlug) {
      showToast('Article title and slug are required.');
      return;
    }

    setSaving(true);
    try {
      await adminSavePost({
        id: editing?.id,
        title: title.trim(),
        slug: cleanSlug,
        category,
        author: author.trim() || 'Garments One',
        readTimeMinutes: Math.max(1, Number(readTimeMinutes) || 4),
        publishedAt,
        illustration,
        featured,
        published,
        excerpt: excerpt.trim(),
        imageUrl,
        body: parseBody(bodyText),
      });
      showToast(editing ? 'Article updated.' : 'Article published.');
      setModalOpen(false);
      setReloadKey((k) => k + 1);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not save article.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (post: AdminPostRow) => {
    if (!window.confirm(`Delete "${post.title}"?`)) return;
    try {
      await adminDeletePost(post.id);
      setPosts((prev) => prev.filter((item) => item.id !== post.id));
      showToast('Article deleted.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not delete article.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-black tracking-[-0.02em] text-ink">
            News &amp; Industry Blogs
          </h1>
          <p className="mt-1 text-[14px] text-muted">
            Publish production notes, sourcing articles and pattern-room guides.
          </p>
        </div>
        <Button variant="primary" size="sm" onClick={openNew}>
          <Plus className="h-4 w-4" strokeWidth={1.8} aria-hidden="true" />
          New article
        </Button>
      </div>

      {error ? (
        <ErrorState message={error} onRetry={() => setReloadKey((k) => k + 1)} />
      ) : loading ? (
        <div className="space-y-3">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      ) : posts.length === 0 ? (
        <EmptyState
          title="No journal articles yet"
          description="Write a new article or import starter data from Admin Overview."
          actionLabel="Write article"
          onAction={openNew}
        />
      ) : (
        <div className="divide-y divide-line rounded-[6px] border border-line bg-white shadow-[var(--shadow-card)]">
          {posts.map((post) => (
            <div
              key={post.id}
              className="flex flex-col justify-between gap-4 p-4 sm:flex-row sm:items-center"
            >
              <div className="flex items-center gap-4">
                <div className="w-20 shrink-0 overflow-hidden rounded-[4px] border border-line">
                  <ProductImage src={post.image} alt={post.title} type={post.illustration} />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-[15px] font-extrabold text-ink">{post.title}</h2>
                    <Badge variant={post.published ? 'success' : 'outline'}>
                      {post.published ? 'Published' : 'Draft'}
                    </Badge>
                  </div>
                  <p className="mt-0.5 text-[13px] text-muted">
                    {post.category} · {formatDate(post.publishedAt)} · {post.author}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <Button variant="secondary" size="sm" onClick={() => openEdit(post)}>
                  <Pencil className="h-3.5 w-3.5" strokeWidth={1.7} aria-hidden="true" />
                  Edit
                </Button>
                <Button variant="danger-text" size="sm" onClick={() => handleDelete(post)}>
                  <Trash2 className="h-3.5 w-3.5" strokeWidth={1.7} aria-hidden="true" />
                  Delete
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        onOpenChange={setModalOpen}
        title={editing ? `Edit: ${editing.title}` : 'Publish new article'}
        maxWidthClassName="max-w-[740px]"
      >
        <form onSubmit={handleSave} className="space-y-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="Article title *"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (!editing) setSlug(slugify(e.target.value));
              }}
              required
            />
            <Input
              label="URL slug *"
              value={slug}
              onChange={(e) => setSlug(slugify(e.target.value))}
              required
            />
            <Select
              label="Category"
              value={category}
              onChange={(e) => setCategory(e.target.value as PostCategory)}
              options={CATEGORY_OPTIONS}
            />
            <Input
              label="Author"
              value={author}
              onChange={(e) => setAuthor(e.target.value)}
            />
            <Input
              label="Publish date"
              type="date"
              value={publishedAt}
              onChange={(e) => setPublishedAt(e.target.value)}
            />
            <Input
              label="Read time (minutes)"
              type="number"
              min={1}
              value={readTimeMinutes}
              onChange={(e) => setReadTimeMinutes(e.target.value)}
            />
            <Select
              label="Fallback illustration"
              value={illustration}
              onChange={(e) => setIllustration(e.target.value as GarmentIllustrationType)}
              options={ILLUSTRATION_OPTIONS}
            />
            <div className="flex flex-col justify-end gap-2 pb-1">
              <label className="flex cursor-pointer items-center gap-2 text-[14px] font-bold text-ink">
                <input
                  type="checkbox"
                  checked={published}
                  onChange={(e) => setPublished(e.target.checked)}
                  className="h-4 w-4 accent-ink"
                />
                Published
              </label>
              <label className="flex cursor-pointer items-center gap-2 text-[14px] font-bold text-ink">
                <input
                  type="checkbox"
                  checked={featured}
                  onChange={(e) => setFeatured(e.target.checked)}
                  className="h-4 w-4 accent-ink"
                />
                Featured story
              </label>
            </div>
          </div>

          <div className="rounded-[6px] border border-line bg-cream p-4">
            <p className="mb-2 text-[13px] font-bold text-ink">Cover image (public-assets)</p>
            <div className="flex flex-wrap items-center gap-4">
              <div className="w-28 overflow-hidden rounded-[4px] border border-line bg-white">
                <ProductImage src={imageUrl} alt={title || 'Preview'} type={illustration} />
              </div>
              <div className="flex-1 space-y-2">
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-[4px] border border-input-border bg-white px-3 py-2 text-[13px] font-bold text-ink hover:border-ink">
                  <Upload className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
                  <span>{uploadingImage ? 'Uploading...' : 'Upload cover'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="sr-only"
                    onChange={(e) => handleImageUpload(e.target.files?.[0])}
                  />
                </label>
                <Input
                  placeholder="Or paste image URL (e.g. /images/cat-mens.jpg)"
                  value={imageUrl ?? ''}
                  onChange={(e) => setImageUrl(e.target.value || null)}
                />
              </div>
            </div>
          </div>

          <Textarea
            label="Summary / excerpt *"
            value={excerpt}
            onChange={(e) => setExcerpt(e.target.value)}
            required
          />

          <Textarea
            label="Article body"
            helperText="Separate blocks with a blank line. Prefix with '## ' for headings, '- ' for bullet lists, or '> ' for quotes."
            className="min-h-[220px] font-mono text-[13px]"
            value={bodyText}
            onChange={(e) => setBodyText(e.target.value)}
          />

          <div className="flex justify-end gap-3 border-t border-line pt-4">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={saving}>
              {saving ? 'Saving...' : editing ? 'Save article' : 'Publish article'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
