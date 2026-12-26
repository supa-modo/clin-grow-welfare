import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import clsx from "clsx";
import { FiX } from "react-icons/fi";
import { useBodyScrollLock } from "@/hooks/useBodyScrollLock";

/**
 * Centered dialog. Use `Modal` when the panel should slide in from the right.
 */
export type CentreModalSize = "sm" | "md" | "lg" | "xl" | "2xl";

const sizeToWidth: Record<CentreModalSize, string> = {
  sm: "max-w-md",
  md: "max-w-xl",
  lg: "max-w-3xl",
  xl: "max-w-5xl",
  "2xl": "max-w-6xl",
};

export type CentreModalProps = {
  open: boolean;
  title: ReactNode;
  subtitle?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  onClose: () => void;
  size?: CentreModalSize;
  className?: string;
  bodyClassName?: string;
  footerClassName?: string;
  closeOnEscape?: boolean;
  closeOnBackdrop?: boolean;
  layer?: number;
  /** "soft" matches CenteredDialog. Use it for forms and records too wide for that dialog. */
  variant?: "default" | "soft";
};

export function CentreModal({
  open,
  title,
  subtitle,
  children,
  footer,
  onClose,
  size = "lg",
  className,
  bodyClassName,
  footerClassName,
  closeOnEscape = true,
  closeOnBackdrop = true,
  layer = 200,
  variant = "default",
}: CentreModalProps) {
  const generatedTitleId = useId();
  const descriptionId = useId();
  const panelRef = useRef<HTMLElement>(null);
  const closeRef = useRef(onClose);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    closeRef.current = onClose;
  }, [onClose]);

  useBodyScrollLock(open);

  useEffect(() => {
    setMounted(true);
    return () => setMounted(false);
  }, []);

  useEffect(() => {
    if (!open || !mounted) return;
    const previousFocus = document.activeElement as HTMLElement | null;
    const frame = requestAnimationFrame(() => panelRef.current?.focus());
    const onKey = (event: KeyboardEvent) => {
      const panels = [
        ...document.querySelectorAll<HTMLElement>('[role="dialog"]'),
      ];
      if (panels[panels.length - 1] !== panelRef.current) return;
      if (event.key === "Escape" && closeOnEscape) {
        event.preventDefault();
        closeRef.current();
      }
      if (event.key !== "Tab") return;
      const controls = [
        ...(panelRef.current?.querySelectorAll<HTMLElement>(
          'button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), a[href], [tabindex="0"]',
        ) ?? []),
      ].filter((element) => element.getClientRects().length > 0);
      const first = controls[0];
      const last = controls[controls.length - 1];
      if (!first) {
        event.preventDefault();
        panelRef.current?.focus();
      } else if (
        event.shiftKey &&
        (document.activeElement === first ||
          document.activeElement === panelRef.current)
      ) {
        event.preventDefault();
        last?.focus();
      } else if (
        !event.shiftKey &&
        (document.activeElement === last ||
          document.activeElement === panelRef.current)
      ) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("keydown", onKey);
      if (previousFocus?.isConnected) previousFocus.focus();
    };
  }, [closeOnEscape, mounted, open]);

  if (!mounted) return null;
  const soft = variant === "soft";

  return createPortal(
    <AnimatePresence>
      {open ? (
        <motion.div
          key="centre-modal"
          className="fixed inset-0 flex items-center justify-center p-2 lg:p-4"
          style={{ zIndex: layer }}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          role="presentation"
        >
          <div
            className={clsx(
              "absolute inset-0",
              soft
                ? "bg-ink-900/40 backdrop-blur-[0.15rem]"
                : "bg-slate-900/60 backdrop-blur-[2px]",
            )}
            onMouseDown={(event) => {
              if (closeOnBackdrop && event.target === event.currentTarget)
                onClose();
            }}
          />
          <motion.section
            ref={panelRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-labelledby={generatedTitleId}
            aria-describedby={subtitle ? descriptionId : undefined}
            initial={{ opacity: 0, scale: 0.97, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.98, y: 6 }}
            transition={{ type: "spring", damping: 28, stiffness: 360 }}
            className={clsx(
              "relative z-10 flex max-h-[min(92dvh,960px)] w-full flex-col overflow-hidden bg-white",
              soft
                ? "rounded-3xl border border-ink-100 shadow-2xl focus:outline-none lg:rounded-[1.6rem]"
                : "rounded-2xl shadow-[0_24px_70px_-28px_rgba(15,23,42,0.55)] ring-1 ring-slate-900/10",
              sizeToWidth[size],
              className,
            )}
            onMouseDown={(event) => event.stopPropagation()}
          >
            <header
              className={clsx(
                "flex shrink-0 items-start justify-between gap-4 px-5 sm:px-6",
                soft ? "pb-3 pt-5" : "border-b border-slate-100 py-4",
              )}
            >
              <div className="flex min-w-0 flex-col gap-1 pt-0.5 lg:flex-row lg:items-center lg:gap-3">
                <h2
                  id={generatedTitleId}
                  className={clsx(
                    "text-base text-secondary-600 lg:text-lg",
                    soft ? "font-bold" : "font-extrabold",
                  )}
                >
                  {title}
                </h2>
                {subtitle ? (
                  <>
                    <div className="hidden h-4 w-px bg-gray-300 lg:block" />
                    <p
                      id={descriptionId}
                      className="text-[0.875rem] leading-relaxed text-slate-600 lg:text-sm"
                    >
                      {subtitle}
                    </p>
                  </>
                ) : null}
              </div>
              <button
                type="button"
                onClick={onClose}
                className="-mr-1.5 -mt-1 shrink-0 rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-200"
                aria-label="Close"
              >
                <FiX className="h-5 w-5" />
              </button>
            </header>

            <div
              className={clsx(
                "min-h-0 shrink overflow-y-auto overscroll-contain px-5 scrollbar-kanban sm:px-6",
                soft ? "pb-6 pt-1" : "py-5",
                bodyClassName,
              )}
            >
              {children}
            </div>

            {footer ? (
              <footer
                className={clsx(
                  "flex shrink-0 items-center justify-end gap-2.5 border-t border-slate-100 bg-white px-5 py-3 lg:px-6",
                  footerClassName,
                )}
              >
                {footer}
              </footer>
            ) : null}
          </motion.section>
        </motion.div>
      ) : null}
    </AnimatePresence>,
    document.body,
  );
}

export default CentreModal;
