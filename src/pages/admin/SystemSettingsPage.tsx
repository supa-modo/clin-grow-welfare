import { useCallback, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import { FiBell, FiRefreshCw } from "react-icons/fi";
import { PiUsersThreeDuotone } from "react-icons/pi";
import {
  TbCalendarEvent,
  TbFileInvoice,
  TbLogin2,
  TbMoneybag,
  TbPercentage,
  TbSettings,
} from "react-icons/tb";
import { AdminPageLayout, AdminPageMain } from "@/layouts/AdminPageLayout";
import { Button } from "@/components/ui/Button";
import { NotificationModal } from "@/components/ui/NotificationModal";
import { PageHeader } from "@/components/ui/PageHeader";
import Select from "@/components/ui/Select";
import { SettingsPageSkeleton } from "@/components/ui/Skeleton";
import { formatStatusLabel, StatusBadge } from "@/components/ui/StatusBadge";
import { CommunicationsSection } from "@/pages/admin/settings/CommunicationsSection";
import { MaintenanceSection } from "@/pages/admin/settings/MaintenanceSection";
import { SessionLengthPanel } from "@/pages/admin/settings/SessionLengthPanel";
import {
  LeaveWarning,
  SettingsLayout,
  UnsavedChanges,
} from "@/pages/admin/settings/SettingsLayout";
import {
  ContributionsSection,
  LoansSection,
  MeetingsSection,
  VouchersSection,
  YearSection,
} from "@/pages/admin/settings/SettingsSections";
import {
  apiError,
  changedFields,
  fieldError,
  fieldName,
  withNumbers,
  type SettingsField,
  type SettingsForm,
  type SettingsValues,
} from "@/pages/admin/settings/settingsModel";
import { ledgerApi } from "@/services/ledgerApi";
import { useAuthStore } from "@/store/auth";
import { useUiStore } from "@/store/uiStore";
import type { FinancialYear } from "@/types/ledger";

type SectionId =
  | "year"
  | "contributions"
  | "meetings"
  | "loans"
  | "vouchers"
  | "communications"
  | "sign-in"
  | "maintenance";

const sections: Array<{
  id: SectionId;
  label: string;
  description: string;
  icon: ReactNode;
  fields?: SettingsField[];
}> = [
  {
    id: "year",
    label: "Financial year",
    description: "Open period, stop date, AGM",
    icon: <TbCalendarEvent className="h-5 w-5" />,
  },
  {
    id: "contributions",
    label: "Contributions",
    description: "Fees, shares and savings",
    icon: <TbMoneybag className="h-5 w-5" />,
    fields: [
      "registrationFeeAmount",
      "minShareCapital",
      "maxShareCapital",
      "minWeeklySavings",
      "maxWeeklySavings",
      "monthlyWelfareContribution",
    ],
  },
  {
    id: "meetings",
    label: "Meetings & fines",
    description: "Fines and meeting emails",
    icon: <PiUsersThreeDuotone className="h-5 w-5" />,
    fields: [
      "lateFine",
      "monthlyAbsentFineWithApology",
      "monthlyAbsentFineWithoutApology",
      "unpaidWeeklySavingsFine",
      "meetingEmailRemindersEnabled",
    ],
  },
  {
    id: "loans",
    label: "Loans",
    description: "Limits, interest, penalties",
    icon: <TbPercentage className="h-5 w-5" />,
    fields: [
      "loanInterestRateMonthly",
      "loanMultiplierLimit",
      "loanMinimumPercent",
      "loanStandardTermDays",
      "loanMaxRolloverMonths",
      "latePenaltyRate",
      "loanLatePenaltyFixed",
    ],
  },
  {
    id: "vouchers",
    label: "Payment vouchers",
    description: "Approvers and signatories",
    icon: <TbFileInvoice className="h-5 w-5" />,
    fields: ["voucherManagementApproverRoles", "voucherRequiredSignatoryRoles"],
  },
  {
    id: "communications",
    label: "Communications",
    description: "Email and member visibility",
    icon: <FiBell className="h-5 w-5" />,
    fields: ["emailNotificationsEnabled"],
  },
  {
    id: "sign-in",
    label: "Sign-in",
    description: "How long a sign-in lasts",
    icon: <TbLogin2 className="h-5 w-5" />,
  },
  {
    id: "maintenance",
    label: "Maintenance",
    description: "Backup and loan checks",
    icon: <TbSettings className="h-5 w-5" />,
  },
];

const EDITOR_ROLES = [
  "SystemAdmin",
  "Chairperson",
  "Secretary",
  "AssistantSecretary",
];

/** The year asked for, else the open year, else the next planned one. */
function pickYear(years: FinancialYear[], id: string | null) {
  return (
    years.find((year) => year.id === id) ??
    years.find((year) => year.status === "OPEN") ??
    years
      .filter((year) => year.status === "PLANNED")
      .sort((a, b) => a.startDate.localeCompare(b.startDate))[0] ??
    years[0] ??
    null
  );
}

export function SystemSettingsPage() {
  const prefix = useLocation().pathname.startsWith("/officials")
    ? "/officials"
    : "/dashboard";
  const user = useAuthStore((s) => s.user);
  const toastSuccess = useUiStore((s) => s.toastSuccess);
  const toastError = useUiStore((s) => s.toastError);
  const [params, setParams] = useSearchParams();
  const section =
    sections.find(({ id }) => id === params.get("section")) ?? sections[0];
  const yearId = params.get("year");
  const [years, setYears] = useState<FinancialYear[]>([]);
  const [financialYear, setFinancialYear] = useState<FinancialYear | null>(
    null,
  );
  const [values, setValues] = useState<SettingsValues>({});
  const [saved, setSaved] = useState<SettingsValues>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [sessionDirty, setSessionDirty] = useState(false);
  const canEdit = Boolean(
    user?.roles.some((role) => EDITOR_ROLES.includes(role)),
  );

  const canListYears = Boolean(
    user?.permissions.includes("financialYears.view"),
  );
  const planned = financialYear?.status === "PLANNED";
  const editableYear = planned || financialYear?.status === "OPEN";

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const list = canListYears
        ? await ledgerApi.listFinancialYears()
        : [(await ledgerApi.getSystemSettings()).financialYear];
      const fy = pickYear(list, yearId);
      const next = withNumbers({ ...(fy?.settings ?? {}) });
      setYears(list);
      setFinancialYear(fy);
      setValues(next);
      setSaved(next);
    } catch (error) {
      toastError(apiError(error));
    } finally {
      setLoading(false);
    }
  }, [canListYears, toastError, yearId]);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  const changes = useMemo(() => changedFields(values, saved), [values, saved]);
  const invalid = changes.filter((field) => fieldError(values, field));
  const dirty = changes.length > 0;

  const form: SettingsForm = {
    values,
    saved,
    disabled: loading || saving || !editableYear || !canEdit,
    onChange: (field, value) =>
      setValues((current) => ({ ...current, [field]: value })),
  };

  const save = async () => {
    if (!financialYear || !editableYear || !canEdit || invalid.length) return;
    setSaving(true);
    try {
      const payload: SettingsValues = Object.fromEntries(
        changes.map((field) => [field, values[field]]),
      );
      if (planned)
        await ledgerApi.upsertWelfareSettings(financialYear.id, payload);
      else await ledgerApi.updateSystemSettings(payload);
      toastSuccess("System settings updated.");
      await load();
    } catch (error) {
      toastError(apiError(error));
    } finally {
      setSaving(false);
    }
  };

  const notice = !canEdit
    ? "You can view these settings. The chairperson or secretariat can change them."
    : !financialYear && section.fields
      ? "No open financial year is loaded, so its settings cannot be changed."
      : planned
        ? `${financialYear.name} is planned. These settings apply once it is activated, and its amounts are emailed to members then.`
        : financialYear && !editableYear && section.fields
          ? `${financialYear.name} is ${formatStatusLabel(financialYear.status).toLowerCase()}, so its settings can only be viewed.`
          : null;

  return (
    <AdminPageLayout className="pb-8">
      <PageHeader
        title="System settings"
        subtitle="Set the rules that contributions, meetings, loans and vouchers follow."
        action={
          <>
            {years.length > 1 ? (
              <div className="w-48">
                <Select
                  aria-label="Financial year"
                  options={years.map((year) => ({
                    value: year.id,
                    label: `${year.name} (${formatStatusLabel(year.status).toLowerCase()})`,
                  }))}
                  value={financialYear?.id ?? ""}
                  disabled={loading || saving || dirty}
                  onChange={(event) =>
                    setParams(
                      { section: section.id, year: event.target.value },
                      { replace: true },
                    )
                  }
                />
              </div>
            ) : (
              <StatusBadge
                variant={financialYear?.status === "OPEN" ? "success" : "warning"}
              >
                {financialYear
                  ? `${financialYear.name} · ${financialYear.status}`
                  : loading
                    ? "Loading"
                    : "No active financial year"}
              </StatusBadge>
            )}
            {canEdit ? null : <StatusBadge variant="default">View only</StatusBadge>}
            <Button
              size="sm"
              rounded="full"
              variant="secondary"
              icon={<FiRefreshCw />}
              onClick={() => void load()}
              disabled={loading || dirty}
            >
              Refresh
            </Button>
          </>
        }
      />
      <AdminPageMain>
        {loading && !financialYear ? (
          <SettingsPageSkeleton />
        ) : (
          <SettingsLayout
            items={sections}
            activeId={section.id}
            hasChanges={(id) =>
              id === "sign-in"
                ? sessionDirty
                : Boolean(
                    sections
                      .find((item) => item.id === id)
                      ?.fields?.some((field) => changes.includes(field)),
                  )
            }
            onSelect={(id) =>
              setParams(
                yearId ? { section: id, year: yearId } : { section: id },
                { replace: true },
              )
            }
          >
            {notice ? (
              <p className="px-2 text-xs text-gray-700 lg:text-[0.8rem]">
                {notice}
              </p>
            ) : null}
            {section.id === "year" && financialYear ? (
              <YearSection
                year={financialYear}
                action={
                  canListYears ? (
                    <Link
                      to={`${prefix}/ledger/financial-years`}
                      className="text-xs font-semibold text-primary-700 underline underline-offset-2 lg:text-[0.8rem]"
                    >
                      Financial Years
                    </Link>
                  ) : null
                }
              />
            ) : null}
            {section.id === "contributions" ? (
              <ContributionsSection form={form} />
            ) : null}
            {section.id === "meetings" ? <MeetingsSection form={form} /> : null}
            {section.id === "loans" ? <LoansSection form={form} /> : null}
            {section.id === "vouchers" ? <VouchersSection form={form} /> : null}
            {section.id === "communications" ? (
              <CommunicationsSection form={form} canEdit={canEdit} />
            ) : null}
            {/* These two stay mounted, so an unsaved length or a running check survives a look at another section. */}
            <div hidden={section.id !== "sign-in"}>
              <SessionLengthPanel
                canEdit={canEdit}
                onDirtyChange={setSessionDirty}
              />
            </div>
            <div hidden={section.id !== "maintenance"}>
              <MaintenanceSection canEdit={canEdit} />
            </div>

            {canEdit && dirty ? (
              <UnsavedChanges
                message={
                  invalid.length
                    ? `Check ${invalid.map(fieldName).join(", ")}`
                    : `${changes.length} ${changes.length === 1 ? "change" : "changes"} not saved`
                }
                saving={saving}
                invalid={invalid.length > 0}
                onDiscard={() => setValues(saved)}
                onSave={() => setConfirmOpen(true)}
              />
            ) : null}
          </SettingsLayout>
        )}
      </AdminPageMain>

      <LeaveWarning dirty={canEdit && (dirty || sessionDirty)} />
      <NotificationModal
        isOpen={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        title="Save system settings?"
        message={
          planned
            ? `These values apply to ${financialYear.name} once it is activated.`
            : "These values are used immediately by new contribution validation, meeting workflows, fines and loan calculations."
        }
        confirmText="Save Settings"
        onConfirm={() => void save()}
      />
    </AdminPageLayout>
  );
}
