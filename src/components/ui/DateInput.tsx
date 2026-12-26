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
import { format, isValid, parse, set, startOfDay } from "date-fns";
import { PiCalendarBlankFill } from "react-icons/pi";
import { CalendarPanel, type DateMode } from "./CalendarPanel";
import { TbCalendar, TbCalendarEvent } from "react-icons/tb";

interface DateInputProps extends Omit<
  React.InputHTMLAttributes<HTMLInputElement>,
  "type"
> {
  label?: string;
  labelClassName?: string;
  error?: string;
  helperText?: string;
  wrapperClassName?: string;
  /** What is chosen: a day, a whole month, or a day with a time. */
  mode?: DateMode;
  /** Time given to a day picked before any time is set, in datetime mode. */
  defaultTime?: string;
  /** Smaller control for use inside table rows. */
  dense?: boolean;
}

const DAY = "yyyy-MM-dd";
const MODES = {
  date: {
    type: "date",
    iso: DAY,
    isoPattern: /^\d{4}-\d{2}-\d{2}$/,
    shown: "dd/MM/yyyy",
    placeholder: "dd/mm/yyyy",
    height: 312,
  },
  month: {
    type: "month",
    iso: "yyyy-MM",
    isoPattern: /^\d{4}-\d{2}$/,
    shown: "MMM yyyy",
    placeholder: "mm/yyyy",
    height: 260,
  },
  datetime: {
    type: "datetime-local",
    iso: "yyyy-MM-dd'T'HH:mm",
    isoPattern: /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/,
    shown: "dd/MM/yyyy HH:mm",
    placeholder: "dd/mm/yyyy hh:mm",
    height: 354,
  },
} as const;
const POPUP_WIDTH = 264;
const GAP = 6;
const EDGE = 8;

function fromIso(value: unknown, mode: DateMode): Date | null {
  const { iso, isoPattern } = MODES[mode];
  if (typeof value !== "string" || !isoPattern.test(value)) return null;
  const date = parse(value, iso, new Date(2000, 0, 1));
  return isValid(date) ? date : null;
}

/**
 * Reads a complete typed date: 5/3/2026, 05-03-2026, 05.03.2026 or 2026-03-05.
 * Months also take 3/2026 or Mar 2026. Date and time needs both, e.g. 5/3/2026 17:30.
 */
function fromTyped(text: string, mode: DateMode): Date | null {
  const clean = text.trim();
  const iso = fromIso(clean, mode);
  if (iso) return iso;
  if (mode === "month") {
    const numbers = /^(\d{1,2})[/\-. ](\d{4})$/.exec(clean);
    if (numbers) return fromTyped(`1/${numbers[1]}/${numbers[2]}`, "date");
    if (!/^[a-z]{3,} \d{4}$/i.test(clean)) return null;
    const named = [
      parse(clean, "MMM yyyy", new Date(2000, 0, 1)),
      parse(clean, "MMMM yyyy", new Date(2000, 0, 1)),
    ];
    return (
      named.find((date) => isValid(date) && date.getFullYear() >= 1900) ?? null
    );
  }
  if (mode === "datetime") {
    const both = /^(\S+)[ ,]+(\d{1,2}):(\d{2})$/.exec(clean);
    const day = both && fromTyped(both[1], "date");
    if (!day || Number(both[2]) > 23 || Number(both[3]) > 59) return null;
    return set(day, { hours: Number(both[2]), minutes: Number(both[3]) });
  }
  const parts = /^(\d{1,2})[/\-. ](\d{1,2})[/\-. ](\d{4})$/.exec(clean);
  if (!parts || Number(parts[3]) < 1900) return null;
  const date = parse(
    `${parts[1]}/${parts[2]}/${parts[3]}`,
    "d/M/yyyy",
    new Date(2000, 0, 1),
  );
  return isValid(date) ? date : null;
}

const watched = new WeakSet<HTMLInputElement>();

/**
 * Reports values set directly on the element. Form libraries such as
 * react-hook-form do this when they fill or reset a form.
 */
function watchValue(node: HTMLInputElement, onSet: (value: string) => void) {
  if (watched.has(node)) return;
  watched.add(node);
  const current =
    Object.getOwnPropertyDescriptor(node, "value") ??
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value");
  Object.defineProperty(node, "value", {
    configurable: true,
    get: () => current?.get?.call(node) as string,
    set: (next: string) => {
      current?.set?.call(node, next);
      onSet(node.value);
    },
  });
}

/** Adds the separators while typing forwards: 26122026 becomes 26/12/2026. */
function withSeparators(text: string, mode: DateMode): string {
  if (!/^[\d/: ]+$/.test(text)) return text;
  if (mode === "month") {
    const next = text.replace(/^(\d{2})(?=\d)/, "$1/");
    return /^\d{2}$/.test(next) ? `${next}/` : next;
  }
  let next = text
    .replace(/^(\d{2})(?=\d)/, "$1/")
    .replace(/^(\d{1,2}\/\d{2})(?=\d)/, "$1/");
  if (/^(\d{2}|\d{1,2}\/\d{2})$/.test(next)) next += "/";
  if (mode === "datetime") {
    next = next
      .replace(/^(\d{1,2}\/\d{1,2}\/\d{4})(?=\d|$)/, "$1 ")
      .replace(/^(\S+ \d{2})(?=\d|$)/, "$1:");
  }
  return next;
}

function measurePopup(element: HTMLElement, height: number) {
  const rect = element.getBoundingClientRect();
  const below = rect.bottom + GAP;
  const above = rect.top - GAP - height;
  const fitsBelow = below + height <= window.innerHeight - EDGE;
  const top = fitsBelow
    ? below
    : above >= EDGE
      ? above
      : Math.max(EDGE, window.innerHeight - EDGE - height);
  const left = Math.max(
    EDGE,
    Math.min(rect.left, window.innerWidth - EDGE - POPUP_WIDTH),
  );
  return { top, left };
}

/**
 * Date field with its own calendar. The value and the change event stay the
 * same as the native input for the mode: 2026-12-26, 2026-12 or
 * 2026-12-26T17:30, or "" when empty.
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
      mode = "date",
      defaultTime = "09:00",
      dense = false,
      id,
      value,
      defaultValue,
      min,
      max,
      placeholder = MODES[mode].placeholder,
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
    const [popup, setPopup] = useState<{ top: number; left: number } | null>(
      null,
    );
    const [openedByKey, setOpenedByKey] = useState(false);
    const [nativeMessage, setNativeMessage] = useState<string | null>(null);
    const fieldRef = useRef<HTMLDivElement>(null);
    const textRef = useRef<HTMLInputElement>(null);
    const popupRef = useRef<HTMLDivElement>(null);
    const nativeRef = useRef<HTMLInputElement>(null);

    const { iso, shown, height, type } = MODES[mode];
    const open = popup !== null;
    const locked = Boolean(disabled || readOnly);
    const currentValue = isControlled ? String(value ?? "") : ownValue;
    const selected = fromIso(currentValue, mode);
    const minDate = fromIso(min, mode);
    const maxDate = fromIso(max, mode);
    const text = draft ?? (selected ? format(selected, shown) : "");

    const rangeMessage =
      selected && minDate && selected < minDate
        ? `Choose ${format(minDate, shown)} or later.`
        : selected && maxDate && selected > maxDate
          ? `Choose ${format(maxDate, shown)} or earlier.`
          : null;
    const message = error || rangeMessage || nativeMessage;

    const assignRef = (node: HTMLInputElement | null) => {
      nativeRef.current = node;
      if (node) {
        Object.defineProperty(node, "focus", {
          configurable: true,
          value: (options?: FocusOptions) => textRef.current?.focus(options),
        });
        if (!isControlled) {
          watchValue(node, (next) => {
            setDraft(null);
            setOwnValue(next);
          });
        }
      }
      if (typeof ref === "function") ref(node);
      else if (ref) ref.current = node;
      // The caller's ref may have filled the field in.
      if (node && !isControlled) setOwnValue(node.value);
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
      setPopup(measurePopup(fieldRef.current, height));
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

    const pickDay = (day: Date) => {
      if (mode !== "datetime") {
        choose(format(day, iso));
        return;
      }
      // The calendar stays open so that the time can be set.
      const [hours, minutes] = selected
        ? [selected.getHours(), selected.getMinutes()]
        : defaultTime.split(":").map(Number);
      setDraft(null);
      commit(format(set(day, { hours, minutes }), iso));
      textRef.current?.focus();
    };

    const onType = (event: React.ChangeEvent<HTMLInputElement>) => {
      let next = event.target.value;
      const atEnd = event.target.selectionStart === next.length;
      if (atEnd && next.length > text.length) next = withSeparators(next, mode);
      setDraft(next);
      if (next.trim() === "") commit("");
      else {
        const typed = fromTyped(next, mode);
        if (typed) commit(format(typed, iso));
      }
    };

    useLayoutEffect(() => {
      if (!open) return;
      const update = () => {
        if (fieldRef.current) setPopup(measurePopup(fieldRef.current, height));
      };
      window.addEventListener("resize", update);
      window.addEventListener("scroll", update, true);
      return () => {
        window.removeEventListener("resize", update);
        window.removeEventListener("scroll", update, true);
      };
    }, [open, height]);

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
              "block text-[0.8125rem] lg:text-[0.85rem] font-medium text-ink-500 mb-1 pl-2",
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
            inputMode={mode === "date" ? "numeric" : "text"}
            autoComplete="off"
            placeholder={placeholder}
            value={text}
            disabled={disabled}
            readOnly={readOnly}
            autoFocus={autoFocus}
            aria-label={ariaLabel}
            aria-labelledby={ariaLabelledBy}
            aria-describedby={
              clsx(ariaDescribedBy, (message || helperText) && messageId) ||
              undefined
            }
            aria-invalid={Boolean(message)}
            aria-required={required}
            onChange={onType}
            onClick={() => {
              if (!open) show(false);
            }}
            onBlur={(event) => {
              const next = event.relatedTarget;
              if (next instanceof Node && popupRef.current?.contains(next))
                return;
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
              "w-full rounded-[0.6rem] border transition-all duration-200 tracking-[0.01rem] font-medium",
              dense
                ? "py-1.5 pl-2.5 pr-8 text-xs"
                : "pl-2 lg:pl-4 pr-9 py-2 lg:py-2 text-xs lg:text-[0.83rem]",
              "focus:outline-none focus:ring-1",
              "disabled:bg-gray-100 disabled:cursor-not-allowed disabled:text-gray-500",
              message
                ? "border-red-500 focus:ring-red-500/30 bg-red-50 text-red-900 placeholder:text-red-300"
                : "border-gray-300 focus:border-primary-600 focus:ring-primary-600 placeholder:text-gray-400",
              !message && (dense ? "bg-white" : "bg-gray-50"),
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
              "absolute inset-y-0 right-0 flex items-center pl-1.5 transition-colors disabled:cursor-not-allowed disabled:text-gray-400",
              dense ? "pr-2.5" : "pr-3",
              open
                ? "text-primary-600"
                : "text-gray-500 enabled:hover:text-primary-600",
            )}
          >
            <TbCalendarEvent className="size-4" />
          </button>
          <input
            {...props}
            ref={assignRef}
            id={`${controlId}-value`}
            type={type}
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
              style={{
                ...popup,
                position: "fixed",
                width: POPUP_WIDTH,
                zIndex: 1200,
              }}
              className="rounded-2xl border border-gray-300 bg-white p-2.5 shadow-xl"
              // Keeps the cursor in the field while the mouse is used here.
              onMouseDown={(event) => event.preventDefault()}
              onKeyDown={onPopupKeyDown}
            >
              <CalendarPanel
                key={selected ? format(selected, DAY) : ""}
                mode={mode}
                selected={selected}
                min={minDate && startOfDay(minDate)}
                max={maxDate}
                autoFocus={openedByKey}
                required={required}
                onSelect={pickDay}
                onClear={() => choose("")}
                onTimeChange={(date) => {
                  setDraft(null);
                  commit(format(date, iso));
                }}
                onDone={() => close(true)}
              />
            </div>,
            document.body,
          )}
        {message && (
          <p id={messageId} className="pl-1.5 mt-1.5 text-sm text-red-600 font-medium">
            {message}
          </p>
        )}
        {helperText && !message && (
          <p id={messageId} className="pl-1.5 mt-1.5 text-sm text-gray-500">
            {helperText}
          </p>
        )}
      </div>
    );
  },
);

DateInput.displayName = "DateInput";

export default DateInput;
