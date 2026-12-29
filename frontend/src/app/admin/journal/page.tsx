'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ExternalLink,
  MessageSquare,
  Pencil,
  Plus,
  ThumbsUp,
  Trash2,
  Upload,
} from 'lucide-react';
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
  adminDeleteComment,
  adminDeletePost,
  adminGetPostComments,
  adminGetPosts,
  adminSavePost,
  slugify,
  uploadPublicAsset,
  type AdminCommentRow,
  type AdminPostRow,
} from '@/lib/supabase/adminData';
import { cn } from '@/lib/cn';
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

  const [tab, setTab] = useState<'articles' | 'comments'>('articles');
  const [allComments, setAllComments] = useState<AdminCommentRow[]>([]);
  const [commentsLoading, setCommentsLoading] = useState(false);
  const [commentsError, setCommentsError] = useState<string | null>(null);
  const [commentsModalPost, setCommentsModalPost] = useState<AdminPostRow | null>(null);
  const [modalComments, setModalComments] = useState<AdminCommentRow[]>([]);
  const [modalCommentsLoading, setModalCommentsLoading] = useState(false);
  const [deletingCommentId, setDeletingCommentId] = useState<string | null>(null);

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

  const loadAllComments = useCallback(async () => {
    setCommentsLoading(true);
    setCommentsError(null);
    try {
      const list = await adminGetPostComments();
      setAllComments(list);
    } catch (err) {
      setCommentsError(err instanceof Error ? err.message : 'Could not load comments.');
    } finally {
      setCommentsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (tab === 'comments') {
      void loadAllComments();
    }
  }, [tab, loadAllComments]);

  const openCommentsForPost = async (post: AdminPostRow) => {
    setCommentsModalPost(post);
    setModalComments([]);
    setModalCommentsLoading(true);
    try {
      const list = await adminGetPostComments(post.id);
      setModalComments(list);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not load comments.');
    } finally {
      setModalCommentsLoading(false);
    }
  };

  const handleDeleteComment = async (comment: AdminCommentRow) => {
    if (!window.confirm(`Delete comment by "${comment.author}"?`)) return;
    setDeletingCommentId(comment.id);
    try {
      await adminDeleteComment(comment.id);
      const removedIds = new Set([comment.id]);
      const removeFromList = (list: AdminCommentRow[]) => {
        // Cascade remove direct replies in local state
        const filtered = list.filter((c) => {
          if (c.id === comment.id) return false;
          if (c.parentId === comment.id) {
            removedIds.add(c.id);
            return false;
          }
          return true;
        });
        return filtered;
      };
      setAllComments((prev) => removeFromList(prev));
      setModalComments((prev) => removeFromList(prev));
      setPosts((prev) =>
        prev.map((p) =>
          p.id === comment.postId
            ? { ...p, commentCount: Math.max(0, (p.commentCount ?? 0) - removedIds.size) }
            : p
        )
      );
      showToast('Comment deleted.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not delete comment.');
    } finally {
      setDeletingCommentId(null);
    }
  };

  const totalCommentCount = useMemo(
    () => posts.reduce((sum, p) => sum + (p.commentCount ?? 0), 0),
    [posts]
  );

  const groupedModalComments = useMemo(() => {
    const sorted = [...modalComments].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
    const repliesMap = new Map<string, AdminCommentRow[]>();
    for (const c of sorted) {
      if (!c.parentId) continue;
      const list = repliesMap.get(c.parentId) ?? [];
      list.push(c);
      repliesMap.set(c.parentId, list);
    }
    return sorted
      .filter((c) => !c.parentId)
      .map((c) => ({
        ...c,
        replies: (repliesMap.get(c.id) ?? []).sort(
          (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
        ),
      }));
  }, [modalComments]);

  const handleDelete = async (post: AdminPostRow) => {
    if (!window.confirm(`Delete "${post.title}"?`)) return;
    try {
      await adminDeletePost(post.id);
      setPosts((prev) => prev.filter((item) => item.id !== post.id));
      setAllComments((prev) => prev.filter((c) => c.postId !== post.id));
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
            Publish production notes, sourcing articles, and moderate reader comments.
          </p>
        </div>
        <Button variant="primary" size="sm" onClick={openNew}>
          <Plus className="h-4 w-4" strokeWidth={1.8} aria-hidden="true" />
          New article
        </Button>
      </div>

      <div
        role="tablist"
        aria-label="Journal admin sections"
        className="inline-flex rounded-[8px] border border-line bg-paper p-1"
      >
        {(
          [
            { id: 'articles', label: `Articles (${posts.length})` },
            { id: 'comments', label: `Comments (${totalCommentCount})` },
          ] as const
        ).map((item) => {
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(item.id)}
              className={cn(
                'min-h-[36px] rounded-[6px] px-4 text-[13px] font-bold transition-colors cursor-pointer',
                active ? 'bg-ink text-paper' : 'text-muted hover:text-ink'
              )}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {tab === 'comments' ? (
        commentsError ? (
          <ErrorState message={commentsError} onRetry={() => void loadAllComments()} />
        ) : commentsLoading ? (
          <div className="space-y-3">
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-24 w-full" />
          </div>
        ) : allComments.length === 0 ? (
          <EmptyState
            title="No comments yet"
            description="When signed-in readers comment or reply on journal articles, they will appear here for moderation."
          />
        ) : (
          <div className="divide-y divide-line rounded-[10px] border border-line bg-paper">
            {allComments.map((comment) => (
              <div
                key={comment.id}
                className="flex flex-col justify-between gap-4 p-4 sm:flex-row sm:items-start"
              >
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[14px] font-extrabold text-ink">{comment.author}</span>
                    {comment.parentAuthor && (
                      <Badge variant="outline">Reply to {comment.parentAuthor}</Badge>
                    )}
                    <span className="text-[12px] text-muted tabular-nums">
                      {formatDate(comment.createdAt)}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[12px] font-medium text-muted tabular-nums">
                      <ThumbsUp className="h-3 w-3" strokeWidth={1.6} aria-hidden="true" />
                      {comment.likes}
                    </span>
                  </div>
                  <p className="whitespace-pre-line text-[14px] leading-[1.55] text-ink">
                    {comment.body}
                  </p>
                  <div className="pt-0.5 text-[12px] text-muted">
                    On{' '}
                    {comment.postSlug ? (
                      <Link
                        href={`/journal/${comment.postSlug}`}
                        target="_blank"
                        className="font-semibold text-gold-text underline underline-offset-2 hover:text-ink"
                      >
                        {comment.postTitle}
                      </Link>
                    ) : (
                      <span className="font-semibold text-ink">{comment.postTitle}</span>
                    )}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {comment.postSlug && (
                    <Link
                      href={`/journal/${comment.postSlug}`}
                      target="_blank"
                      className="inline-flex items-center gap-1 rounded-[6px] border border-line px-2.5 py-1.5 text-[12px] font-bold text-ink hover:border-ink"
                    >
                      <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />
                      View
                    </Link>
                  )}
                  <Button
                    variant="danger-text"
                    size="sm"
                    disabled={deletingCommentId === comment.id}
                    onClick={() => handleDeleteComment(comment)}
                  >
                    <Trash2 className="h-3.5 w-3.5" strokeWidth={1.7} aria-hidden="true" />
                    Delete
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )
      ) : error ? (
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
        <div className="divide-y divide-line rounded-[10px] border border-line bg-paper">
          {posts.map((post) => (
            <div
              key={post.id}
              className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:gap-5"
            >
              <div className="flex min-w-0 flex-1 items-center gap-4">
                <div className="w-20 shrink-0 overflow-hidden rounded-[6px] border border-line bg-cream">
                  <ProductImage src={post.image} alt={post.title} type={post.illustration} />
                </div>
                <div className="min-w-0 flex-1">
                  <h2 className="truncate text-[15px] font-extrabold text-ink" title={post.title}>
                    {post.title}
                  </h2>
                  <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-muted tabular-nums">
                    <Badge variant={post.published ? 'success' : 'outline'}>
                      {post.published ? 'Published' : 'Draft'}
                    </Badge>
                    <span>{post.category}</span>
                    <span aria-hidden="true">·</span>
                    <span>{formatDate(post.publishedAt)}</span>
                  </div>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-1.5 self-end sm:self-center">
                <button
                  type="button"
                  onClick={() => openCommentsForPost(post)}
                  title={`Comments (${post.commentCount ?? 0})`}
                  aria-label={`View ${post.commentCount ?? 0} comments for ${post.title}`}
                  className="inline-flex h-9 items-center gap-1.5 rounded-[8px] border border-line bg-paper px-3 text-[13px] font-semibold text-ink tabular-nums transition-colors hover:border-ink hover:bg-cream cursor-pointer"
                >
                  <MessageSquare className="h-4 w-4 text-muted" strokeWidth={1.7} aria-hidden="true" />
                  <span>{post.commentCount ?? 0}</span>
                </button>
                <Link
                  href={`/journal/${post.slug}`}
                  target="_blank"
                  title="Open live article"
                  aria-label={`Open ${post.title} in new tab`}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-[8px] border border-line bg-paper text-ink transition-colors hover:border-ink hover:bg-cream"
                >
                  <ExternalLink className="h-4 w-4" strokeWidth={1.7} aria-hidden="true" />
                </Link>
                <button
                  type="button"
                  onClick={() => openEdit(post)}
                  title="Edit article"
                  aria-label={`Edit ${post.title}`}
                  className="inline-flex h-9 items-center gap-1.5 rounded-[8px] border border-ink bg-transparent px-3 text-[13px] font-semibold text-ink transition-colors hover:bg-ink hover:text-paper cursor-pointer"
                >
                  <Pencil className="h-3.5 w-3.5" strokeWidth={1.7} aria-hidden="true" />
                  <span>Edit</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(post)}
                  title="Delete article"
                  aria-label={`Delete ${post.title}`}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-[8px] text-error transition-colors hover:bg-error-tint cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" strokeWidth={1.7} aria-hidden="true" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={Boolean(commentsModalPost)}
        onOpenChange={(open) => {
          if (!open) setCommentsModalPost(null);
        }}
        title={commentsModalPost ? `Comments: ${commentsModalPost.title}` : 'Comments'}
        maxWidthClassName="max-w-[680px]"
      >
        <div className="space-y-4">
          {commentsModalPost && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
              <p className="text-[13px] text-muted tabular-nums">
                {modalComments.length} total comment{modalComments.length === 1 ? '' : 's'}
              </p>
              <Link
                href={`/journal/${commentsModalPost.slug}`}
                target="_blank"
                className="inline-flex items-center gap-1 text-[13px] font-bold text-gold-text underline underline-offset-2 hover:text-ink"
              >
                <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />
                Open article to reply
              </Link>
            </div>
          )}

          {modalCommentsLoading ? (
            <div className="space-y-3">
              <Skeleton className="h-20 w-full" />
              <Skeleton className="h-20 w-full" />
            </div>
          ) : groupedModalComments.length === 0 ? (
            <p className="rounded-[8px] border border-dashed border-line bg-cream/50 p-6 text-center text-[14px] text-muted">
              No comments on this article yet.
            </p>
          ) : (
            <ul className="space-y-3">
              {groupedModalComments.map((comment) => (
                <li
                  key={comment.id}
                  className="rounded-[8px] border border-line bg-paper p-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[14px] font-extrabold text-ink">{comment.author}</span>
                      <span className="text-[12px] text-muted tabular-nums">
                        {formatDate(comment.createdAt)}
                      </span>
                      <span className="inline-flex items-center gap-1 text-[12px] text-muted tabular-nums">
                        <ThumbsUp className="h-3 w-3" strokeWidth={1.6} aria-hidden="true" />
                        {comment.likes}
                      </span>
                    </div>
                    <Button
                      variant="danger-text"
                      size="sm"
                      disabled={deletingCommentId === comment.id}
                      onClick={() => handleDeleteComment(comment)}
                    >
                      <Trash2 className="h-3.5 w-3.5" strokeWidth={1.7} aria-hidden="true" />
                      Delete
                    </Button>
                  </div>
                  <p className="mt-2 whitespace-pre-line text-[14px] leading-[1.55] text-ink">
                    {comment.body}
                  </p>

                  {comment.replies.length > 0 && (
                    <ul className="mt-3 space-y-2 border-l-2 border-line pl-3">
                      {comment.replies.map((reply) => (
                        <li key={reply.id} className="rounded-[6px] bg-cream p-3">
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-[13px] font-bold text-ink">
                                {reply.author}
                              </span>
                              <span className="text-[11px] text-muted tabular-nums">
                                {formatDate(reply.createdAt)}
                              </span>
                              <span className="inline-flex items-center gap-1 text-[11px] text-muted tabular-nums">
                                <ThumbsUp className="h-3 w-3" strokeWidth={1.6} aria-hidden="true" />
                                {reply.likes}
                              </span>
                            </div>
                            <button
                              type="button"
                              disabled={deletingCommentId === reply.id}
                              onClick={() => handleDeleteComment(reply)}
                              className="text-[12px] font-semibold text-error hover:underline cursor-pointer"
                            >
                              Delete
                            </button>
                          </div>
                          <p className="mt-1.5 whitespace-pre-line text-[13px] leading-[1.5] text-ink">
                            {reply.body}
                          </p>
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </Modal>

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
                  placeholder="Or paste image URL (e.g. /images/journal-tiruppur-yarn.jpg)"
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
