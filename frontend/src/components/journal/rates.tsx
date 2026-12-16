import Link from 'next/link';
import { ArrowRight, ChartNoAxesCombined } from 'lucide-react';
import { dateText, money } from '@/lib/format';
import type { Rate } from '@/types/journal';
export function MarketWidget({ rates }: { rates: Rate[] }) {
  if (!rates.length) return null;
  return (
    <aside className="rates-widget">
      <div>
        <h2>
          <ChartNoAxesCombined /> Market rates
        </h2>
        <Link className="text-link" href="/market-rates">
          View all rates <ArrowRight size={15} />
        </Link>
      </div>
      <ul>
        {rates.slice(0, 4).map((row) => (
          <li key={row.id}>
            <span>{row.item}</span>
            <p>
              <b>{money(row.value)}</b> / {row.unit}
            </p>
            <small>{dateText(row.rate_date)}</small>
          </li>
        ))}
      </ul>
    </aside>
  );
}
