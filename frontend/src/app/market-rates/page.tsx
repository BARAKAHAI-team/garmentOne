import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { api } from '@/lib/api';
import { money, dateText } from '@/lib/format';
import type { Rate } from '@/types/journal';
import { Unavailable } from '@/components/ui/feedback';
export const metadata = { title: 'Market rates' };
export default async function Rates() {
  const rates = await api<Rate[]>('/market-rates').catch(() => null);
  return (
    <div className="shell standard-page">
      <Link href="/journal" className="back">
        <ArrowLeft size={16} /> Journal
      </Link>
      <h1>
        Market rates<i>.</i>
      </h1>
      <p className="muted">Latest reported price for each material and unit, in Indian rupees.</p>
      {!rates ? (
        <Unavailable />
      ) : !rates.length ? (
        <div className="empty">No published rates yet.</div>
      ) : (
        <div className="table-wrap mt-8">
          <table>
            <thead>
              <tr>
                <th>Material</th>
                <th>Price</th>
                <th>As of</th>
                <th>Note</th>
              </tr>
            </thead>
            <tbody>
              {rates.map((rate) => (
                <tr key={rate.id}>
                  <td>
                    <b>{rate.item}</b>
                  </td>
                  <td>
                    {money(rate.value)} / {rate.unit}
                  </td>
                  <td>{dateText(rate.rate_date)}</td>
                  <td>{rate.note || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
