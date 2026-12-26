import type { ReactNode } from "react";
import clsx from "clsx";

/** White block with an optional heading row. The base for grouped content on pages and in dialogs. */
export function Panel({
  title,
  description,
  action,
  children,
  className,
  bodyClassName,
}: {
  title?: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <section
      className={clsx(
        "min-w-0 rounded-2xl border border-ink-200/80 bg-white",
        className,
      )}
    >
      {title || action ? (
        <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2 px-4 pt-4 sm:px-5">
          <div className="min-w-0 flex items-center gap-3">
            {title ? (
              <h3 className="text-sm font-bold text-amber-800">{title}</h3>
            ) : null}
            <div className="w-px h-4 bg-gray-300" />
            {description ? (
              <p className="text-[0.8rem] text-gray-600">{description}</p>
            ) : null}
          </div>
          {action ? <div className="shrink-0">{action}</div> : null}
        </div>
      ) : null}
      <div className={clsx(bodyClassName ?? "px-4 py-4 sm:px-5")}>
        {children}
      </div>
    </section>
  );
}

export type Fact = { label: string; value?: ReactNode; wide?: boolean };

/** Label and value pairs without boxes around each one. */
export function FactList({
  facts,
  columns = 2,
  className,
}: {
  facts: Fact[];
  columns?: 1 | 2 | 3 | 4;
  className?: string;
}) {
  return (
    <dl
      className={clsx(
        "grid gap-x-6 gap-y-4",
        columns === 2 && "sm:grid-cols-2",
        columns === 3 && "sm:grid-cols-2 lg:grid-cols-3",
        columns === 4 && "sm:grid-cols-2 lg:grid-cols-4",
        className,
      )}
    >
      {facts.map((fact) => (
        <div
          key={fact.label}
          className={clsx("min-w-0", fact.wide && "sm:col-span-full")}
        >
          <dt className="text-xs text-ink-500">{fact.label}</dt>
          <dd className="mt-0.5 break-words text-sm font-semibold text-ink-900">
            {fact.value || "—"}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export type Figure = {
  label: string;
  value: ReactNode;
  note?: ReactNode;
  tone?: "default" | "positive" | "warning" | "danger";
};

const figureTone = {
  default: "text-ink-900",
  positive: "text-primary-700",
  warning: "text-amber-700",
  danger: "text-red-700",
};

/** A row of related amounts in one block, divided by lines. */
export function FigureStrip({
  figures,
  className,
}: {
  figures: Figure[];
  className?: string;
}) {
  return (
    <dl
      className={clsx(
        "grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-ink-200/80 bg-ink-200/70",
        figures.length === 3 &&
          "lg:grid-cols-3 [&>*:last-child]:col-span-2 lg:[&>*:last-child]:col-span-1",
        figures.length === 4 && "lg:grid-cols-4",
        className,
      )}
    >
      {figures.map((figure) => (
        <div key={figure.label} className="min-w-0 bg-white px-4 py-3">
          <dt className="text-xs text-ink-500">{figure.label}</dt>
          <dd
            className={clsx(
              "mt-1 wrap-break-word text-base font-extrabold font-googleflex tracking-[0.02rem] md:text-lg",
              figureTone[figure.tone ?? "default"],
            )}
          >
            {figure.value}
          </dd>
          {/* {figure.note ? (
            <dd className="mt-0.5 text-xs text-ink-500">{figure.note}</dd>
          ) : null} */}
        </div>
      ))}
    </dl>
  );
}

export type StatementLine = {
  label: string;
  value: ReactNode;
  note?: string;
  total?: boolean;
};

/** Amounts listed one under another, ending in a total, like a page of accounts. */
export function Statement({ lines }: { lines: StatementLine[] }) {
  return (
    <dl className="divide-y divide-ink-100">
      {lines.map((line) => (
        <div
          key={line.label}
          className={clsx(
            "flex items-baseline justify-between gap-4 py-2.5 first:pt-0 last:pb-0",
            line.total && "font-bold",
          )}
        >
          <dt className="min-w-0 text-sm text-ink-700">
            <span className={clsx(line.total && "text-ink-900")}>
              {line.label}
            </span>
            {line.note ? (
              <span className="block text-xs font-normal text-ink-500">
                {line.note}
              </span>
            ) : null}
          </dt>
          <dd
            className={clsx(
              "shrink-0 text-sm tabular-nums text-ink-900",
              line.total ? "font-bold" : "font-semibold",
            )}
          >
            {line.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** Round badge with a person's initials. */
export function Initials({
  name,
  size = "md",
}: {
  name: string;
  size?: "md" | "lg";
}) {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const letters =
    (words[0]?.[0] ?? "") +
    (words.length > 1 ? (words[words.length - 1]?.[0] ?? "") : "");
  return (
    <span
      aria-hidden
      className={clsx(
        "grid shrink-0 place-items-center rounded-full bg-primary-100 font-bold uppercase text-primary-800",
        size === "md" ? "h-10 w-10 text-xs" : "h-14 w-14 text-base",
      )}
    >
      {letters || "?"}
    </span>
  );
}
