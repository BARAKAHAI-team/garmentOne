'use client';
import Guard from '@/components/admin/guard';
import Link from 'next/link';
import { useState } from 'react';
import { useAdmin, useChange } from '@/components/admin/data';
import { Button } from '@/components/ui/button';
import { Alert, Loading, Pager } from '@/components/ui/feedback';
import { query } from '@/lib/api';
import { dateText } from '@/lib/format';
import type { CommentRow, List } from '@/types/journal';

function Moderation() {
  const [status, setStatus] = useState('pending');
  const [page, setPage] = useState(1);
  const limit = 12;
  const { data, isPending, error } = useAdmin<List<CommentRow>>('/comments' + query({ page, limit, status }));
  const update = useChange();
  function moderate(row: CommentRow, next?: CommentRow['status']) {
    if (!next && !confirm('Permanently delete this comment?')) return;
    update.mutate(
      {
        path: '/comments/' + row.id,
        method: next ? 'PATCH' : 'DELETE',
        data: next ? { status: next } : undefined,
      },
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
        <h1>Comments</h1>
        <select
          className="control"
          aria-label="Moderation status"
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setPage(1);
          }}
        >
          <option value="pending">Pending</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
          <option value="">All comments</option>
        </select>
      </div>
      <Alert message={error?.message || update.error?.message} />
      {isPending ? (
        <Loading />
      ) : (
        data && (
          <>
            {data.total === 0 && <div className="empty">No comments in this queue.</div>}
            <div className="stack">
              {data.items.map((row) => (
                <div className="panel stack" key={row.id}>
                  <div>
                    <span className={'status ' + row.status}>{row.status}</span> <b>{row.name}</b>{' '}
                    <small>{dateText(row.created_at, true)} IST</small>
                    <div>
                      <Link className="text-link" href={'/admin/journal/' + row.post_id}>
                        {row.title}
                      </Link>
                    </div>
                  </div>
                  <p className="whitespace-pre-wrap">{row.message}</p>
                  <div className="actions">
                    {row.status !== 'approved' && (
                      <Button size="sm" disabled={update.isPending} onClick={() => moderate(row, 'approved')}>
                        Approve
                      </Button>
                    )}
                    {row.status !== 'rejected' && (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={update.isPending}
                        onClick={() => moderate(row, 'rejected')}
                      >
                        {row.status === 'approved' ? 'Hide' : 'Reject'}
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="ghost"
                      className="danger"
                      disabled={update.isPending}
                      onClick={() => moderate(row)}
                    >
                      Delete
                    </Button>
                  </div>
                </div>
              ))}
            </div>
            <Pager total={data.total} limit={limit} page={page} onPage={setPage} />
          </>
        )
      )}
    </>
  );
}

export default function Page() {
  return (
    <Guard>
      <Moderation />
    </Guard>
  );
}
