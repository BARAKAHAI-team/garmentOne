'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { MessageSquare, Reply, ThumbsUp, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Textarea } from '@/components/ui/Textarea';
import { useAuth, useRequireAuth } from '@/context/AuthProvider';
import { useToast } from '@/context/ToastProvider';
import { getBackendApiBase } from '@/lib/checkout/client';
import { createClient, isSupabaseConfigured } from '@/lib/supabase/client';
import { cn } from '@/lib/cn';
import type { Post } from '@/types';

export interface JournalCommentReply {
  id: string;
  author: string;
  body: string;
  createdAt: string;
  likes: number;
  liked: boolean;
  canDelete: boolean;
}

export interface JournalComment {
  id: string;
  author: string;
  body: string;
  createdAt: string;
  likes: number;
  liked: boolean;
  canDelete: boolean;
  replies: JournalCommentReply[];
}

function formatRelativeTime(iso: string): string {
  if (!iso) return '';
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d ago`;
  return new Date(iso).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

async function getAccessToken(): Promise<string | null> {
  if (!isSupabaseConfigured()) return null;
  try {
    const { data } = await createClient().auth.getSession();
    return data.session?.access_token ?? null;
  } catch {
    return null;
  }
}

export function JournalComments({ post }: { post: Post }) {
  const { user } = useAuth();
  const requireAuth = useRequireAuth();
  const { showToast } = useToast();

  const [comments, setComments] = useState<JournalComment[]>([]);
  const [loading, setLoading] = useState(true);
  const [sortBy, setSortBy] = useState<'top' | 'newest'>('newest');

  const [commentBody, setCommentBody] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [replyTargetId, setReplyTargetId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');
  const [replySubmitting, setReplySubmitting] = useState(false);
  const [replyError, setReplyError] = useState<string | null>(null);

  const apiBase = getBackendApiBase() || '/api';

  const loadComments = useCallback(async () => {
    try {
      const token = await getAccessToken();
      const res = await fetch(
        `${apiBase}/journal/posts/${encodeURIComponent(post.id)}/comments`,
        {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
          cache: 'no-store',
        }
      );
      if (!res.ok) return;
      const json = (await res.json()) as { data?: JournalComment[] };
      setComments(Array.isArray(json.data) ? json.data : []);
    } catch {
      // Leave current state intact on transient error
    } finally {
      setLoading(false);
    }
  }, [apiBase, post.id]);

  useEffect(() => {
    setLoading(true);
    void loadComments();
  }, [loadComments, user?.id]);

  const handleSubmitComment = (e: React.FormEvent) => {
    e.preventDefault();
    const bodyTrimmed = commentBody.trim();
    if (bodyTrimmed.length < 2) {
      setFormError('Write your comment before posting.');
      return;
    }

    requireAuth(async () => {
      setSubmitting(true);
      setFormError(null);
      try {
        const token = await getAccessToken();
        if (!token) {
          setFormError('Please sign in to post a comment.');
          return;
        }
        const res = await fetch(
          `${apiBase}/journal/posts/${encodeURIComponent(post.id)}/comments`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({ body: bodyTrimmed }),
          }
        );
        const json = (await res.json().catch(() => null)) as {
          data?: JournalComment;
          error?: string;
        } | null;
        if (!res.ok || !json?.data) {
          setFormError(json?.error ?? 'Could not post comment.');
          return;
        }
        setComments((prev) => [json.data!, ...prev]);
        setCommentBody('');
        setSortBy('newest');
        showToast('Comment posted.');
      } catch {
        setFormError('Could not post comment. Try again.');
      } finally {
        setSubmitting(false);
      }
    });
  };

  const handleSubmitReply = (commentId: string) => {
    const text = replyText.trim();
    if (text.length < 2) {
      setReplyError('Enter a reply before posting.');
      return;
    }

    requireAuth(async () => {
      setReplySubmitting(true);
      setReplyError(null);
      try {
        const token = await getAccessToken();
        if (!token) {
          setReplyError('Please sign in to post a reply.');
          return;
        }
        const res = await fetch(
          `${apiBase}/journal/posts/${encodeURIComponent(post.id)}/comments`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({ parentId: commentId, body: text }),
          }
        );
        const json = (await res.json().catch(() => null)) as {
          data?: JournalCommentReply;
          error?: string;
        } | null;
        if (!res.ok || !json?.data) {
          setReplyError(json?.error ?? 'Could not post reply.');
          return;
        }
        setComments((prev) =>
          prev.map((c) =>
            c.id === commentId ? { ...c, replies: [...c.replies, json.data!] } : c
          )
        );
        setReplyText('');
        setReplyTargetId(null);
        showToast('Reply added.');
      } catch {
        setReplyError('Could not post reply. Try again.');
      } finally {
        setReplySubmitting(false);
      }
    });
  };

  const handleToggleLike = (commentId: string, parentId?: string) => {
    requireAuth(async () => {
      try {
        const token = await getAccessToken();
        if (!token) return;
        const res = await fetch(
          `${apiBase}/journal/comments/${encodeURIComponent(commentId)}/like`,
          {
            method: 'POST',
            headers: { Authorization: `Bearer ${token}` },
          }
        );
        if (!res.ok) return;
        const json = (await res.json()) as { data: { liked: boolean; likes: number } };
        setComments((prev) =>
          prev.map((c) => {
            if (!parentId && c.id === commentId) {
              return { ...c, liked: json.data.liked, likes: json.data.likes };
            }
            if (parentId && c.id === parentId) {
              return {
                ...c,
                replies: c.replies.map((r) =>
                  r.id === commentId
                    ? { ...r, liked: json.data.liked, likes: json.data.likes }
                    : r
                ),
              };
            }
            return c;
          })
        );
      } catch {
        showToast('Could not update like.');
      }
    });
  };

  const handleDelete = (commentId: string, parentId?: string) => {
    if (!window.confirm('Delete this comment?')) return;
    requireAuth(async () => {
      try {
        const token = await getAccessToken();
        if (!token) return;
        const res = await fetch(
          `${apiBase}/journal/comments/${encodeURIComponent(commentId)}`,
          {
            method: 'DELETE',
            headers: { Authorization: `Bearer ${token}` },
          }
        );
        if (!res.ok) {
          const err = (await res.json().catch(() => null)) as { error?: string } | null;
          showToast(err?.error ?? 'Could not delete comment.');
          return;
        }
        if (parentId) {
          setComments((prev) =>
            prev.map((c) =>
              c.id === parentId
                ? { ...c, replies: c.replies.filter((r) => r.id !== commentId) }
                : c
            )
          );
        } else {
          setComments((prev) => prev.filter((c) => c.id !== commentId));
        }
        showToast(parentId ? 'Reply removed.' : 'Comment removed.');
      } catch {
        showToast('Could not delete comment.');
      }
    });
  };

  const sortedComments = useMemo(() => {
    const copy = [...comments];
    if (sortBy === 'top') {
      return copy.sort(
        (a, b) =>
          b.likes - a.likes ||
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
    }
    return copy.sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }, [comments, sortBy]);

  const totalCount =
    comments.length + comments.reduce((sum, c) => sum + c.replies.length, 0);

  return (
    <section
      aria-labelledby="journal-comments-heading"
      className="mt-10 border-t border-line pt-8"
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <MessageSquare className="h-5 w-5 text-ink" strokeWidth={1.5} aria-hidden="true" />
          <h2 id="journal-comments-heading" className="font-heading-line text-ink">
            Discussion ({totalCount})
          </h2>
        </div>

        {comments.length > 1 && (
          <div
            role="group"
            aria-label="Sort comments"
            className="inline-flex rounded-[6px] border border-line bg-paper p-0.5"
          >
            {(
              [
                { id: 'top', label: 'Most liked' },
                { id: 'newest', label: 'Newest' },
              ] as const
            ).map((opt) => {
              const active = sortBy === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setSortBy(opt.id)}
                  className={cn(
                    'min-h-[34px] rounded-[4px] px-3 text-[13px] font-medium transition-colors duration-150 cursor-pointer',
                    active ? 'bg-ink text-paper' : 'text-muted hover:text-ink'
                  )}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Add comment form */}
      <form
        onSubmit={handleSubmitComment}
        noValidate
        className="mt-5 rounded-[10px] border border-line bg-paper p-5"
      >
        <Textarea
          label={user ? `Comment as ${user.name}` : 'Add a comment'}
          rows={3}
          placeholder="Add a practical note on fabric shrinkage, width yield, or pattern fit..."
          value={commentBody}
          onChange={(e) => {
            setCommentBody(e.target.value);
            if (formError) setFormError(null);
          }}
        />

        {formError && (
          <p role="alert" className="mt-2 text-[13px] font-medium text-error">
            {formError}
          </p>
        )}

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-[12px] text-muted">
            {user ? `Posting as ${user.name}` : 'Sign in to post, reply, or like comments.'}
          </p>
          <Button type="submit" variant="primary" size="sm" disabled={submitting}>
            {submitting ? 'Posting...' : 'Post comment'}
          </Button>
        </div>
      </form>

      {/* Comment thread list */}
      {loading ? (
        <p className="mt-6 text-[14px] text-muted">Loading comments...</p>
      ) : sortedComments.length === 0 ? (
        <div className="mt-6 rounded-[10px] border border-dashed border-line bg-paper p-6 text-center text-[14px] text-muted">
          No comments yet. Be the first to share a note or question!
        </div>
      ) : (
        <ul className="mt-6 space-y-4">
          {sortedComments.map((comment) => (
            <li
              key={comment.id}
              className="rounded-[10px] border border-line bg-paper p-5"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex flex-wrap items-baseline gap-2">
                  <p className="text-[15px] font-semibold text-ink">{comment.author}</p>
                  <span className="text-[12px] text-muted">
                    {formatRelativeTime(comment.createdAt)}
                  </span>
                </div>
                {comment.canDelete && (
                  <button
                    type="button"
                    onClick={() => handleDelete(comment.id)}
                    aria-label="Delete comment"
                    className="inline-flex items-center gap-1 rounded-[4px] px-2 py-1 text-[12px] font-medium text-error hover:bg-error-tint cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                    <span>Delete</span>
                  </button>
                )}
              </div>

              <p className="mt-2.5 whitespace-pre-line text-[15px] leading-[1.6] text-ink">
                {comment.body}
              </p>

              <div className="mt-3.5 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  aria-pressed={comment.liked}
                  onClick={() => handleToggleLike(comment.id)}
                  className={cn(
                    'inline-flex min-h-[34px] items-center gap-1.5 rounded-[6px] border px-3 text-[13px] font-medium tabular-nums transition-colors duration-150 cursor-pointer',
                    comment.liked
                      ? 'border-gold-text/40 bg-gold-tint text-gold-text'
                      : 'border-line bg-cream text-ink hover:border-ink'
                  )}
                >
                  <ThumbsUp
                    className="h-3.5 w-3.5"
                    strokeWidth={1.5}
                    fill={comment.liked ? 'var(--gold-500)' : 'none'}
                    aria-hidden="true"
                  />
                  <span>{comment.likes}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    requireAuth(() => {
                      setReplyTargetId((cur) => (cur === comment.id ? null : comment.id));
                      setReplyText('');
                      setReplyError(null);
                    });
                  }}
                  className="inline-flex min-h-[34px] items-center gap-1.5 rounded-[6px] px-2.5 text-[13px] font-medium text-muted transition-colors hover:bg-cream hover:text-ink cursor-pointer"
                >
                  <Reply className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                  <span>Reply</span>
                </button>
              </div>

              {replyTargetId === comment.id && (
                <div className="mt-4 border-t border-line pt-4">
                  <Textarea
                    label={`Reply to ${comment.author}`}
                    rows={2}
                    placeholder="Write a reply..."
                    value={replyText}
                    onChange={(e) => {
                      setReplyText(e.target.value);
                      if (replyError) setReplyError(null);
                    }}
                  />
                  {replyError && (
                    <p role="alert" className="mt-1.5 text-[13px] font-medium text-error">
                      {replyError}
                    </p>
                  )}
                  <div className="mt-2.5 flex items-center gap-2">
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      disabled={replySubmitting}
                      onClick={() => handleSubmitReply(comment.id)}
                    >
                      {replySubmitting ? 'Posting...' : 'Post reply'}
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setReplyTargetId(null);
                        setReplyError(null);
                      }}
                    >
                      Cancel
                    </Button>
                  </div>
                </div>
              )}

              {comment.replies.length > 0 && (
                <ul className="mt-4 space-y-3 border-l-2 border-line pl-4">
                  {comment.replies.map((reply) => (
                    <li key={reply.id} className="rounded-[6px] bg-cream p-3.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex flex-wrap items-baseline gap-2">
                          <p className="text-[14px] font-semibold text-ink">{reply.author}</p>
                          <span className="text-[12px] text-muted">
                            {formatRelativeTime(reply.createdAt)}
                          </span>
                        </div>
                        {reply.canDelete && (
                          <button
                            type="button"
                            onClick={() => handleDelete(reply.id, comment.id)}
                            aria-label="Delete reply"
                            className="text-[12px] font-medium text-error hover:underline cursor-pointer"
                          >
                            Delete
                          </button>
                        )}
                      </div>
                      <p className="mt-2 whitespace-pre-line text-[14px] leading-[1.55] text-ink">
                        {reply.body}
                      </p>
                      <div className="mt-2.5">
                        <button
                          type="button"
                          aria-pressed={reply.liked}
                          onClick={() => handleToggleLike(reply.id, comment.id)}
                          className={cn(
                            'inline-flex min-h-[30px] items-center gap-1.5 rounded-[6px] border px-2.5 text-[12px] font-medium tabular-nums transition-colors duration-150 cursor-pointer',
                            reply.liked
                              ? 'border-gold-text/40 bg-gold-tint text-gold-text'
                              : 'border-line bg-paper text-ink hover:border-ink'
                          )}
                        >
                          <ThumbsUp
                            className="h-3 w-3"
                            strokeWidth={1.5}
                            fill={reply.liked ? 'var(--gold-500)' : 'none'}
                            aria-hidden="true"
                          />
                          <span>{reply.likes}</span>
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
