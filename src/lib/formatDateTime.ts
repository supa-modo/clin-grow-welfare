export function formatDateTime(value?: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

const NAIROBI_UTC_OFFSET_MS = 3 * 60 * 60 * 1000;

/** The Nairobi calendar day as YYYY-MM-DD. A year starts at 21:00 UTC the day before, so the UTC day is one day early. */
export function nairobiDateInput(value?: string | null): string {
  return value
    ? new Date(new Date(value).getTime() + NAIROBI_UTC_OFFSET_MS)
        .toISOString()
        .slice(0, 10)
    : "";
}
