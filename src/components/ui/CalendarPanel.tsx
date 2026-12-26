import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { clsx } from "clsx";
import {
  addDays,
  addMonths,
  addYears,
  endOfMonth,
  endOfWeek,
  endOfYear,
  format,
  isSameDay,
  isSameMonth,
  isSameYear,
  setHours,
  setMinutes,
  startOfDay,
  startOfMonth,
  startOfWeek,
  startOfYear,
} from "date-fns";
import { PiCaretDownFill, PiCaretLeftBold, PiCaretRightBold } from "react-icons/pi";

type View = "days" | "months" | "years";

export type DateMode = "date" | "month" | "datetime";

interface CalendarPanelProps {
  mode?: DateMode;
  selected: Date | null;
  min: Date | null;
  max: Date | null;
  /** Moves keyboard focus to the current day when the calendar opens. */
  autoFocus: boolean;
  /** Hides the Clear button. */
  required?: boolean;
  onSelect: (date: Date) => void;
  onClear: () => void;
  /** Sent by the time controls and Done button of the date and time calendar. */
  onTimeChange?: (date: Date) => void;
  onDone?: () => void;
}

/** Sunday, the same as the weeks that savings are counted in. */
const WEEK = { weekStartsOn: 0 } as const;
const YEARS_SHOWN = 12;

const cellClass = (selected: boolean, current: boolean, blocked: boolean) =>
  clsx(
    "flex items-center justify-center text-xs transition-colors",
    "focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-600 focus-visible:ring-offset-1",
    blocked
      ? "cursor-not-allowed text-ink-300"
      : selected
        ? "bg-primary-600 font-semibold text-white"
        : current
          ? "font-semibold text-primary-700 ring-1 ring-inset ring-primary-600 hover:bg-primary-50"
          : "text-ink-800 hover:bg-gray-200",
    blocked && selected && "bg-gray-200",
  );

function TimeStep({
  unit,
  text,
  disabled,
  className,
  onStep,
}: {
  unit: "hour" | "minute";
  text: string;
  disabled: boolean;
  className: string;
  onStep: (by: 1 | -1) => void;
}) {
  return (
    <div className="flex items-center" role="group" aria-label={unit === "hour" ? "Hour" : "Minutes"}>
      <button type="button" className={className} disabled={disabled} aria-label={`Earlier ${unit}`} onClick={() => onStep(-1)}>
        <PiCaretLeftBold className="size-3" />
      </button>
      <span aria-live="polite" className="w-6 text-center tabular-nums">{text}</span>
      <button type="button" className={className} disabled={disabled} aria-label={`Later ${unit}`} onClick={() => onStep(1)}>
        <PiCaretRightBold className="size-3" />
      </button>
    </div>
  );
}

/** Month calendar with quick month and year selection. Used by DateInput. */
export function CalendarPanel({
  mode = "date",
  selected,
  min,
  max,
  autoFocus,
  required,
  onSelect,
  onClear,
  onTimeChange,
  onDone,
}: CalendarPanelProps) {
  const today = startOfDay(new Date());
  const clamp = (date: Date) =>
    min && date < min ? min : max && date > max ? max : date;
  const outside = (from: Date, to: Date = from) =>
    Boolean((min && to < min) || (max && from > max));

  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const moveFocus = useRef(autoFocus);
  const [view, setView] = useState<View>(mode === "month" ? "months" : "days");
  const [active, setActive] = useState(() => selected ?? clamp(today));

  useEffect(() => {
    if (!moveFocus.current) return;
    moveFocus.current = false;
    panelRef.current
      ?.querySelector<HTMLElement>('[data-active="true"]')
      ?.focus();
  }, [active, view]);

  /** Keyboard users keep their place in the grid when it is redrawn. */
  const go = (date: Date, nextView: View = view) => {
    const focused = document.activeElement;
    moveFocus.current = Boolean(
      focused instanceof HTMLElement &&
        focused.dataset.active &&
        panelRef.current?.contains(focused),
    );
    setActive(clamp(date));
    setView(nextView);
  };

  const firstYear =
    Math.floor(active.getFullYear() / YEARS_SHOWN) * YEARS_SHOWN;
  const step = (direction: 1 | -1) =>
    view === "days"
      ? addMonths(active, direction)
      : addYears(active, view === "months" ? direction : direction * YEARS_SHOWN);

  const yearStart = (year: number) => new Date(year, 0, 1);
  const [shownFrom, shownTo] =
    view === "days"
      ? [startOfMonth(active), endOfMonth(active)]
      : view === "months"
        ? [startOfYear(active), endOfYear(active)]
        : [yearStart(firstYear), endOfYear(yearStart(firstYear + YEARS_SHOWN - 1))];
  const noPrevious = Boolean(min && min >= shownFrom);
  const noNext = Boolean(max && max <= shownTo);

  const title =
    view === "days"
      ? format(active, "MMMM yyyy")
      : view === "months"
        ? format(active, "yyyy")
        : `${firstYear} – ${firstYear + YEARS_SHOWN - 1}`;
  const unit = view === "days" ? "month" : view === "months" ? "year" : "years";

  const onGridKeyDown = (event: KeyboardEvent) => {
    const add = view === "days" ? addDays : view === "months" ? addMonths : addYears;
    const row = view === "days" ? 7 : 3;
    let next: Date | null = null;
    if (event.key === "ArrowLeft") next = add(active, -1);
    else if (event.key === "ArrowRight") next = add(active, 1);
    else if (event.key === "ArrowUp") next = add(active, -row);
    else if (event.key === "ArrowDown") next = add(active, row);
    else if (event.key === "PageUp")
      next = event.shiftKey ? addYears(active, -1) : step(-1);
    else if (event.key === "PageDown")
      next = event.shiftKey ? addYears(active, 1) : step(1);
    else if (view === "days" && event.key === "Home")
      next = startOfWeek(active, WEEK);
    else if (view === "days" && event.key === "End")
      next = startOfDay(endOfWeek(active, WEEK));
    if (!next) return;
    event.preventDefault();
    go(next);
  };

  const gridStart = startOfWeek(startOfMonth(active), WEEK);
  const days = Array.from({ length: 42 }, (_, index) => addDays(gridStart, index));
  const months = Array.from(
    { length: 12 },
    (_, index) => new Date(active.getFullYear(), index, 1),
  );
  const years = Array.from({ length: YEARS_SHOWN }, (_, index) =>
    yearStart(firstYear + index),
  );
  const stepHour = (by: number) => {
    if (selected) onTimeChange?.(setHours(selected, (selected.getHours() + by + 24) % 24));
  };
  const stepMinute = (by: 1 | -1) => {
    if (!selected) return;
    const fives = selected.getMinutes() / 5;
    const next = (by > 0 ? Math.floor(fives) + 1 : Math.ceil(fives) - 1) * 5;
    onTimeChange?.(setMinutes(selected, (next + 60) % 60));
  };
  const navClass =
    "flex size-7 items-center justify-center rounded-full text-ink-600 transition-colors hover:bg-gray-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-600 disabled:cursor-not-allowed disabled:text-ink-300 disabled:hover:bg-transparent";
  const footerClass =
    "rounded-full px-2.5 py-1 text-xs font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-600 disabled:cursor-not-allowed disabled:text-ink-300 disabled:hover:bg-transparent";

  return (
    <div ref={panelRef}>
      <div className="flex items-center justify-between pb-1.5">
        <button
          type="button"
          className={navClass}
          aria-label={`Previous ${unit}`}
          disabled={noPrevious}
          onClick={() => go(step(-1))}
        >
          <PiCaretLeftBold className="size-3.5" />
        </button>
        {view === "years" ? (
          <span id={titleId} aria-live="polite" className="text-sm font-semibold text-ink-800">
            {title}
          </span>
        ) : (
          <button
            type="button"
            onClick={() => go(active, view === "days" ? "months" : "years")}
            title={view === "days" ? "Choose month and year" : "Choose year"}
            className="flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-sm font-semibold text-ink-800 transition-colors hover:bg-gray-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-600"
          >
            <span id={titleId} aria-live="polite">{title}</span>
            <PiCaretDownFill className="size-3 text-ink-500" />
          </button>
        )}
        <button
          type="button"
          className={navClass}
          aria-label={`Next ${unit}`}
          disabled={noNext}
          onClick={() => go(step(1))}
        >
          <PiCaretRightBold className="size-3.5" />
        </button>
      </div>

      <div className={mode === "month" ? "h-40" : "h-[13.25rem]"} role="group" aria-labelledby={titleId} onKeyDown={onGridKeyDown}>
        {view === "days" ? (
          <div className="grid grid-cols-7 justify-items-center">
            {days.slice(0, 7).map((day) => (
              <span
                key={day.getDay()}
                aria-hidden="true"
                className="flex h-5 items-center text-[0.75rem] font-medium text-ink-500"
              >
                {format(day, "EEEEEE")}
              </span>
            ))}
            {days.map((day) => {
              const blocked = outside(day);
              const isSelected = Boolean(selected && isSameDay(day, selected));
              const isActive = isSameDay(day, active);
              return (
                <button
                  key={format(day, "yyyy-MM-dd")}
                  type="button"
                  tabIndex={isActive ? 0 : -1}
                  data-active={isActive || undefined}
                  aria-label={format(day, "EEEE, d MMMM yyyy")}
                  aria-pressed={isSelected}
                  aria-current={isSameDay(day, today) ? "date" : undefined}
                  aria-disabled={blocked || undefined}
                  onClick={() => {
                    if (!blocked) onSelect(day);
                  }}
                  className={clsx(
                    "size-8 rounded-full",
                    cellClass(isSelected, isSameDay(day, today), blocked),
                    !isSelected && !isSameMonth(day, active) && "opacity-45",
                  )}
                >
                  {day.getDate()}
                </button>
              );
            })}
          </div>
        ) : (
          <div className="grid h-full grid-cols-3 content-evenly gap-x-1.5">
            {(view === "months" ? months : years).map((date) => {
              const same = view === "months" ? isSameMonth : isSameYear;
              const blocked = outside(
                date,
                startOfDay(view === "months" ? endOfMonth(date) : endOfYear(date)),
              );
              const isActive = same(date, active);
              return (
                <button
                  key={date.getTime()}
                  type="button"
                  tabIndex={isActive ? 0 : -1}
                  data-active={isActive || undefined}
                  aria-label={format(date, view === "months" ? "MMMM yyyy" : "yyyy")}
                  aria-pressed={Boolean(selected && same(date, selected))}
                  aria-disabled={blocked || undefined}
                  onClick={() => {
                    if (blocked) return;
                    // Whole months and years keep the day, e.g. 31 becomes 30 in June.
                    if (mode === "month" && view === "months") onSelect(date);
                    else if (view === "months")
                      go(addMonths(active, date.getMonth() - active.getMonth()), "days");
                    else
                      go(addYears(active, date.getFullYear() - active.getFullYear()), "months");
                  }}
                  className={clsx(
                    "h-9 rounded-full",
                    cellClass(
                      Boolean(selected && same(date, selected)),
                      same(date, today),
                      blocked,
                    ),
                  )}
                >
                  {format(date, view === "months" ? "MMM" : "yyyy")}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {mode === "datetime" && (
        <div className="mt-1.5 flex items-center justify-between border-t border-gray-200 pt-1.5">
          <span className="pl-2.5 text-xs font-medium text-ink-500">Time</span>
          <div className="flex items-center text-sm font-semibold text-ink-800">
            <TimeStep
              unit="hour"
              text={selected ? format(selected, "HH") : "--"}
              disabled={!selected}
              className={navClass}
              onStep={stepHour}
            />
            <span aria-hidden="true">:</span>
            <TimeStep
              unit="minute"
              text={selected ? format(selected, "mm") : "--"}
              disabled={!selected}
              className={navClass}
              onStep={stepMinute}
            />
          </div>
        </div>
      )}

      <div className="mt-1.5 flex items-center justify-between border-t border-gray-200 pt-1.5">
        <button
          type="button"
          disabled={
            mode === "month"
              ? outside(startOfMonth(today), startOfDay(endOfMonth(today)))
              : outside(today)
          }
          onClick={() => onSelect(mode === "month" ? startOfMonth(today) : today)}
          className={clsx(footerClass, "text-primary-700 hover:bg-primary-50")}
        >
          {mode === "month" ? "This month" : "Today"}
        </button>
        {!required && (
          <button
            type="button"
            disabled={!selected}
            onClick={onClear}
            className={clsx(footerClass, "text-ink-600 hover:bg-gray-200")}
          >
            Clear
          </button>
        )}
        {mode === "datetime" && (
          <button
            type="button"
            onClick={onDone}
            className={clsx(footerClass, "bg-primary-600 px-3.5 text-white hover:bg-primary-700")}
          >
            Done
          </button>
        )}
      </div>
    </div>
  );
}

export default CalendarPanel;
