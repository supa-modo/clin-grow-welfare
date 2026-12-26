import clsx from "clsx";
import type { ReactNode } from "react";

export type TotalsColumn<T> = {
  key: string;
  header: string;
  render: (row: T) => ReactNode;
  /** Shown in the last row of the table. */
  total?: ReactNode;
  align?: "left" | "right";
  strong?: boolean;
};

/** Numbered table of amounts with a totals row at the foot. */
export function TotalsTable<T>({
  columns,
  rows,
  getRowKey,
  caption,
  emptyMessage,
  totalLabel = "Total",
}: {
  columns: TotalsColumn<T>[];
  rows: T[];
  getRowKey: (row: T) => string;
  caption: string;
  emptyMessage: string;
  totalLabel?: string;
}) {
  if (!rows.length)
    return <p className="py-12 text-center text-sm text-ink-500">{emptyMessage}</p>;
  const hasTotals = columns.some((column) => column.total !== undefined);
  return (
    <div className="overflow-x-auto rounded-b-2xl scrollbar-kanban">
      <table className="min-w-full text-sm">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="border-b border-ink-200 bg-ink-50 text-xs text-ink-600">
            <th scope="col" className="w-12 py-2.5 pl-5 pr-2 text-left font-semibold">
              #
            </th>
            {columns.map((column) => (
              <th
                key={column.key}
                scope="col"
                className={clsx(
                  "whitespace-nowrap px-3 py-2.5 font-semibold last:pr-5",
                  column.align === "right" ? "text-right" : "text-left",
                )}
              >
                {column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-ink-100">
          {rows.map((row, index) => (
            <tr key={getRowKey(row)} className="transition hover:bg-ink-50/70">
              <td className="py-3 pl-5 pr-2 text-xs tabular-nums text-ink-500">{index + 1}</td>
              {columns.map((column) => (
                <td
                  key={column.key}
                  className={clsx(
                    "px-3 py-3 last:pr-5",
                    column.align === "right"
                      ? "whitespace-nowrap text-right tabular-nums"
                      : "text-left",
                    column.strong ? "font-semibold text-ink-900" : "text-ink-700",
                  )}
                >
                  {column.render(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
        {hasTotals ? (
          <tfoot>
            <tr className="border-t-2 border-ink-200 bg-ink-50 font-bold text-ink-900">
              <td />
              {columns.map((column, index) => (
                <td
                  key={column.key}
                  className={clsx(
                    "whitespace-nowrap px-3 py-3 last:pr-5",
                    column.align === "right" ? "text-right tabular-nums" : "text-left",
                  )}
                >
                  {index === 0 ? totalLabel : column.total}
                </td>
              ))}
            </tr>
          </tfoot>
        ) : null}
      </table>
    </div>
  );
}

/** Member name with the membership number under it. */
export function MemberCell({ name, number }: { name: string; number?: string }) {
  return (
    <div className="min-w-36">
      <p className="font-semibold text-ink-900">{name}</p>
      {number ? <p className="text-xs text-ink-500">{number}</p> : null}
    </div>
  );
}
