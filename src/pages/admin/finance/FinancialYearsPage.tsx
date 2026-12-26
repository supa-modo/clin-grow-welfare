import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { FiPlus, FiSettings, FiLock } from "react-icons/fi";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { DataTable } from "@/components/ui/DataTable";
import { CenteredDialog } from "@/components/ui/CenteredDialog";
import DateInput from "@/components/ui/DateInput";
import Input from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { StatCard } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/Feedback";
import { StatCardsSkeleton, TableBlockSkeleton } from "@/components/ui/Skeleton";
import { NotificationModal } from "@/components/ui/NotificationModal";
import { FinancialYearStatusBadge } from "@/components/ledger/FinancialYearStatusBadge";
import { ledgerApi } from "@/services/ledgerApi";
import { useAuthStore } from "@/store/auth";
import { useUiStore } from "@/store/uiStore";
import type { FinancialYear, WelfareSetting } from "@/types/ledger";
import ToggleSwitch from "@/components/ui/ToggleSwitch";
import { FaSave } from "react-icons/fa";
import { TbCalendarPlus, TbPlus } from "react-icons/tb";

function money(n: number) {
  return `KES ${Number(n).toLocaleString()}`;
}

function defaultFinancialYearForm(years: FinancialYear[] = []) {
  const latestEndYear = years.reduce((latest, financialYear) => {
    const year = new Date(financialYear.endDate).getFullYear();
    return Number.isFinite(year) ? Math.max(latest, year) : latest;
  }, 0);
  const year = latestEndYear ? latestEndYear + 1 : new Date().getFullYear();

  return {
    name: `FY-${year}`,
    startDate: `${year}-01-01`,
    endDate: `${year}-12-20`,
    agmDate: `${year}-12-20`,
    savingsStopDate: `${year}-10-31`,
  };
}

export function FinancialYearsPage() {
  const prefix = useLocation().pathname.startsWith("/officials")
    ? "/officials"
    : "/dashboard";
  const user = useAuthStore((s) => s.user);
  const toastSuccess = useUiStore((s) => s.toastSuccess);
  const toastError = useUiStore((s) => s.toastError);
  const [years, setYears] = useState<FinancialYear[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showNew, setShowNew] = useState(false);
  const [editingYear, setEditingYear] = useState<FinancialYear | null>(null);
  const [showSettings, setShowSettings] = useState<FinancialYear | null>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(defaultFinancialYearForm());
  const [settingsForm, setSettingsForm] = useState<Partial<WelfareSetting>>({});
  const [confirm, setConfirm] = useState<
    | null
    | { kind: "saveSettings" }
    | { kind: "close"; fy: FinancialYear }
    | { kind: "activate"; fy: FinancialYear }
  >(null);

  const permissions = user?.permissions ?? [];
  const canCreateYear = permissions.includes("financialYears.create");
  const canEditYear = permissions.includes("financialYears.update");
  const canCloseYear = permissions.includes("financialYears.close");
  const canEditSettings = Boolean(
    user?.roles.some((role) =>
      [
        "SystemAdmin",
        "Chairperson",
        "Secretary",
        "AssistantSecretary",
      ].includes(role),
    ),
  );
  const settingsReadOnly =
    !canEditSettings ||
    showSettings?.status === "CLOSED" ||
    showSettings?.status === "CLOSING" ||
    showSettings?.status === "AUDITED";

  const load = () => {
    setLoading(true);
    ledgerApi
      .listFinancialYears()
      .then(setYears)
      .catch(() => setError("Failed to load financial years"))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const openSettings = (fy: FinancialYear) => {
    setShowSettings(fy);
    if (fy.settings) {
      setSettingsForm({
        registrationFeeAmount: fy.settings.registrationFeeAmount,
        minShareCapital: fy.settings.minShareCapital,
        maxShareCapital: fy.settings.maxShareCapital,
        minWeeklySavings: fy.settings.minWeeklySavings,
        maxWeeklySavings: fy.settings.maxWeeklySavings,
        monthlyWelfareContribution: fy.settings.monthlyWelfareContribution,
        loanInterestRateMonthly: fy.settings.loanInterestRateMonthly,
        loanMultiplierLimit: fy.settings.loanMultiplierLimit,
        loanStandardTermDays: fy.settings.loanStandardTermDays,
        loanMaxRolloverMonths: fy.settings.loanMaxRolloverMonths,
        latePenaltyRate: fy.settings.latePenaltyRate,
        loanLatePenaltyFixed: fy.settings.loanLatePenaltyFixed,
        lateFine: fy.settings.lateFine,
        monthlyAbsentFineWithApology: fy.settings.monthlyAbsentFineWithApology,
        monthlyAbsentFineWithoutApology:
          fy.settings.monthlyAbsentFineWithoutApology,
        meetingEmailRemindersEnabled: fy.settings.meetingEmailRemindersEnabled,
      });
    }
  };

  const submitNew = async () => {
    setSaving(true);
    try {
      const calendar = {
        name: form.name,
        startDate: form.startDate,
        endDate: form.endDate,
        agmDate: form.agmDate || undefined,
        savingsStopDate: form.savingsStopDate || undefined,
      };
      if (editingYear)
        await ledgerApi.updateFinancialYear(editingYear.id, calendar);
      else await ledgerApi.createFinancialYear(calendar);
      setShowNew(false);
      setConfirm(null);
      setForm(defaultFinancialYearForm(years));
      toastSuccess(
        editingYear
          ? "Financial year dates updated."
          : "Financial year planned.",
      );
      setEditingYear(null);
      load();
    } catch (e: any) {
      toastError(
        e.response?.data?.error ??
          e.response?.data?.message ??
          "Failed to create financial year",
      );
    } finally {
      setSaving(false);
    }
  };

  const saveSettings = async () => {
    if (!showSettings || settingsReadOnly) return;
    setSaving(true);
    try {
      await ledgerApi.upsertWelfareSettings(showSettings.id, settingsForm);
      setConfirm(null);
      setShowSettings(null);
      toastSuccess("Financial year settings saved.");
      load();
    } catch (e: any) {
      toastError(
        e.response?.data?.error ??
          e.response?.data?.message ??
          "Failed to save settings",
      );
    } finally {
      setSaving(false);
    }
  };

  const closeFY = async (fy: FinancialYear) => {
    try {
      await ledgerApi.closeFinancialYear(fy.id);
      setConfirm(null);
      toastSuccess(`${fy.name} closed.`);
      load();
    } catch (e: any) {
      toastError(
        e.response?.data?.error ??
          e.response?.data?.message ??
          "Failed to close financial year",
      );
    }
  };

  const openYear = years.find((y) => y.status === "OPEN");
  const totalJournals = years.reduce(
    (s, y) => s + (y._count?.journalEntries ?? 0),
    0,
  );
  const totalContributions = years.reduce(
    (s, y) => s + (y._count?.contributions ?? 0),
    0,
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Financial Years"
        subtitle="Manage financial years and welfare configuration settings"
        action={
          canCreateYear ? (
            <Button
              icon={<TbCalendarPlus className="w-4 lg:w-5 h-4 lg:h-5" />}
              rounded="full"
              onClick={() => {
                setEditingYear(null);
                setForm(defaultFinancialYearForm(years));
                setShowNew(true);
              }}
            >
              New Financial Year
            </Button>
          ) : null
        }
      />

      {loading ? (
        <StatCardsSkeleton count={3} className="lg:grid-cols-3" />
      ) : (
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Active Financial Year"
          value={openYear?.name ?? "None"}
          detail={openYear ? "Currently open" : "No open year"}
        />
        <StatCard
          label="Total Journal Entries"
          value={totalJournals.toLocaleString()}
        />
        <StatCard
          label="Total Contributions"
          value={totalContributions.toLocaleString()}
        />
      </div>
      )}

      {loading ? (
        <TableBlockSkeleton rows={6} columns={5} />
      ) : error ? (
        <EmptyState title="Error" message={error} />
      ) : (
        <DataTable
          showAutoNumber={true}
          columns={[
            {
              key: "name",
              header: "Year",
              render: (fy) => (
                <span className="font-semibold text-ink-900">{fy.name}</span>
              ),
            },
            {
              key: "period",
              header: "Period",
              render: (fy) =>
                `${new Date(fy.startDate).toLocaleDateString()} – ${new Date(fy.endDate).toLocaleDateString()}`,
            },
            {
              key: "status",
              header: "Status",
              render: (fy) => <FinancialYearStatusBadge status={fy.status} />,
            },
            {
              key: "entries",
              header: "Journals",
              render: (fy) => fy._count?.journalEntries ?? 0,
            },
            {
              key: "contributions",
              header: "Contributions",
              render: (fy) => fy._count?.contributions ?? 0,
            },
            {
              key: "actions",
              header: "",
              render: (fy) => (
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="ghost"
                    icon={<FiSettings size={14} />}
                    onClick={() => openSettings(fy)}
                  >
                    {canEditSettings &&
                    !["CLOSED", "AUDITED"].includes(fy.status)
                      ? "Settings"
                      : "View"}
                  </Button>
                  {canEditYear && ["OPEN", "PLANNED"].includes(fy.status) && (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        const date = (v: string | null | undefined) =>
                          v
                            ? new Date(new Date(v).getTime() + 10800000)
                                .toISOString()
                                .slice(0, 10)
                            : "";
                        setEditingYear(fy);
                        setForm({
                          name: fy.name,
                          startDate: date(fy.startDate),
                          endDate: date(fy.endDate),
                          agmDate: date(fy.agmDate),
                          savingsStopDate: date(fy.savingsStopDate),
                        });
                        setShowNew(true);
                      }}
                    >
                      Edit dates
                    </Button>
                  )}
                  {fy.status === "PLANNED" && canEditYear ? (
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={
                        saving ||
                        years.some((y) =>
                          ["OPEN", "CLOSING"].includes(y.status),
                        ) ||
                        new Date(fy.startDate) > new Date()
                      }
                      onClick={() => setConfirm({ kind: "activate", fy })}
                    >
                      Activate year
                    </Button>
                  ) : null}
                  {fy.status === "CLOSING" && canCloseYear ? (
                    <Button
                      size="sm"
                      variant="ghost"
                      icon={<FiLock size={14} />}
                      onClick={() => setConfirm({ kind: "close", fy })}
                      className="text-red-600 hover:bg-red-50"
                    >
                      Close Year
                    </Button>
                  ) : null}
                </div>
              ),
            },
          ]}
          rows={years}
          getRowKey={(fy) => fy.id}
        />
      )}

      <CenteredDialog
        open={showNew}
        title={
          editingYear ? `Edit ${editingYear.name} dates` : "New Financial Year"
        }
        description={
          editingYear
            ? "Existing records must remain within the selected period."
            : "The year is saved as planned. It can be activated once the previous year has closed and its start date arrives."
        }
        confirmLabel={editingYear ? "Save dates" : "Plan year"}
        loading={saving}
        loadingText="Saving..."
        confirmDisabled={
          (editingYear ? !canEditYear : !canCreateYear) ||
          !form.name.trim() ||
          !form.startDate ||
          !form.endDate ||
          form.endDate <= form.startDate
        }
        onConfirm={() => void submitNew()}
        onClose={() => setShowNew(false)}
      >
        <Input
          label="Year name"
          aria-label="Year name"
          placeholder="e.g. FY-2027"
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
        />
        <div className="grid gap-x-3 gap-y-4 sm:grid-cols-2 pb-4">
          <DateInput
            label="Start date"
            value={form.startDate}
            onChange={(e) => setForm({ ...form, startDate: e.target.value })}
          />
          <DateInput
            label="End date"
            value={form.endDate}
            error={
              form.startDate && form.endDate && form.endDate <= form.startDate
                ? "Must be after the start date."
                : undefined
            }
            onChange={(e) => setForm({ ...form, endDate: e.target.value })}
          />
          <DateInput
            label="AGM date"
            value={form.agmDate}
            onChange={(e) => setForm({ ...form, agmDate: e.target.value })}
          />
          <DateInput
            label="Savings cutoff date"
            value={form.savingsStopDate}
            onChange={(e) =>
              setForm({ ...form, savingsStopDate: e.target.value })
            }
          />
        </div>
      </CenteredDialog>

      {/* Settings Modal */}
      {showSettings && (
        <Modal
          open={!!showSettings}
          title={`Welfare Settings — ${showSettings.name}`}
          onClose={() => setShowSettings(null)}
          size="lg"
          footer={
            <div className="flex justify-end gap-2 px-5 py-3">
              <Button variant="secondary" onClick={() => setShowSettings(null)}>
                Cancel
              </Button>
              {!settingsReadOnly ? (
                <Button
                  onClick={() => setConfirm({ kind: "saveSettings" })}
                  icon={<FaSave className="w-4 h-4" />}
                  isLoading={saving}
                  loadingText="Saving..."
                >
                  Save Settings
                </Button>
              ) : null}
            </div>
          }
        >
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-x-6 gap-y-4">
              <label className="col-span-2 flex items-center justify-between gap-3 rounded-lg border border-ink-100 bg-ink-50 px-3 py-2 text-xs font-semibold text-ink-700">
                <span>Send meeting schedule, notice, and reminder emails</span>
                <ToggleSwitch
                  checked={Boolean(
                    settingsForm.meetingEmailRemindersEnabled ?? true,
                  )}
                  onChange={(checked) =>
                    setSettingsForm({
                      ...settingsForm,
                      meetingEmailRemindersEnabled: checked,
                    })
                  }
                />
              </label>
              {[
                ["registrationFeeAmount", "Registration Fee (KES)"],
                ["minShareCapital", "Min Share Capital (KES)"],
                ["maxShareCapital", "Max Share Capital (KES)"],
                ["minWeeklySavings", "Min Weekly Savings (KES)"],
                ["maxWeeklySavings", "Max Weekly Savings (KES)"],
                ["monthlyWelfareContribution", "Monthly Welfare Kitty (KES)"],
                ["loanInterestRateMonthly", "Loan Interest Rate (% monthly)"],
                ["loanMultiplierLimit", "Loan Multiplier"],
                ["loanStandardTermDays", "Standard Loan Term (Days)"],
                ["loanMaxRolloverMonths", "Max Rollover Months"],
                ["latePenaltyRate", "Late Penalty Rate (%)"],
                ["loanLatePenaltyFixed", "Fixed Late Loan Penalty (KES)"],
                ["lateFine", "Meeting Lateness Fine (KES)"],
                [
                  "monthlyAbsentFineWithApology",
                  "Absent With Apology Fee (KES)",
                ],
                [
                  "monthlyAbsentFineWithoutApology",
                  "Absent Without Apology Fine (KES)",
                ],
              ].map(([field, label]) => (
                <div key={field}>
                  <label className="block text-xs font-semibold text-ink-600 mb-1">
                    {label}
                  </label>
                  <input
                    type="number"
                    disabled={settingsReadOnly}
                    className="w-full rounded-lg border border-ink-300 px-3 py-2 text-sm disabled:bg-ink-50"
                    value={
                      (settingsForm[field as keyof WelfareSetting] as
                        | string
                        | number
                        | undefined) ?? ""
                    }
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        [field]: Number(e.target.value),
                      })
                    }
                  />
                </div>
              ))}
            </div>
          </div>
        </Modal>
      )}

      <NotificationModal
        isOpen={Boolean(confirm)}
        onClose={() => setConfirm(null)}
        title={
          confirm?.kind === "activate"
            ? "Activate planned year?"
            : confirm?.kind === "saveSettings"
              ? "Save financial year settings?"
              : "Close financial year?"
        }
        message={
          confirm?.kind === "activate"
            ? "Open this year for contributions, meetings and loans. The previous year must be closed and all payouts complete."
            : confirm?.kind === "saveSettings"
              ? "These settings are used by contribution validation, meeting workflows, fines, and loan calculations."
              : `This will close ${confirm?.kind === "close" ? confirm.fy.name : "the financial year"} and block new postings.`
        }
        confirmText={
          confirm?.kind === "activate"
            ? "Activate year"
            : confirm?.kind === "saveSettings"
              ? "Save Settings"
              : "Close Year"
        }
        type={confirm?.kind === "close" ? "delete" : "confirm"}
        onConfirm={() => {
          if (confirm?.kind === "activate") {
            setSaving(true);
            void ledgerApi
              .activateFinancialYear(confirm.fy.id)
              .then(() => {
                setConfirm(null);
                toastSuccess("Financial year activated");
                load();
              })
              .catch((e) =>
                toastError(
                  e.response?.data?.error ?? "Unable to activate year",
                ),
              )
              .finally(() => setSaving(false));
          }
          if (confirm?.kind === "saveSettings") void saveSettings();
          if (confirm?.kind === "close") void closeFY(confirm.fy);
        }}
      />
    </div>
  );
}
