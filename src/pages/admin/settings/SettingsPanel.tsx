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
    <section className="overflow-hidden rounded-[1.2rem] border border-gray-300 bg-white shadow-sm">
      <header className="flex flex-wrap items-start justify-between gap-3 border-b border-gray-200 px-5 py-4">
        {/* A description too long for the title's line moves below it. Its divider then falls outside this box and is hidden. */}
        <div className="flex min-w-[14rem] max-w-2xl flex-1 flex-wrap items-center gap-y-1 overflow-hidden">
          <h2 className="mr-6 text-sm font-extrabold text-amber-700 lg:text-[0.9rem]">
            {title}
          </h2>
          {description ? (
            <p className="relative -ml-3 pl-3 text-xs leading-relaxed text-gray-600 before:absolute before:left-0 before:top-1/2 before:h-4 before:w-px before:-translate-y-1/2 before:bg-gray-400 lg:text-[0.8rem]">
              {description}
            </p>
          ) : null}
        </div>
        {action}
      </header>
      <div className="divide-y divide-gray-200/80">{children}</div>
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
        <p className="flex items-center gap-2 text-sm font-bold text-gray-700 lg:text-[0.9rem]">
          {title}
          {changed ? (
            <span className="shrink-0 rounded-full border border-amber-500 bg-amber-100 px-3 text-xs font-bold text-amber-800">
              Not saved
            </span>
          ) : null}
        </p>
        {help ? (
          <p className="mt-0.5 text-xs leading-relaxed text-gray-600 lg:text-[0.8rem]">
            {help}
          </p>
        ) : null}
        {error ? (
          <p
            role="alert"
            className="mt-1 text-xs font-semibold text-red-600 lg:text-[0.8rem]"
          >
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

/** A line of plain text inside a panel. */
export const PanelNote = ({ children }: { children: ReactNode }) => (
  <p className="px-5 py-4 text-xs leading-relaxed text-gray-600 lg:text-[0.8rem]">
    {children}
  </p>
);
