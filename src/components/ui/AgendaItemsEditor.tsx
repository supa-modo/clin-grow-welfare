import { FiArrowDown, FiArrowUp, FiPlus, FiTrash2 } from "react-icons/fi";
import type { AgendaItem } from "@/lib/meetingAgenda";

type Props = {
  label?: string;
  value: AgendaItem[];
  onChange: (items: AgendaItem[]) => void;
  disabled?: boolean;
};

const MAX_ITEMS = 40;

/**
 * One row per agenda item: a short title and optional details. Members see
 * these as a numbered list in the app and portal, so keep titles short.
 */
export function AgendaItemsEditor({ label = "Meeting agenda", value, onChange, disabled }: Props) {
  const items = value.length ? value : [{ title: "", details: "" }];
  const update = (index: number, patch: Partial<AgendaItem>) =>
    onChange(items.map((item, i) => (i === index ? { ...item, ...patch } : item)));
  const move = (index: number, delta: number) => {
    const next = [...items];
    const target = index + delta;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    onChange(next);
  };
  const remove = (index: number) => onChange(items.filter((_, i) => i !== index));
  const add = () => onChange([...items, { title: "", details: "" }]);

  return (
    <fieldset className="w-full" disabled={disabled}>
      <legend className="mb-1 pl-2 text-[0.65rem] font-medium text-ink-500 lg:text-[0.8rem]">{label}</legend>
      <p className="mb-3 pl-2 text-xs leading-5 text-gray-500">
        Add each item in the order it will be taken. Members see this list in the app and the portal.
      </p>
      <ol className="space-y-2">
        {items.map((item, index) => (
          <li key={index} className="flex gap-3 rounded-xl border border-slate-200 bg-white p-3">
            <span className="mt-2 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary-50 text-xs font-semibold text-primary-700">
              {index + 1}
            </span>
            <div className="min-w-0 flex-1 space-y-2">
              <input
                aria-label={`Agenda item ${index + 1} title`}
                value={item.title}
                maxLength={200}
                placeholder="Item title, e.g. Loan window"
                onChange={(event) => update(index, { title: event.target.value })}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500 disabled:bg-gray-100"
              />
              <textarea
                aria-label={`Agenda item ${index + 1} details`}
                value={item.details ?? ""}
                maxLength={2000}
                rows={1}
                placeholder="Details (optional)"
                onChange={(event) => update(index, { details: event.target.value })}
                className="min-h-[38px] w-full resize-y rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-700 focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500 disabled:bg-gray-100"
              />
            </div>
            <div className="flex shrink-0 flex-col gap-1">
              <button type="button" aria-label="Move up" onClick={() => move(index, -1)} disabled={index === 0} className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 disabled:opacity-30">
                <FiArrowUp />
              </button>
              <button type="button" aria-label="Move down" onClick={() => move(index, 1)} disabled={index === items.length - 1} className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 disabled:opacity-30">
                <FiArrowDown />
              </button>
              <button type="button" aria-label="Remove item" onClick={() => remove(index)} disabled={items.length === 1} className="rounded-md p-1.5 text-red-500 hover:bg-red-50 disabled:opacity-30">
                <FiTrash2 />
              </button>
            </div>
          </li>
        ))}
      </ol>
      <button
        type="button"
        onClick={add}
        disabled={items.length >= MAX_ITEMS}
        className="mt-3 inline-flex items-center gap-2 rounded-lg border border-dashed border-slate-300 px-3 py-2 text-sm font-medium text-primary-700 hover:bg-primary-50 disabled:opacity-40"
      >
        <FiPlus /> Add agenda item
      </button>
    </fieldset>
  );
}
