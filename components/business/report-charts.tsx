import { MONTHS, type Count } from "@/lib/reports";

// Simple charts made with plain HTML, so no chart library is needed.

// a round number for the top line: 1, 2, 5, 10, 20, 50...
function niceTop(max: number): number {
  const ten = 10 ** Math.floor(Math.log10(max));
  const step = [1, 2, 5, 10].find((n) => n * ten >= max) ?? 10;
  return step * ten;
}

type MonthProps = {
  values: number[];
  // 1 to 12: that month stays dark and the others turn light
  selected: number | null;
  // the full number, e.g. "₱17,500.00"
  format: (n: number) => string;
  // the short number on the chart, e.g. "₱17.5K"
  short: (n: number) => string;
  // table headings
  heading: string;
};

export function MonthChart({ values, selected, format, short, heading }: MonthProps) {
  const max = Math.max(...values);
  if (max <= 0) return null;
  const top = niceTop(max);
  // write the number only on the chosen month, or on the highest one
  const marked = selected ? selected - 1 : values.indexOf(max);
  const table = (
    <table className="w-full max-w-xs text-sm">
      <thead>
        <tr className="border-b border-[var(--rule)] text-left">
          <th scope="col" className="py-1 font-medium">
            Month
          </th>
          <th scope="col" className="py-1 text-right font-medium">
            {heading}
          </th>
        </tr>
      </thead>
      <tbody>
        {values.map((v, i) => (
          <tr key={MONTHS[i]}>
            <th scope="row" className="py-1 text-left font-normal">
              {MONTHS[i]}
            </th>
            <td className="py-1 text-right tabular-nums">{format(v)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
  return (
    <div>
      {/* the table below has the same numbers for screen readers */}
      <div aria-hidden="true" className="flex gap-2 pt-6 text-xs">
        <div className="flex h-40 flex-col justify-between text-right tabular-nums">
          <span className="-translate-y-1/2">{short(top)}</span>
          <span className="translate-y-1/2">0</span>
        </div>
        <div className="min-w-0 flex-1">
          <div className="relative flex h-40 items-end border-b border-[var(--ink)]/40">
            <span className="absolute inset-x-0 top-0 border-t border-[var(--rule)]/60" />
            <span className="absolute inset-x-0 top-1/2 border-t border-[var(--rule)]/60" />
            {values.map((v, i) => (
              <div key={MONTHS[i]} className="group relative flex h-full flex-1 items-end justify-center">
                <div
                  className={`relative w-3/5 max-w-6 rounded-t [print-color-adjust:exact] ${selected && i !== marked ? "bg-[#8fb9bd]" : "bg-[var(--teal)]"}`}
                  style={{ height: v > 0 ? `max(${(v / top) * 100}%, 3px)` : 0 }}
                >
                  {i === marked && v > 0 ? <span className="absolute bottom-full left-1/2 mb-1 -translate-x-1/2 whitespace-nowrap font-semibold group-hover:invisible">{short(v)}</span> : null}
                </div>
                <span
                  className={`pointer-events-none invisible absolute top-0 z-10 whitespace-nowrap rounded-md bg-[var(--ink)] px-2 py-1 text-white group-hover:visible ${i < 3 ? "left-0" : i > 8 ? "right-0" : "left-1/2 -translate-x-1/2"}`}
                >
                  {MONTHS[i]}: {format(v)}
                </span>
              </div>
            ))}
          </div>
          <div className="mt-1 flex">
            {MONTHS.map((m, i) => (
              <span key={m} className={`flex-1 text-center ${selected && i === marked ? "font-bold" : ""}`}>
                {m[0]}
                <span className="hidden sm:inline">{m.slice(1, 3)}</span>
              </span>
            ))}
          </div>
        </div>
      </div>
      <details className="mt-2 print:hidden">
        <summary className="flex min-h-11 w-fit cursor-pointer items-center text-sm font-medium underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--teal)]">Show the numbers</summary>
        {table}
      </details>
      <div className="mt-4 hidden print:block">{table}</div>
    </div>
  );
}

// One bar per line with its number, e.g. Weather ====== 4
export function BarList({ items }: { items: Count[] }) {
  const max = Math.max(...items.map((i) => i.count), 1);
  return (
    <ul className="space-y-2">
      {items.map((i) => (
        <li key={i.label} className="grid grid-cols-[8rem_minmax(0,1fr)_2.5rem] items-center gap-3 sm:grid-cols-[10rem_minmax(0,1fr)_2.5rem]">
          <span className="[overflow-wrap:anywhere]">{i.label}</span>
          <span aria-hidden="true">
            <span className="block h-3 rounded-r bg-[var(--teal)] [print-color-adjust:exact]" style={{ width: `${(i.count / max) * 100}%` }} />
          </span>
          <span className="text-right font-semibold tabular-nums">{i.count}</span>
        </li>
      ))}
    </ul>
  );
}