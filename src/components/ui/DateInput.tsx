import React, {
  forwardRef,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { clsx } from "clsx";
import { format, isValid, parse } from "date-fns";
import { PiCalendarBlankFill } from "react-icons/pi";
import { CalendarPanel } from "./CalendarPanel";

interface DateInputProps extends Omit<
  React.InputHTMLAttributes<HTMLInputElement>,
  "type"
> {
  label?: string;
  labelClassName?: string;
  error?: string;
  helperText?: string;
  wrapperClassName?: string;
}

const ISO = "yyyy-MM-dd";
const SHOWN = "dd/MM/yyyy";
const POPUP_WIDTH = 264;
const POPUP_HEIGHT = 312;
const GAP = 6;
const EDGE = 8;

function fromIso(value: unknown): Date | null {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = parse(value, ISO, new Date(2000, 0, 1));
  return isValid(date) ? date : null;
}

/** Reads a complete typed date: 5/3/2026, 05-03-2026, 05.03.2026 or 2026-03-05. */
function fromTyped(text: string): Date | null {
  const clean = text.trim();
  const iso = fromIso(clean);
  if (iso) return iso;
  const parts = /^(\d{1,2})[/\-. ](\d{1,2})[/\-. ](\d{4})$/.exec(clean);
  if (!parts || Number(parts[3]) < 1900) return null;
  const date = parse(`${parts[1]}/${parts[2]}/${parts[3]}`, "d/M/yyyy", new Date(2000, 0, 1));
  return isValid(date) ? date : null;
}

function measurePopup(element: HTMLElement) {
  const rect = element.getBoundingClientRect();
  const below = rect.bottom + GAP;
  const above = rect.top - GAP - POPUP_HEIGHT;
  const fitsBelow = below + POPUP_HEIGHT <= window.innerHeight - EDGE;
  const top = fitsBelow
    ? below
    : above >= EDGE
      ? above
      : Math.max(EDGE, window.innerHeight - EDGE - POPUP_HEIGHT);
  const left = Math.max(
    EDGE,
    Math.min(rect.left, window.innerWidth - EDGE - POPUP_WIDTH),
  );
  return { top, left };
}

/**
 * Date field with its own calendar. The value and the change event stay the
 * same as a native date input: an ISO date such as 2026-12-26, or "".
 */
const DateInput = forwardRef<HTMLInputElement, DateInputProps>(
  (
    {
      label,
      labelClassName,
      error,
      helperText,
      className,
      wrapperClassName,
      id,
      value,
      defaultValue,
      min,
      max,
      placeholder = "dd/mm/yyyy",
      disabled,
      readOnly,
      required,
      autoFocus,
      onChange,
      onBlur,
      onInvalid,
      "aria-label": ariaLabel,
      "aria-labelledby": ariaLabelledBy,
      "aria-describedby": ariaDescribedBy,
      ...props
    },
    ref,
  ) => {
    const generatedId = useId();
    const controlId = id ?? generatedId;
    const popupId = `${controlId}-calendar`;
    const messageId = `${controlId}-message`;
    const isControlled = value !== undefined;
    const [ownValue, setOwnValue] = useState(String(defaultValue ?? ""));
    /** Text being typed. Null when the field shows the saved value. */
    const [draft, setDraft] = useState<string | null>(null);
    const [popup, setPopup] = useState<{ top: number; left: number } | null>(null);
    const [openedByKey, setOpenedByKey] = useState(false);
    const [nativeMessage, setNativeMessage] = useState<string | null>(null);
    const fieldRef = useRef<HTMLDivElement>(null);
    const textRef = useRef<HTMLInputElement>(null);
    const popupRef = useRef<HTMLDivElement>(null);
    const nativeRef = useRef<HTMLInputElement>(null);

    const open = popup !== null;
    const locked = Boolean(disabled || readOnly);
    const currentValue = isControlled ? String(value ?? "") : ownValue;
    const selected = fromIso(currentValue);
    const minDate = fromIso(min);
    const maxDate = fromIso(max);
    const text = draft ?? (selected ? format(selected, SHOWN) : "");

    const rangeMessage =
      selected && minDate && selected < minDate
        ? `Choose ${format(minDate, SHOWN)} or later.`
        : selected && maxDate && selected > maxDate
          ? `Choose ${format(maxDate, SHOWN)} or earlier.`
          : null;
    const message = error || rangeMessage || nativeMessage;

    const assignRef = (node: HTMLInputElement | null) => {
      nativeRef.current = node;
      if (node) {
        Object.defineProperty(node, "focus", {
          configurable: true,
          value: (options?: FocusOptions) => textRef.current?.focus(options),
        });
      }
      if (typeof ref === "function") ref(node);
      else if (ref) ref.current = node;
    };

    /** Sends the value through the native input so onChange gets a real event. */
    const commit = (next: string) => {
      const element = nativeRef.current;
      setNativeMessage(null);
      if (!element || next === currentValue) return;
      Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        "value",
      )?.set?.call(element, next);
      element.dispatchEvent(new Event("input", { bubbles: true }));
    };

    const show = (byKey: boolean) => {
      if (locked || !fieldRef.current) return;
      setOpenedByKey(byKey);
      setPopup(measurePopup(fieldRef.current));
    };

    const close = (returnFocus = false) => {
      setPopup(null);
      if (returnFocus) textRef.current?.focus();
    };

    const choose = (next: string) => {
      setDraft(null);
      commit(next);
      close(true);
    };

    const onType = (event: React.ChangeEvent<HTMLInputElement>) => {
      let next = event.target.value;
      const atEnd = event.target.selectionStart === next.length;
      // Adds the slashes while typing forwards: 26122026 becomes 26/12/2026.
      if (atEnd && next.length > text.length && /^[\d/]+$/.test(next)) {
        next = next
          .replace(/^(\d{2})(?=\d)/, "$1/")
          .replace(/^(\d{1,2}\/\d{2})(?=\d)/, "$1/");
        if (/^(\d{2}|\d{1,2}\/\d{2})$/.test(next)) next += "/";
      }
      setDraft(next);
      if (next.trim() === "") commit("");
      else {
        const typed = fromTyped(next);
        if (typed) commit(format(typed, ISO));
      }
    };

    useLayoutEffect(() => {
      if (!open) return;
      const update = () => {
        if (fieldRef.current) setPopup(measurePopup(fieldRef.current));
      };
      window.addEventListener("resize", update);
      window.addEventListener("scroll", update, true);
      return () => {
        window.removeEventListener("resize", update);
        window.removeEventListener("scroll", update, true);
      };
    }, [open]);

    useEffect(() => {
      if (!open) return;
      const onPointerDown = (event: MouseEvent) => {
        const target = event.target as Node;
        if (fieldRef.current?.contains(target)) return;
        if (popupRef.current?.contains(target)) return;
        setPopup(null);
      };
      document.addEventListener("mousedown", onPointerDown);
      return () => document.removeEventListener("mousedown", onPointerDown);
    }, [open]);

    const onPopupKeyDown = (event: React.KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation(); // An open dialog behind the calendar stays open.
        close(true);
      } else if (event.key === "Tab") {
        const controls = [
          ...(popupRef.current?.querySelectorAll<HTMLElement>(
            'button:not(:disabled):not([tabindex="-1"])',
          ) ?? []),
        ];
        const index = controls.indexOf(document.activeElement as HTMLElement);
        const next = index + (event.shiftKey ? -1 : 1);
        event.preventDefault();
        event.stopPropagation();
        controls[(next + controls.length) % controls.length]?.focus();
      }
    };

    return (
      <div className={clsx("w-full", wrapperClassName)}>
        {label && (
          <label
            htmlFor={controlId}
            className={clsx(
              "block text-[0.8125rem] lg:text-[0.875rem] font-medium text-ink-500 mb-1 pl-2",
              labelClassName,
            )}
          >
            {label}
            {required && <span className="text-red-500 ml-1">*</span>}
          </label>
        )}
        <div className="relative" ref={fieldRef}>
          <input
            ref={textRef}
            id={controlId}
            type="text"
            inputMode="numeric"
            autoComplete="off"
            placeholder={placeholder}
            value={text}
            disabled={disabled}
            readOnly={readOnly}
            autoFocus={autoFocus}
            aria-label={ariaLabel}
            aria-labelledby={ariaLabelledBy}
            aria-describedby={
              clsx(ariaDescribedBy, (message || helperText) && messageId) || undefined
            }
            aria-invalid={Boolean(message)}
            aria-required={required}
            onChange={onType}
            onClick={() => {
              if (!open) show(false);
            }}
            onBlur={(event) => {
              const next = event.relatedTarget;
              if (next instanceof Node && popupRef.current?.contains(next)) return;
              setDraft(null);
              nativeRef.current?.dispatchEvent(
                new FocusEvent("focusout", { bubbles: true }),
              );
            }}
            onKeyDown={(event) => {
              if (event.key === "ArrowDown") {
                event.preventDefault();
                if (!open) show(true);
                else
                  popupRef.current
                    ?.querySelector<HTMLElement>('[data-active="true"]')
                    ?.focus();
              } else if (event.key === "Escape" && open) {
                event.preventDefault();
                event.stopPropagation();
                close();
              } else if (event.key === "Enter" && open) {
                event.preventDefault();
                setDraft(null);
                close();
              } else if (event.key === "Tab") {
                close();
              }
            }}
            className={clsx(
              "w-full pl-2 lg:pl-4 pr-9 py-2 lg:py-2 rounded-[0.6rem] border transition-all duration-200 text-xs lg:text-sm",
              "focus:outline-none focus:ring-1",
              "disabled:bg-gray-100 disabled:cursor-not-allowed disabled:text-gray-500",
              message
                ? "border-red-500 focus:ring-red-500/30 bg-red-50 text-red-900 placeholder:text-red-300"
                : "border-gray-300 focus:border-primary-600 focus:ring-primary-600 bg-gray-50 placeholder:text-gray-400",
              className,
            )}
          />
          <button
            type="button"
            tabIndex={-1}
            disabled={locked}
            aria-label="Open calendar"
            aria-haspopup="dialog"
            aria-expanded={open}
            aria-controls={open ? popupId : undefined}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => {
              textRef.current?.focus();
              if (open) close();
              else show(false);
            }}
            className={clsx(
              "absolute inset-y-0 right-0 flex items-center pl-1.5 pr-3 transition-colors disabled:cursor-not-allowed disabled:text-gray-400",
              open ? "text-primary-600" : "text-gray-500 enabled:hover:text-primary-600",
            )}
          >
            <PiCalendarBlankFill className="size-4" />
          </button>
          <input
            {...props}
            ref={assignRef}
            id={`${controlId}-value`}
            type="date"
            min={min}
            max={max}
            required={required}
            disabled={disabled}
            readOnly={readOnly}
            tabIndex={-1}
            aria-hidden="true"
            className="pointer-events-none sr-only bottom-0 left-0"
            value={isControlled ? currentValue : undefined}
            defaultValue={isControlled ? undefined : defaultValue}
            onChange={(event) => {
              if (!isControlled) setOwnValue(event.target.value);
              onChange?.(event);
            }}
            onBlur={onBlur}
            onInvalid={(event) => {
              event.preventDefault();
              setNativeMessage(event.currentTarget.validationMessage);
              textRef.current?.focus();
              onInvalid?.(event);
            }}
          />
        </div>
        {popup &&
          createPortal(
            <div
              ref={popupRef}
              id={popupId}
              role="dialog"
              aria-label={`Calendar${label || ariaLabel ? ` for ${label ?? ariaLabel}` : ""}`}
              style={{ ...popup, position: "fixed", width: POPUP_WIDTH, zIndex: 1200 }}
              className="rounded-2xl border border-gray-300 bg-white p-2.5 shadow-xl"
              // Keeps the cursor in the field while the mouse is used here.
              onMouseDown={(event) => event.preventDefault()}
              onKeyDown={onPopupKeyDown}
            >
              <CalendarPanel
                key={currentValue}
                selected={selected}
                min={minDate}
                max={maxDate}
                autoFocus={openedByKey}
                required={required}
                onSelect={(date) => choose(format(date, ISO))}
                onClear={() => choose("")}
              />
            </div>,
            document.body,
          )}
        {message && (
          <p id={messageId} className="mt-1.5 text-sm text-red-600 font-medium">
            {message}
          </p>
        )}
        {helperText && !message && (
          <p id={messageId} className="mt-1.5 text-sm text-gray-500">{helperText}</p>
        )}
      </div>
    );
  },
);

DateInput.displayName = "DateInput";

export default DateInput;
