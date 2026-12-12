import { proComparisonRows } from "../lib/proPitch";

/** Small Free vs Pro table. Checkout prices and buttons stay outside this. */
export function ProComparison() {
  const rows = proComparisonRows();

  return (
    <table className="w-full border-collapse text-left text-sm">
      <caption className="sr-only">
        Free plan compared with Codewire Pro
      </caption>
      <thead>
        <tr className="border-b border-slate-700 text-slate-300">
          <th scope="col" className="py-2 pr-3 font-semibold">
            Feature
          </th>
          <th scope="col" className="py-2 pr-3 font-semibold">
            Free
          </th>
          <th scope="col" className="py-2 font-semibold">
            Pro
          </th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.feature} className="border-b border-slate-800">
            <th scope="row" className="py-2 pr-3 font-medium text-slate-100">
              {row.feature}
            </th>
            <td className="py-2 pr-3 text-slate-300">{row.free}</td>
            <td className="py-2 text-slate-100">{row.pro}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
