import type { ReactNode } from "react";

export function SettingsPanel({
  title,
  description,
  action,
  children,
}: {
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="overflow-hidden rounded-[1.2rem] border border-ink-100 bg-white shadow-sm">
      <header className="flex flex-wrap items-start justify-between gap-3 border-b border-ink-100 px-5 py-4">
        <div className="min-w-0 max-w-3xl flex-1">
          <h2 className="text-sm font-extrabold text-primary-800 lg:text-[0.95rem]">
            {title}
          </h2>
          {description ? (
            <p className="mt-1 text-xs leading-relaxed text-ink-500 lg:text-[0.875rem]">
              {description}
            </p>
          ) : null}
        </div>
        {action}
      </header>
      <div className="divide-y divide-ink-100">{children}</div>
    </section>
  );
}

export function SettingRow({
  title,
  help,
  error,
  changed,
  children,
}: {
  title: string;
  help?: ReactNode;
  error?: string | null;
  changed?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:gap-8">
      <div className="min-w-0 max-w-xl">
        <p className="flex flex-wrap items-center gap-2 text-sm font-bold text-ink-800 lg:text-[0.95rem]">
          {title}
          {changed ? (
            <span className="rounded-full border border-amber-500 bg-amber-100 px-2.5 py-0.5 text-[0.75rem] font-bold text-amber-800">
              Not saved
            </span>
          ) : null}
        </p>
        {help ? (
          <p className="mt-0.5 text-xs leading-relaxed text-ink-500 lg:text-[0.875rem]">
            {help}
          </p>
        ) : null}
        {error ? (
          <p role="alert" className="mt-1 text-xs font-semibold text-red-600">
            {error}
          </p>
        ) : null}
      </div>
      <div className="flex shrink-0 items-center gap-2 sm:justify-end">
        {children}
      </div>
    </div>
  );
}
