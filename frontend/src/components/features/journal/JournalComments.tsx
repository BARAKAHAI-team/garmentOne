'use client';

import { useEffect, useMemo, useState } from 'react';
import { MessageSquare, Reply, ThumbsUp, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import { useAuth } from '@/context/AuthProvider';
import { useToast } from '@/context/ToastProvider';
import { cn } from '@/lib/cn';
import type { Post, PostCategory } from '@/types';

export interface JournalCommentReply {
  id: string;
  author: string;
  body: string;
  createdAtLabel: string;
  likes: number;
  liked?: boolean;
  isOwn?: boolean;
}

export interface JournalComment {
  id: string;
  author: string;
  body: string;
  createdAtLabel: string;
  createdOrder: number;
  likes: number;
  liked?: boolean;
  isOwn?: boolean;
  replies: JournalCommentReply[];
}

const CATEGORY_SEED_POOL: Record<PostCategory, Omit<JournalComment, 'id' | 'createdOrder'>[]> = {
  'Market Watch': [
    {
      author: 'Karthik Sundaram',
      body: 'Spot 40s combed hosiery yarn hardened by Rs 6/kg over the last two weeks in our belt as well. Locking at least 3 weeks of grey fabric buffer helped us protect shirt margins.',
      createdAtLabel: '2 days ago',
      likes: 18,
      replies: [
        {
          id: 'r-mw-1',
          author: 'Raghavendra Nair',
          body: 'Agreed, Karthik. Mills quoting forward deliveries are already factoring dyeing surcharge revisions into next month rate cards.',
          createdAtLabel: '1 day ago',
          likes: 7,
        },
      ],
    },
    {
      author: 'Firoz Mansuri',
      body: 'In 58-inch cotton poplin, shrinkage variation between bleach lots is what eats costing. Always keep a 3% buffer in your BOM sheet before quoting boutique buyers.',
      createdAtLabel: '4 days ago',
      likes: 11,
      replies: [],
    },
    {
      author: 'Meenakshi Iyer',
      body: 'Really useful breakdown for costing meetings. Having both yarn per kg and per-metre poplin benchmarks side by side saves a lot of back-and-forth with factories.',
      createdAtLabel: '6 days ago',
      likes: 6,
      replies: [],
    },
  ],
  'Pattern Room': [
    {
      author: 'Suresh Kulkarni',
      body: 'Checking armhole depth alongside bicep ease makes the biggest difference on Indian torso builds. Our sample rejections dropped sharply once we standardised a 1.0 cm seam allowance across all blocks.',
      createdAtLabel: '1 day ago',
      likes: 22,
      replies: [
        {
          id: 'r-pr-1',
          author: 'Ananya Deshmukh',
          body: 'Exact notch placement at the sleeve pitch point also keeps stitching operators from easing unevenly on light cambric.',
          createdAtLabel: '20 hours ago',
          likes: 9,
        },
      ],
    },
    {
      author: 'Farida Merchant',
      body: 'Tested the A0 plotter PDF directly on 58-inch cotton cambric yesterday. Grading jumps from 38 to 44 sat cleanly without waist pulling.',
      createdAtLabel: '3 days ago',
      likes: 14,
      replies: [],
    },
    {
      author: 'Harish Gowda',
      body: 'Adding drill holes for dart points on the CorelDRAW and AI layers speeds up chalk marking on multi-ply lays.',
      createdAtLabel: '5 days ago',
      likes: 8,
      replies: [],
    },
  ],
  Production: [
    {
      author: 'Prakash Chawla',
      body: 'Pre-wash shrinkage tests on 100% cotton twill saved us from a whole lot failing chest tolerance after enzyme wash. Worth running a 5-metre swatch before cutting 500 pieces.',
      createdAtLabel: '2 days ago',
      likes: 16,
      replies: [],
    },
    {
      author: 'Nandini Rao',
      body: 'Setting separate allowance buffers for collar fusing and cuff interlining prevents bubbling after first steam press.',
      createdAtLabel: '4 days ago',
      likes: 10,
      replies: [
        {
          id: 'r-pd-1',
          author: 'Prakash Chawla',
          body: 'Good point — fusing temperature checks every 2 hours also help on high-speed presses.',
          createdAtLabel: '3 days ago',
          likes: 5,
        },
      ],
    },
    {
      author: 'Imran Qureshi',
      body: 'Pairing the marker plan with the Excel consumption sheet helped our cutting master shave nearly 4 cm per shirt on 56-inch poplin.',
      createdAtLabel: '1 week ago',
      likes: 13,
      replies: [],
    },
  ],
  Sourcing: [
    {
      author: 'Devendra Patel',
      body: 'Comparing 44-inch loom width against 58-inch wider-width poplin on long-sleeve shirts makes the wastage math crystal clear. Wider panna almost always wins above 300 pieces.',
      createdAtLabel: '1 day ago',
      likes: 19,
      replies: [],
    },
    {
      author: 'Shabnam Khan',
      body: 'With 60x60 cambric for summer kurtas, checking actual usable selvedge-to-selvedge width matters just as much as the invoice width.',
      createdAtLabel: '3 days ago',
      likes: 12,
      replies: [
        {
          id: 'r-sc-1',
          author: 'Devendra Patel',
          body: 'Yes, always subtract 1.5 to 2 cm for pin-holes on reactive-printed lots before laying markers.',
          createdAtLabel: '2 days ago',
          likes: 6,
        },
      ],
    },
    {
      author: 'Vikramjit Singh',
      body: 'Having MOQ clarity alongside fabric width helps small workshops plan colourways without deadstock.',
      createdAtLabel: '5 days ago',
      likes: 7,
      replies: [],
    },
  ],
};

function hashSlug(slug: string): number {
  let h = 0;
  for (let i = 0; i < slug.length; i += 1) {
    h = (h * 31 + slug.charCodeAt(i)) >>> 0;
  }
  return h;
}

function buildInitialComments(post: Post): JournalComment[] {
  const pool = CATEGORY_SEED_POOL[post.category] ?? CATEGORY_SEED_POOL['Pattern Room'];
  const offset = hashSlug(post.slug) % pool.length;
  const rotated = [...pool.slice(offset), ...pool.slice(0, offset)];
  return rotated.map((item, idx) => ({
    ...item,
    id: `seed-${post.slug}-${idx}`,
    createdOrder: rotated.length - idx,
    replies: item.replies.map((r, rIdx) => ({
      ...r,
      id: `seed-reply-${post.slug}-${idx}-${rIdx}`,
    })),
  }));
}

function getStorageKey(slug: string): string {
  return `g1_journal_comments_v2_${slug}`;
}

export function JournalComments({ post }: { post: Post }) {
  const { user } = useAuth();
  const { showToast } = useToast();

  const defaultComments = useMemo(() => buildInitialComments(post), [post]);
  const [comments, setComments] = useState<JournalComment[]>(defaultComments);
  const [sortBy, setSortBy] = useState<'top' | 'newest'>('top');

  const [guestName, setGuestName] = useState('');
  const [commentBody, setCommentBody] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const [replyTargetId, setReplyTargetId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');
  const [replyError, setReplyError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const loadStored = async () => {
      try {
        const raw = window.localStorage.getItem(getStorageKey(post.slug));
        if (raw && active) {
          const parsed = JSON.parse(raw) as JournalComment[];
          if (Array.isArray(parsed) && parsed.length > 0) {
            setComments(parsed);
            return;
          }
        }
      } catch {
        // fallback to default seed comments
      }
      if (active) setComments(defaultComments);
    };
    void loadStored();
    return () => {
      active = false;
    };
  }, [post.slug, defaultComments]);

  const persistComments = (next: JournalComment[]) => {
    setComments(next);
    try {
      window.localStorage.setItem(getStorageKey(post.slug), JSON.stringify(next));
    } catch {
      // ignore storage quota errors
    }
  };

  const toggleCommentLike = (commentId: string) => {
    const next = comments.map((c) => {
      if (c.id !== commentId) return c;
      const nowLiked = !c.liked;
      return {
        ...c,
        liked: nowLiked,
        likes: Math.max(0, c.likes + (nowLiked ? 1 : -1)),
      };
    });
    persistComments(next);
  };

  const toggleReplyLike = (commentId: string, replyId: string) => {
    const next = comments.map((c) => {
      if (c.id !== commentId) return c;
      return {
        ...c,
        replies: c.replies.map((r) => {
          if (r.id !== replyId) return r;
          const nowLiked = !r.liked;
          return {
            ...r,
            liked: nowLiked,
            likes: Math.max(0, r.likes + (nowLiked ? 1 : -1)),
          };
        }),
      };
    });
    persistComments(next);
  };

  const resolvedAuthor = (user?.name || guestName).trim();

  const handleSubmitComment = (e: React.FormEvent) => {
    e.preventDefault();
    const bodyTrimmed = commentBody.trim();

    if (resolvedAuthor.length < 2) {
      setFormError('Enter your name to post a comment.');
      return;
    }
    if (bodyTrimmed.length < 3) {
      setFormError('Write your comment before posting.');
      return;
    }

    const nextComment: JournalComment = {
      id: `user-${Date.now()}`,
      author: resolvedAuthor,
      body: bodyTrimmed,
      createdAtLabel: 'Just now',
      createdOrder: Math.max(0, ...comments.map((c) => c.createdOrder)) + 1,
      likes: 0,
      liked: false,
      isOwn: true,
      replies: [],
    };

    persistComments([nextComment, ...comments]);
    setCommentBody('');
    setFormError(null);
    setSortBy('newest');
    showToast('Comment posted.');
  };

  const handleDeleteComment = (commentId: string) => {
    persistComments(comments.filter((c) => c.id !== commentId));
    showToast('Comment removed.');
  };

  const handleSubmitReply = (commentId: string) => {
    const text = replyText.trim();
    if (text.length < 2) {
      setReplyError('Enter a reply before posting.');
      return;
    }
    const replyAuthor = resolvedAuthor || 'Reader';
    const nextReply: JournalCommentReply = {
      id: `reply-${Date.now()}`,
      author: replyAuthor,
      body: text,
      createdAtLabel: 'Just now',
      likes: 0,
      liked: false,
      isOwn: true,
    };

    const next = comments.map((c) =>
      c.id === commentId ? { ...c, replies: [...c.replies, nextReply] } : c
    );
    persistComments(next);
    setReplyText('');
    setReplyError(null);
    setReplyTargetId(null);
    showToast('Reply added.');
  };

  const handleDeleteReply = (commentId: string, replyId: string) => {
    const next = comments.map((c) =>
      c.id === commentId
        ? { ...c, replies: c.replies.filter((r) => r.id !== replyId) }
        : c
    );
    persistComments(next);
    showToast('Reply removed.');
  };

  const sortedComments = useMemo(() => {
    const copy = [...comments];
    if (sortBy === 'top') {
      return copy.sort((a, b) => b.likes - a.likes || b.createdOrder - a.createdOrder);
    }
    return copy.sort((a, b) => b.createdOrder - a.createdOrder);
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
      </div>

      {/* Add comment form */}
      <form
        onSubmit={handleSubmitComment}
        noValidate
        className="mt-5 rounded-[10px] border border-line bg-paper p-5"
      >
        {!user && (
          <div className="mb-4 max-w-sm">
            <Input
              label="Your name"
              placeholder="Enter your name"
              value={guestName}
              onChange={(e) => {
                setGuestName(e.target.value);
                if (formError) setFormError(null);
              }}
            />
          </div>
        )}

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
            {user ? `Posting as ${user.name}` : 'Preview comments are saved in your browser.'}
          </p>
          <Button type="submit" variant="primary" size="sm">
            Post comment
          </Button>
        </div>
      </form>

      {/* Comment thread list */}
      <ul className="mt-6 space-y-4">
        {sortedComments.map((comment) => (
          <li
            key={comment.id}
            className="rounded-[10px] border border-line bg-paper p-5"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="flex flex-wrap items-baseline gap-2">
                <p className="text-[15px] font-semibold text-ink">{comment.author}</p>
                <span className="text-[12px] text-muted">{comment.createdAtLabel}</span>
              </div>
              {comment.isOwn && (
                <button
                  type="button"
                  onClick={() => handleDeleteComment(comment.id)}
                  aria-label="Delete your comment"
                  className="inline-flex items-center gap-1 rounded-[4px] px-2 py-1 text-[12px] font-medium text-error hover:bg-error-tint cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                  <span>Delete</span>
                </button>
              )}
            </div>

            <p className="mt-2.5 text-[15px] leading-[1.6] text-ink">{comment.body}</p>

            <div className="mt-3.5 flex flex-wrap items-center gap-3">
              <button
                type="button"
                aria-pressed={Boolean(comment.liked)}
                onClick={() => toggleCommentLike(comment.id)}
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
                  setReplyTargetId((cur) => (cur === comment.id ? null : comment.id));
                  setReplyText('');
                  setReplyError(null);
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
                    onClick={() => handleSubmitReply(comment.id)}
                  >
                    Post reply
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
                        <span className="text-[12px] text-muted">{reply.createdAtLabel}</span>
                      </div>
                      {reply.isOwn && (
                        <button
                          type="button"
                          onClick={() => handleDeleteReply(comment.id, reply.id)}
                          aria-label="Delete your reply"
                          className="text-[12px] font-medium text-error hover:underline cursor-pointer"
                        >
                          Delete
                        </button>
                      )}
                    </div>
                    <p className="mt-2 text-[14px] leading-[1.55] text-ink">{reply.body}</p>
                    <div className="mt-2.5">
                      <button
                        type="button"
                        aria-pressed={Boolean(reply.liked)}
                        onClick={() => toggleReplyLike(comment.id, reply.id)}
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
    </section>
  );
}
