import { useEffect, useId, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { FiX } from "react-icons/fi";
import { TbCheck } from "react-icons/tb";
import { useBodyScrollLock } from "@/hooks/useBodyScrollLock";
import { Button } from "./Button";

export type CenteredDialogProps = {
  open: boolean;
  title: string;
  description?: ReactNode;
  /** Optional form fields rendered between the description and the actions. */
  children?: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  onConfirm?: () => void;
  onClose: () => void;
  /** Use when the second button does more than close the dialog. It is then shown as a full button. */
  onCancel?: () => void;
  confirmDisabled?: boolean;
  loading?: boolean;
  loadingText?: string;
  tone?: "primary" | "danger";
  closeOnEscape?: boolean;
  closeOnBackdrop?: boolean;
};

/** Compact centred dialog for a short form or a decision. */
export function CenteredDialog({
  open,
  title,
  description,
  children,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  onConfirm,
  onClose,
  onCancel,
  confirmDisabled = false,
  loading = false,
  loadingText,
  tone = "primary",
  closeOnEscape = true,
  closeOnBackdrop = true,
}: CenteredDialogProps) {
  const titleId = useId();
  const descriptionId = useId();
  const panelRef = useRef<HTMLDivElement>(null);

  useBodyScrollLock(open);

  useEffect(() => {
    if (!open) return;
    const previousFocus = document.activeElement as HTMLElement | null;
    const frame = requestAnimationFrame(() => panelRef.current?.focus());
    return () => {
      cancelAnimationFrame(frame);
      if (previousFocus?.isConnected) previousFocus.focus();
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && closeOnEscape && !loading) onClose();
      if (event.key !== "Tab" || !panelRef.current) return;
      const controls = [
        ...panelRef.current.querySelectorAll<HTMLElement>(
          'button:not(:disabled), input:not(:disabled):not([tabindex="-1"]), textarea:not(:disabled), a[href], [tabindex="0"]',
        ),
      ].filter((element) => element.getClientRects().length > 0);
      const first = controls[0];
      const last = controls[controls.length - 1];
      const active = document.activeElement;
      if (event.shiftKey && (active === first || active === panelRef.current)) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [closeOnEscape, loading, onClose, open]);

  return createPortal(
    <AnimatePresence>
      {open ? (
        <motion.div
          key="centered-dialog"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-[250] flex items-center justify-center bg-ink-900/40 p-4 backdrop-blur-[0.15rem]"
          onMouseDown={(event) => {
            if (closeOnBackdrop && event.target === event.currentTarget && !loading) onClose();
          }}
        >
          <motion.div
            ref={panelRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            aria-describedby={description ? descriptionId : undefined}
            initial={{ opacity: 0, y: 10, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.98 }}
            transition={{ duration: 0.18 }}
            className="relative flex max-h-[92dvh] w-full max-w-xl flex-col rounded-3xl border border-ink-100 bg-white p-4 shadow-2xl focus:outline-none lg:rounded-[1.6rem] lg:p-5"
          >
            <h2
              id={titleId}
              className="shrink-0 pr-8 text-base font-bold text-secondary-600 sm:text-lg"
            >
              {title}
            </h2>
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="absolute right-3 top-3 rounded-lg p-1 text-ink-400 transition hover:bg-gray-100 hover:text-ink-700 disabled:opacity-50"
              aria-label="Close"
            >
              <FiX className="h-5 w-5" />
            </button>

            <div className="-mx-1 min-h-0 overflow-y-auto px-1 scrollbar-kanban">
              {description ? (
                <div id={descriptionId} className="mt-2 text-sm leading-relaxed text-ink-700">
                  {description}
                </div>
              ) : null}
              {children ? <div className="mt-4 space-y-4">{children}</div> : null}
            </div>

            <div className="mt-5 flex shrink-0 flex-wrap items-center gap-3">
              <Button
                rounded="full"
                variant={tone === "danger" ? "danger" : "primary"}
                onClick={onConfirm}
                disabled={confirmDisabled}
                isLoading={loading}
                loadingText={loadingText}
                icon={<TbCheck className="size-4" />}
              >
                {confirmLabel}
              </Button>
              {onCancel ? (
                <Button rounded="full" variant="secondary" disabled={loading} onClick={onCancel}>
                  {cancelLabel}
                </Button>
              ) : (
                <button
                  type="button"
                  onClick={onClose}
                  disabled={loading}
                  className="px-3 py-2 text-sm font-semibold text-brand-600 transition hover:text-brand-700 disabled:opacity-50"
                >
                  {cancelLabel}
                </button>
              )}
            </div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>,
    document.body,
  );
}

export default CenteredDialog;
