import clsx from "clsx";
import type { ReactNode } from "react";

export type BarListItem = {
  key: string;
  label: string;
  value: number;
  /** Text shown at the end of the row. */
  display: ReactNode;
  note?: ReactNode;
  barClassName?: string;
};

/** Amounts compared as horizontal bars, each with its name and figure. */
export function BarList({
  items,
  emptyMessage,
  className,
}: {
  items: BarListItem[];
  emptyMessage: string;
  className?: string;
}) {
  const largest = Math.max(0, ...items.map((item) => item.value));
  if (!items.length)
    return <p className="py-8 text-center text-sm text-ink-500">{emptyMessage}</p>;
  return (
    <ul className={clsx("space-y-3.5", className)}>
      {items.map((item) => {
        const width = largest > 0 ? Math.max(0, (item.value / largest) * 100) : 0;
        return (
          <li key={item.key}>
            <div className="flex items-baseline justify-between gap-4 text-sm">
              <span className="min-w-0 truncate text-ink-700">
                {item.label}
                {item.note ? (
                  <span className="ml-2 text-xs text-ink-500">{item.note}</span>
                ) : null}
              </span>
              <span
                className={clsx(
                  "shrink-0 font-semibold tabular-nums",
                  item.value < 0 ? "text-red-700" : "text-ink-900",
                )}
              >
                {item.display}
              </span>
            </div>
            <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-ink-100">
              <div
                className={clsx("h-full rounded-r-[4px]", item.barClassName ?? "bg-primary-700")}
                style={{ width: `${width > 0 ? Math.max(width, 1.5) : 0}%` }}
              />
            </div>
          </li>
        );
      })}
    </ul>
  );
}
