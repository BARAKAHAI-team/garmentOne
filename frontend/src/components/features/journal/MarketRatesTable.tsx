import { Minus, TrendingDown, TrendingUp } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { formatDate, formatINR } from '@/lib/format';
import type { MarketRate } from '@/types';

function TrendBadge({ change }: { change: string }) {
  if (change === '0') {
    return (
      <Badge variant="outline">
        <Minus className="h-3 w-3" strokeWidth={1.8} aria-hidden="true" />
        Unchanged
      </Badge>
    );
  }
  const isUp = change.startsWith('+');
  return (
    <Badge variant={isUp ? 'success' : 'error'}>
      {isUp ? (
        <TrendingUp className="h-3 w-3" strokeWidth={1.8} aria-hidden="true" />
      ) : (
        <TrendingDown className="h-3 w-3" strokeWidth={1.8} aria-hidden="true" />
      )}
      {change}
    </Badge>
  );
}

export function MarketRatesTable({ rates }: { rates: MarketRate[] }) {
  return (
    <div className="overflow-x-auto rounded-[6px] border border-line bg-white shadow-[var(--shadow-card)]">
      <table className="w-full min-w-[640px] border-collapse text-left text-[14px]">
        <thead>
          <tr className="border-b border-line bg-cream-warm text-[11px] font-extrabold uppercase tracking-[0.08em] text-muted">
            <th className="px-5 py-3.5">Material / Count</th>
            <th className="px-5 py-3.5">Specification</th>
            <th className="px-5 py-3.5 text-right">Spot Rate</th>
            <th className="px-5 py-3.5">Unit</th>
            <th className="px-5 py-3.5 text-right">Movement</th>
            <th className="px-5 py-3.5 text-right">Updated</th>
          </tr>
        </thead>
        <tbody>
          {rates.map((row) => (
            <tr
              key={row.id}
              className="border-b border-line transition-colors duration-150 last:border-b-0 hover:bg-cream"
            >
              <td className="px-5 py-3.5 font-extrabold text-ink">{row.item}</td>
              <td className="px-5 py-3.5 text-muted">{row.specification}</td>
              <td className="px-5 py-3.5 text-right text-[15px] font-black text-ink">
                {formatINR(row.rate)}
              </td>
              <td className="px-5 py-3.5 text-muted">{row.unit}</td>
              <td className="px-5 py-3.5 text-right">
                <TrendBadge change={row.change} />
              </td>
              <td className="px-5 py-3.5 text-right text-muted">{formatDate(row.updatedAt)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
