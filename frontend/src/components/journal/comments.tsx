'use client';
import Link from 'next/link';
import { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useSession } from '@/components/session';
import { api, query } from '@/lib/api';
import { dateText } from '@/lib/format';
import type { List, CommentRow } from '@/types/journal';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Alert, Loading, Pager } from '@/components/ui/feedback';

const schema = z.object({
  name: z.string().trim().min(1, 'Enter a public display name.').max(60),
  message: z.string().trim().min(1, 'Write your comment first.').max(2000),
});
function Composer({ name, slug, token }: { name: string; slug: string; token: string }) {
  const {
    register,
    handleSubmit,
    resetField,
    formState: { errors },
  } = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: { name, message: '' },
  });
  const submit = useMutation({
    mutationFn: (data: z.infer<typeof schema>) =>
      api('/posts/' + slug + '/comments', { token, method: 'POST', body: JSON.stringify(data) }),
    onSuccess: () => resetField('message'),
  });
  return (
    <form className="comment-form stack" onSubmit={handleSubmit((data) => submit.mutate(data))}>
      <label>
        Display name
        <Input maxLength={60} {...register('name')} />
      </label>
      <label>
        Comment
        <textarea
          rows={4}
          className="control"
          placeholder="Share a question or something you’ve tried…"
          maxLength={2000}
          {...register('message')}
        />
      </label>
      <Alert message={errors.name?.message || errors.message?.message || submit.error?.message} />
      {submit.isSuccess && (
        <p role="status" className="notice">
          Thanks. Your comment is waiting for approval.
        </p>
      )}
      <div className="flex flex-wrap gap-4 items-center justify-between">
        <small>Comments are reviewed before publication.</small>
        <Button type="submit" disabled={submit.isPending}>
          {submit.isPending ? 'Posting…' : 'Post comment'}
        </Button>
      </div>
    </form>
  );
}
export function Comments({ slug, enabled, total }: { slug: string; enabled: boolean; total: number }) {
  const { token, profile, loading, error } = useSession();
  const [page, setPage] = useState(1);
  const limit = 10;
  const feed = useQuery({
    queryKey: ['comments', slug, page],
    queryFn: () => api<List<CommentRow>>('/posts/' + slug + '/comments' + query({ page, limit })),
  });
  return (
    <section id="comments" className="comments">
      <h2>
        Comments <span>({feed.data?.total ?? total})</span>
      </h2>
      {!enabled ? (
        <p className="muted">Comments are closed for this article.</p>
      ) : loading ? (
        <Loading />
      ) : error ? (
        <Alert message={error} />
      ) : profile ? (
        <Composer name={profile.name?.slice(0, 60) ?? ''} slug={slug} token={token} />
      ) : (
        <div className="join">
          <p>Sign in to join the conversation.</p>
          <Button asChild>
            <Link href={'/sign-in?next=' + encodeURIComponent('/journal/' + slug + '#comments')}>
              Sign in to comment
            </Link>
          </Button>
        </div>
      )}
      {feed.isPending ? (
        <Loading />
      ) : feed.error ? (
        <Alert message={feed.error.message} />
      ) : (
        <>
          {feed.data.items.map((comment) => (
            <div className="comment" key={comment.id}>
              <span className="initial">{comment.name.slice(0, 1).toUpperCase()}</span>
              <div>
                <b>{comment.name}</b> <small>{dateText(comment.created_at)}</small>
                <p>{comment.message}</p>
              </div>
            </div>
          ))}
          {feed.data.total === 0 && enabled && <p className="muted mt-5">Be the first to comment.</p>}
          <Pager total={feed.data.total} page={page} limit={limit} onPage={setPage} />
        </>
      )}
    </section>
  );
}
