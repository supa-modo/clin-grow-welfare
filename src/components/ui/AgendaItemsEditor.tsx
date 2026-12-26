import { useRef, useState } from "react";
import { FiArrowDown, FiArrowUp, FiFileText, FiPlus, FiX } from "react-icons/fi";
import type { AgendaItem } from "@/lib/meetingAgenda";

type Props = {
  label?: string;
  value: AgendaItem[];
  onChange: (items: AgendaItem[]) => void;
  disabled?: boolean;
};

const MAX_ITEMS = 40;
const actionClass =
  "grid h-6 w-6 place-items-center rounded-full text-slate-500 transition hover:bg-slate-200 hover:text-slate-800 disabled:pointer-events-none disabled:opacity-25";

/**
 * A compact numbered list: one line per agenda item, with a note line only where one is wanted.
 * Members see the same list in the app and the portal.
 */
export function AgendaItemsEditor({ label = "Meeting agenda", value, onChange, disabled }: Props) {
  const listRef = useRef<HTMLOListElement>(null);
  const [noteRow, setNoteRow] = useState<number | null>(null);
  const items = value.length ? value : [{ title: "", details: "" }];

  const focusTitle = (index: number) =>
    requestAnimationFrame(() =>
      listRef.current?.querySelectorAll<HTMLInputElement>("input[data-agenda-title]")[index]?.focus(),
    );
  const update = (index: number, patch: Partial<AgendaItem>) =>
    onChange(items.map((item, i) => (i === index ? { ...item, ...patch } : item)));
  const move = (index: number, delta: number) => {
    const next = [...items];
    const target = index + delta;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    setNoteRow(null);
    onChange(next);
  };
  const remove = (index: number) => {
    if (items.length === 1) return;
    setNoteRow(null);
    onChange(items.filter((_, i) => i !== index));
  };
  const addAfter = (index: number) => {
    if (items.length >= MAX_ITEMS) return;
    setNoteRow(null);
    onChange([...items.slice(0, index + 1), { title: "", details: "" }, ...items.slice(index + 1)]);
    focusTitle(index + 1);
  };

  return (
    <fieldset className="w-full min-w-0" disabled={disabled}>
      <legend className="sr-only">{label}</legend>
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 py-1.5 pl-3 pr-2">
          <p className="text-xs font-bold text-slate-700" aria-hidden>
            {label}
            <span className="ml-2 font-medium text-slate-500">
              {items.length} {items.length === 1 ? "item" : "items"}
            </span>
          </p>
          <button
            type="button"
            onClick={() => addAfter(items.length - 1)}
            disabled={items.length >= MAX_ITEMS}
            className="inline-flex items-center gap-1 rounded-full bg-primary-50 px-3 py-1 text-xs font-semibold text-primary-700 transition hover:bg-primary-100 disabled:opacity-40"
          >
            <FiPlus aria-hidden /> Add item
          </button>
        </div>
        <ol ref={listRef} className="max-h-72 divide-y divide-slate-100 overflow-y-auto scrollbar-kanban">
          {items.map((item, index) => {
            const showNote = Boolean(item.details) || noteRow === index;
            return (
              <li key={index} className="group px-3 py-1 transition-colors focus-within:bg-primary-50/50 hover:bg-slate-50">
                <div className="flex items-center gap-2">
                  <span className="w-5 shrink-0 text-right text-xs font-bold tabular-nums text-primary-700" aria-hidden>
                    {index + 1}.
                  </span>
                  <input
                    data-agenda-title
                    aria-label={`Agenda item ${index + 1} title`}
                    value={item.title}
                    maxLength={200}
                    placeholder="Agenda item"
                    onChange={(event) => update(index, { title: event.target.value })}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") {
                        event.preventDefault();
                        addAfter(index);
                      } else if (event.key === "Backspace" && !item.title && !item.details && items.length > 1) {
                        event.preventDefault();
                        remove(index);
                        focusTitle(Math.max(0, index - 1));
                      }
                    }}
                    className="min-w-0 flex-1 bg-transparent py-1 text-[0.875rem] font-medium text-slate-800 placeholder:font-normal placeholder:text-slate-400 focus:outline-none"
                  />
                  <div className="flex shrink-0 items-center opacity-100 transition-opacity md:opacity-0 md:group-focus-within:opacity-100 md:group-hover:opacity-100">
                    <button
                      type="button"
                      aria-label={`Add a note to item ${index + 1}`}
                      title="Add a note"
                      onClick={() => setNoteRow(index)}
                      disabled={showNote}
                      className={actionClass}
                    >
                      <FiFileText size={13} />
                    </button>
                    <button type="button" aria-label={`Move item ${index + 1} up`} title="Move up" onClick={() => move(index, -1)} disabled={index === 0} className={actionClass}>
                      <FiArrowUp size={13} />
                    </button>
                    <button type="button" aria-label={`Move item ${index + 1} down`} title="Move down" onClick={() => move(index, 1)} disabled={index === items.length - 1} className={actionClass}>
                      <FiArrowDown size={13} />
                    </button>
                    <button
                      type="button"
                      aria-label={`Remove item ${index + 1}`}
                      title="Remove"
                      onClick={() => remove(index)}
                      disabled={items.length === 1}
                      className={`${actionClass} hover:bg-red-100 hover:text-red-600`}
                    >
                      <FiX size={14} />
                    </button>
                  </div>
                </div>
                {showNote ? (
                  <textarea
                    aria-label={`Agenda item ${index + 1} details`}
                    value={item.details ?? ""}
                    maxLength={2000}
                    rows={Math.min(4, (item.details ?? "").split("\n").length)}
                    autoFocus={noteRow === index}
                    placeholder="Note for members (optional)"
                    onFocus={() => setNoteRow(index)}
                    onChange={(event) => update(index, { details: event.target.value })}
                    className="mb-1 ml-7 block w-[calc(100%-1.75rem)] resize-none border-l-2 border-primary-200 bg-transparent py-0.5 pl-2 text-xs leading-5 text-slate-600 placeholder:text-slate-400 focus:border-primary-600 focus:outline-none"
                  />
                ) : null}
              </li>
            );
          })}
        </ol>
      </div>
    </fieldset>
  );
}
