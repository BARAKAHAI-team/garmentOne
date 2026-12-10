import { formatDate, formatINR } from '@/lib/format';
import type { MarketRate } from '@/types';

export function MarketRatesTable({ rates }: { rates: MarketRate[] }) {
  return (
    <div className="overflow-x-auto rounded-[6px] border border-line bg-white">
      <table className="w-full min-w-[600px] border-collapse text-left text-[14px]">
        <thead>
          <tr className="border-b border-line bg-cream text-[12px] font-bold uppercase tracking-[0.5px] text-muted">
            <th className="px-4 py-3">Material / Count</th>
            <th className="px-4 py-3">Specification</th>
            <th className="px-4 py-3 text-right">Rate</th>
            <th className="px-4 py-3">Unit</th>
            <th className="px-4 py-3 text-right">Change</th>
            <th className="px-4 py-3 text-right">Updated</th>
          </tr>
        </thead>
        <tbody>
          {rates.map((row) => (
            <tr key={row.id} className="border-b border-line last:border-b-0">
              <td className="px-4 py-3 font-bold text-ink">{row.item}</td>
              <td className="px-4 py-3 text-muted">{row.specification}</td>
              <td className="px-4 py-3 text-right font-extrabold text-ink">
                {formatINR(row.rate)}
              </td>
              <td className="px-4 py-3 text-muted">{row.unit}</td>
              <td className="px-4 py-3 text-right font-medium text-ink">
                {row.change === '0' ? '0' : row.change}
              </td>
              <td className="px-4 py-3 text-right text-muted">{formatDate(row.updatedAt)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
