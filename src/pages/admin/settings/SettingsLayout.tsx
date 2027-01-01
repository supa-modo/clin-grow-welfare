import { useEffect, useRef, type ReactNode } from "react";
import clsx from "clsx";
import { FaSave } from "react-icons/fa";
import { useBlocker } from "react-router-dom";
import { Button } from "@/components/ui/Button";
import { NotificationModal } from "@/components/ui/NotificationModal";

export type SettingsNavItem<T extends string> = {
  id: T;
  label: string;
  description: string;
  icon: ReactNode;
};

/** Settings menu on the left, or across the top on small screens, with the open section beside it. */
export function SettingsLayout<T extends string>({
  items,
  activeId,
  hasChanges,
  onSelect,
  children,
}: {
  items: SettingsNavItem<T>[];
  activeId: T;
  hasChanges: (id: T) => boolean;
  onSelect: (id: T) => void;
  children: ReactNode;
}) {
  return (
    <div className="grid min-w-0 items-start gap-5 lg:grid-cols-[17rem_minmax(0,1fr)]">
      <nav
        aria-label="Settings sections"
        className="flex min-w-0 gap-1 overflow-x-auto rounded-[1.1rem] border border-gray-300 bg-white p-2 shadow-sm lg:sticky lg:top-4 lg:flex-col"
      >
        {items.map((item) => {
          const active = item.id === activeId;
          return (
            <button
              key={item.id}
              type="button"
              aria-current={active ? "page" : undefined}
              onClick={() => onSelect(item.id)}
              className={clsx(
                "flex shrink-0 cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary-500",
                active
                  ? "bg-gray-200 text-primary-900"
                  : "text-gray-700 hover:bg-gray-100",
              )}
            >
              <span
                aria-hidden
                className={clsx(
                  "text-base",
                  active ? "text-gray-800" : "text-gray-600",
                )}
              >
                {item.icon}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block whitespace-nowrap text-[0.8rem] font-bold lg:text-sm">
                  {item.label}
                </span>
                <span className="hidden text-[0.8rem] text-gray-700 lg:block">
                  {item.description}
                </span>
              </span>
              {hasChanges(item.id) ? (
                <span
                  title="Changes not saved"
                  className="h-2 w-2 shrink-0 rounded-full bg-amber-500"
                />
              ) : null}
            </button>
          );
        })}
      </nav>
      <div className="min-w-0 space-y-5">{children}</div>
    </div>
  );
}

/** The bar that appears while there are changes to save. */
export function UnsavedChanges({
  message,
  saving,
  invalid,
  onDiscard,
  onSave,
}: {
  message: string;
  saving: boolean;
  invalid: boolean;
  onDiscard: () => void;
  onSave: () => void;
}) {
  return (
    <div
      role="status"
      className="sticky bottom-4 z-20 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-3 shadow-xl"
    >
      <p className="text-xs font-semibold text-slate-700">{message}</p>
      <div className="flex gap-2">
        <Button
          size="sm"
          rounded="full"
          variant="secondary"
          disabled={saving}
          onClick={onDiscard}
        >
          Discard
        </Button>
        <Button
          size="sm"
          rounded="full"
          icon={<FaSave className="h-3.5 w-3.5" />}
          isLoading={saving}
          disabled={invalid}
          onClick={onSave}
        >
          Save changes
        </Button>
      </div>
    </div>
  );
}

/** Asks before leaving the page with unsaved changes. The router allows one of these at a time. */
export function LeaveWarning({ dirty }: { dirty: boolean }) {
  const leaving = useRef(false);
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      dirty && currentLocation.pathname !== nextLocation.pathname,
  );

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  return (
    <NotificationModal
      isOpen={blocker.state === "blocked"}
      title="Leave without saving?"
      message="Your changes to the settings have not been saved."
      confirmText="Leave page"
      cancelText="Stay"
      onConfirm={() => {
        leaving.current = true;
        blocker.proceed?.();
      }}
      onClose={() => {
        // The modal also closes after a confirm. Resetting then would block the Back button again.
        if (!leaving.current) blocker.reset?.();
        leaving.current = false;
      }}
    />
  );
}
