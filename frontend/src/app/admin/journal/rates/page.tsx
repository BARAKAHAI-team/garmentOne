'use client';
import Guard from '@/components/admin/guard';
import { useState } from 'react';
import { useAdmin, useChange } from '@/components/admin/data';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Alert, Loading, Pager } from '@/components/ui/feedback';
import { query } from '@/lib/api';
import { dateText, money, todayIST } from '@/lib/format';
import type { Rate, List } from '@/types/journal';

function Rates() {
  const [editing, setEditing] = useState<Rate | null>(null);
  const [page, setPage] = useState(1);
  const limit = 12;
  const { data, isPending, error } = useAdmin<List<Rate>>('/market-rates' + query({ page, limit }));
  const update = useChange();
  function remove(rate: Rate) {
    if (confirm('Remove the ' + rate.item + ' rate for ' + dateText(rate.rate_date) + '?')) {
      update.mutate(
        { path: '/market-rates/' + rate.id, method: 'DELETE' },
        {
          onSuccess: () => {
            if (data?.items.length === 1 && page > 1) setPage(page - 1);
            if (editing?.id === rate.id) setEditing(null);
          },
        },
      );
    }
  }
  return (
    <>
      <div className="toolhead">
        <h1>Market rates</h1>
      </div>
      <form
        key={editing?.id ?? 'new'}
        className="panel stack mb-7"
        onSubmit={(e) => {
          e.preventDefault();
          const form = e.currentTarget;
          const values = Object.fromEntries(new FormData(form));
          update.mutate(
            {
              path: '/market-rates' + (editing ? '/' + editing.id : ''),
              method: editing ? 'PUT' : 'POST',
              data: { ...values, value: Number(values.value) },
            },
            {
              onSuccess: () => {
                form.reset();
                setEditing(null);
                setPage(1);
              },
            },
          );
        }}
      >
        <h2>{editing ? 'Edit rate' : 'Daily entry'}</h2>
        <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
          <label>
            Material
            <Input required name="item" defaultValue={editing?.item} maxLength={80} placeholder="Cotton" />
          </label>
          <label>
            Price (₹)
            <Input
              required
              name="value"
              defaultValue={editing?.value}
              type="number"
              min="0"
              max="999999999999.99"
              step="0.01"
            />
          </label>
          <label>
            Unit
            <Input required name="unit" defaultValue={editing?.unit} maxLength={30} placeholder="kg" />
          </label>
          <label>
            Date (IST)
            <Input required name="rate_date" type="date" defaultValue={editing?.rate_date ?? todayIST()} />
          </label>
        </div>
        <label>
          Note (optional)
          <Input name="note" maxLength={200} defaultValue={editing?.note} />
        </label>
        <div className="actions">
          <Button type="submit" disabled={update.isPending}>
            {editing ? 'Save changes' : 'Add rate'}
          </Button>
          {editing && (
            <Button variant="outline" onClick={() => setEditing(null)}>
              Cancel
            </Button>
          )}
        </div>
        <small>The journal shows the latest entry for each material and unit on or before today.</small>
      </form>
      <Alert message={error?.message || update.error?.message} />
      {isPending ? (
        <Loading />
      ) : (
        data && (
          <>
            {!data.total ? (
              <div className="empty">No rates yet.</div>
            ) : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Material</th>
                      <th>Price</th>
                      <th>Date</th>
                      <th>Note</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.items.map((row) => (
                      <tr key={row.id}>
                        <td>{row.item}</td>
                        <td>
                          {money(row.value)} / {row.unit}
                        </td>
                        <td>{dateText(row.rate_date)}</td>
                        <td>{row.note || '—'}</td>
                        <td>
                          <div className="actions">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                setEditing(row);
                                window.scrollTo(0, 0);
                              }}
                            >
                              Edit
                            </Button>
                            <Button
                              className="danger"
                              size="sm"
                              variant="ghost"
                              onClick={() => remove(row)}
                              disabled={update.isPending}
                            >
                              Delete
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <Pager page={page} total={data.total} limit={limit} onPage={setPage} />
          </>
        )
      )}
    </>
  );
}

export default function Page() {
  return (
    <Guard>
      <Rates />
    </Guard>
  );
}
