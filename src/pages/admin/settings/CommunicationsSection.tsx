import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import ToggleSwitch from "@/components/ui/ToggleSwitch";
import { api } from "@/services/api";
import { useAuthStore } from "@/store/auth";
import { useUiStore } from "@/store/uiStore";
import { SwitchRow } from "./SettingsFields";
import { SettingRow, SettingsPanel } from "./SettingsPanel";
import { apiError, type SettingsForm } from "./settingsModel";

type Visibility = {
  financialYearId: string | null;
  financialYearName: string | null;
  visible: boolean;
};

/** Saved as soon as it is switched, because it stays available while a year is closing. */
function MemberVisibilityPanel({ canEdit }: { canEdit: boolean }) {
  const userId = useAuthStore((s) => s.user?.id);
  const toastSuccess = useUiStore((s) => s.toastSuccess);
  const toastError = useUiStore((s) => s.toastError);
  const queryClient = useQueryClient();
  const [saving, setSaving] = useState(false);
  const queryKey = ["member-distribution-visibility", userId];
  const visibility = useQuery({
    queryKey,
    queryFn: async () =>
      (await api.get<Visibility>("/ledger/member-distribution-visibility"))
        .data,
    staleTime: 0,
    gcTime: 0,
    retry: 1,
  });

  const change = async (visible: boolean) => {
    setSaving(true);
    try {
      const { data } = await api.put<Visibility>(
        "/ledger/member-distribution-visibility",
        { visible },
      );
      queryClient.setQueryData(queryKey, data);
      void queryClient.invalidateQueries({ queryKey: ["member-distribution"] });
      toastSuccess(
        visible
          ? "Members can now view their own distribution estimates."
          : "Member distribution estimates are now hidden.",
      );
    } catch (error) {
      toastError(apiError(error));
    } finally {
      setSaving(false);
    }
  };

  const status = saving
    ? "Updating…"
    : visibility.isPending
      ? "Loading visibility…"
      : visibility.isError
        ? "Visibility unavailable"
        : visibility.data.visible
          ? "Visible to members"
          : "Hidden from members";

  return (
    <SettingsPanel
      title="Member distribution visibility"
      description="Members see their own income-share estimate, the default formula, group totals and their capital history, never another member’s balances."
    >
      <SettingRow
        title="Show member distribution estimates"
        help={
          <>
            Saves immediately, also during year closing. It does not approve or
            post a payout. Off hides the dashboard amount, details and history.{" "}
            <span className="font-semibold text-primary-700">
              {visibility.data?.financialYearName ??
                "No eligible financial year"}{" "}
              · {status}
            </span>
          </>
        }
        error={visibility.isError ? "Visibility could not be loaded." : null}
      >
        {visibility.isError ? (
          <button
            type="button"
            className="cursor-pointer text-xs font-semibold text-red-700 underline lg:text-[0.8rem]"
            onClick={() => void visibility.refetch()}
          >
            Try again
          </button>
        ) : null}
        <ToggleSwitch
          title="Show member distribution estimates"
          variant="primary"
          checked={visibility.data?.visible ?? false}
          disabled={
            !canEdit ||
            saving ||
            visibility.isPending ||
            visibility.isError ||
            !visibility.data?.financialYearId
          }
          onChange={(visible) => void change(visible)}
        />
      </SettingRow>
    </SettingsPanel>
  );
}

export function CommunicationsSection({
  form,
  canEdit,
}: {
  form: SettingsForm;
  canEdit: boolean;
}) {
  return (
    <>
      <SettingsPanel
        title="Email delivery"
        description="For operational notices and messages to members."
      >
        <SwitchRow
          form={form}
          name="emailNotificationsEnabled"
          title="Master email notifications"
          help="When this is off, the system does not send operational or member emails."
        />
      </SettingsPanel>
      <MemberVisibilityPanel canEdit={canEdit} />
    </>
  );
}
