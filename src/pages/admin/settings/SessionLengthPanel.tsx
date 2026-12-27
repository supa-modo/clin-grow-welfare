import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { FiSave } from "react-icons/fi";
import { Button } from "@/components/ui/Button";
import Input from "@/components/ui/Input";
import { NotificationModal } from "@/components/ui/NotificationModal";
import { SettingRow, SettingsPanel } from "@/pages/admin/settings/SettingsPanel";
import { api } from "@/services/api";
import { useUiStore } from "@/store/uiStore";

type SessionLengths = { portalDays: number; appDays: number };
type Field = keyof SessionLengths;

const MIN_DAYS = 1;
const MAX_DAYS = 30;
const QUERY_KEY = ["session-lengths"];

const ROWS: Array<{ field: Field; title: string; help: string }> = [
  { field: "portalDays", title: "Web portal", help: "How long a sign-in lasts on this website." },
  {
    field: "appDays",
    title: "Mobile app",
    help: "How long a sign-in lasts in the member app, with a password, Google or a fingerprint.",
  },
];

function rangeError(value: string) {
  const days = Number(value);
  return value.trim() !== "" && Number.isInteger(days) && days >= MIN_DAYS && days <= MAX_DAYS
    ? null
    : `Enter a whole number from ${MIN_DAYS} to ${MAX_DAYS}.`;
}

function saveError(error: unknown) {
  const data = (error as { response?: { data?: { message?: string; error?: string } } }).response?.data;
  return data?.message ?? data?.error ?? "The session lengths could not be saved. Please try again.";
}

/** Saved on its own, because the other settings belong to a financial year and freeze while it closes. */
export function SessionLengthPanel({ canEdit }: { canEdit: boolean }) {
  const queryClient = useQueryClient();
  const toastSuccess = useUiStore((s) => s.toastSuccess);
  const toastError = useUiStore((s) => s.toastError);
  const [draft, setDraft] = useState<Partial<Record<Field, string>>>({});
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const saved = useQuery({
    queryKey: QUERY_KEY,
    queryFn: async () => (await api.get<SessionLengths>("/ledger/session-lengths")).data,
    retry: 1,
  });

  const valueOf = (field: Field) => draft[field] ?? (saved.data ? String(saved.data[field]) : "");
  const changed = (field: Field) => Boolean(saved.data) && valueOf(field) !== String(saved.data?.[field]);
  const dirty = ROWS.some(({ field }) => changed(field));
  const invalid = ROWS.some(({ field }) => rangeError(valueOf(field)));
  const shorter = ROWS.filter(({ field }) => saved.data && Number(valueOf(field)) < saved.data[field]);

  const save = async () => {
    setConfirmOpen(false);
    setSaving(true);
    try {
      const { data } = await api.put<SessionLengths>("/ledger/session-lengths", {
        portalDays: Number(valueOf("portalDays")),
        appDays: Number(valueOf("appDays")),
      });
      queryClient.setQueryData(QUERY_KEY, data);
      setDraft({});
      toastSuccess("Session lengths updated.");
    } catch (error) {
      toastError(saveError(error));
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <SettingsPanel
        title="How long a sign-in lasts"
        description="Counted from the moment someone signs in. When it ends, they sign in again. A shorter length also applies to people who are already signed in. A longer one starts with their next sign-in."
      >
        {saved.isError ? (
          <p role="alert" className="px-5 py-4 text-xs font-semibold text-red-700 lg:text-[0.875rem]">
            The session lengths could not be loaded.{" "}
            <button type="button" className="underline" onClick={() => void saved.refetch()}>
              Try again
            </button>
          </p>
        ) : (
          ROWS.map(({ field, title, help }) => (
            <SettingRow
              key={field}
              title={title}
              help={help}
              changed={changed(field)}
              error={saved.data ? rangeError(valueOf(field)) : null}
            >
              <span className="flex items-center gap-2 whitespace-nowrap text-xs text-ink-500 lg:text-[0.875rem]">
                <Input
                  aria-label={`${title} session length in days`}
                  type="number"
                  min={MIN_DAYS}
                  max={MAX_DAYS}
                  step={1}
                  className="!w-28 text-right"
                  value={valueOf(field)}
                  disabled={!canEdit || !saved.data || saving}
                  onChange={(event) => {
                    const { value } = event.target;
                    setDraft((current) => ({ ...current, [field]: value }));
                  }}
                />
                days
              </span>
            </SettingRow>
          ))
        )}
        {canEdit && dirty ? (
          <div className="flex justify-end gap-2 px-5 py-4">
            <Button size="sm" rounded="full" variant="secondary" disabled={saving} onClick={() => setDraft({})}>
              Discard
            </Button>
            <Button
              size="sm"
              rounded="full"
              icon={<FiSave />}
              isLoading={saving}
              disabled={invalid || saving}
              onClick={() => setConfirmOpen(true)}
            >
              Save session lengths
            </Button>
          </div>
        ) : null}
      </SettingsPanel>
      <NotificationModal
        isOpen={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        title="Change how long sign-ins last?"
        message={
          shorter.length
            ? `Anyone who signed in longer ago than the new length is signed out straight away (${shorter
                .map(({ field, title }) => `${title.toLowerCase()}: ${Number(valueOf(field))} days`)
                .join(", ")}). They can sign in again.`
            : "The new length starts with each person's next sign-in."
        }
        confirmText="Save"
        onConfirm={() => void save()}
      />
    </>
  );
}
