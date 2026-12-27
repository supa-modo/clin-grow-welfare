import { useCallback, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import clsx from "clsx";
import { FiBell, FiDownload, FiRefreshCw, FiSave } from "react-icons/fi";
import {
  TbCalendarEvent,
  TbCash,
  TbFileInvoice,
  TbHeartbeat,
  TbLogin2,
  TbMoneybag,
  TbPercentage,
  TbSettings,
} from "react-icons/tb";
import { AdminPageLayout, AdminPageMain } from "@/layouts/AdminPageLayout";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { NotificationModal } from "@/components/ui/NotificationModal";
import { Modal } from "@/components/ui/Modal";
import Input from "@/components/ui/Input";
import DateInput from "@/components/ui/DateInput";
import ToggleSwitch from "@/components/ui/ToggleSwitch";
import { SettingsPageSkeleton } from "@/components/ui/Skeleton";
import { SessionLengthPanel } from "@/pages/admin/settings/SessionLengthPanel";
import {
  SettingRow,
  SettingsPanel,
} from "@/pages/admin/settings/SettingsPanel";
import { useUiStore } from "@/store/uiStore";
import { useAuthStore } from "@/store/auth";
import { ledgerApi } from "@/services/ledgerApi";
import { readBlobError } from "@/pages/admin/shared/adminFormatters";
import type { FinancialYear, WelfareSetting } from "@/types/ledger";
import { api } from "@/services/api";
import { PiUsersThreeDuotone } from "react-icons/pi";

type LoanIntegrityIssue = {
  code: string;
  severity: "ERROR" | "WARNING";
  category: string;
  loanNumber: string;
  memberName: string;
  message: string;
  expected?: string | number;
  actual?: string | number;
};
type LoanIntegrityResult = {
  generatedAt: string;
  checkedLoans: number;
  issueCount: number;
  errorCount: number;
  warningCount: number;
  healthy: boolean;
  issues: LoanIntegrityIssue[];
};

type VoucherSignatoryRole = NonNullable<
  WelfareSetting["voucherRequiredSignatoryRoles"]
>[number];

const VOUCHER_ROLE_OPTIONS: Array<{
  value: VoucherSignatoryRole;
  label: string;
  help: string;
}> = [
  {
    value: "CHAIRPERSON",
    label: "Chairperson",
    help: "The chairperson of the welfare group.",
  },
  {
    value: "TREASURER",
    label: "Treasurer",
    help: "The treasurer responsible for group funds.",
  },
  {
    value: "SECRETARY",
    label: "Secretary",
    help: "The secretary who keeps official records.",
  },
  {
    value: "NOMINATED_SIGNATORY",
    label: "Nominated Signatory",
    help: "An officer nominated to sign on behalf of the group.",
  },
];

type SettingsForm = Partial<WelfareSetting> & {
  startDate?: string;
  endDate?: string;
  savingsStopDate?: string;
  agmDate?: string;
};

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
  fields?: Array<keyof SettingsForm>;
}> = [
  {
    id: "year",
    label: "Financial year",
    description: "Open period, stop date and AGM",
    icon: <TbCalendarEvent className="h-5 w-5" />,
    fields: ["startDate", "endDate", "savingsStopDate", "agmDate"],
  },
  {
    id: "contributions",
    label: "Contributions",
    description: "Fees, shares and weekly savings",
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
    description: "Attendance fines and reminders",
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
    description: "Eligibility, interest and penalties",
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
    description: "Approvers and required signatories",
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
    description: "How long people stay signed in",
    icon: <TbLogin2 className="h-5 w-5" />,
  },
  {
    id: "maintenance",
    label: "Maintenance",
    description: "Backup and loan record checks",
    icon: <TbSettings className="h-5 w-5" />,
  },
];

const DEFAULT_MGMT_ROLES: VoucherSignatoryRole[] = ["CHAIRPERSON"];
const DEFAULT_SIGN_ROLES: VoucherSignatoryRole[] = ["TREASURER", "CHAIRPERSON"];

function isoDate(value?: string | null) {
  return value ? value.slice(0, 10) : "";
}

function apiError(error: unknown) {
  if (typeof error === "object" && error && "response" in error) {
    const response = (
      error as { response?: { data?: { message?: string; error?: string } } }
    ).response;
    return (
      response?.data?.message ??
      response?.data?.error ??
      "Failed to save settings."
    );
  }
  return "Failed to save settings.";
}

function sameValue(a: unknown, b: unknown) {
  return JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
}

function fieldChanged(
  form: SettingsForm,
  saved: SettingsForm,
  field: keyof SettingsForm,
) {
  return !sameValue(form[field], saved[field]);
}

function NumberControl({
  label,
  value,
  unit,
  disabled,
  onChange,
}: {
  label: string;
  value: string | number | undefined;
  unit?: string;
  disabled: boolean;
  onChange: (value: string) => void;
}) {
  return (
    <span className="flex items-center gap-2 whitespace-nowrap text-xs text-ink-500 lg:text-[0.875rem]">
      <Input
        aria-label={label}
        type="number"
        className="!w-28 text-right"
        value={value ?? ""}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
      />
      {unit}
    </span>
  );
}

export function SystemSettingsPage() {
  const user = useAuthStore((s) => s.user);
  const toastSuccess = useUiStore((s) => s.toastSuccess);
  const toastError = useUiStore((s) => s.toastError);
  const [params, setParams] = useSearchParams();
  const section =
    sections.find(({ id }) => id === params.get("section")) ?? sections[0];
  const [financialYear, setFinancialYear] = useState<FinancialYear | null>(
    null,
  );
  const [form, setForm] = useState<SettingsForm>({});
  const [savedForm, setSavedForm] = useState<SettingsForm>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [backupConfirmOpen, setBackupConfirmOpen] = useState(false);
  const [backingUp, setBackingUp] = useState(false);
  const [auditingLoans, setAuditingLoans] = useState(false);
  const [loanAudit, setLoanAudit] = useState<LoanIntegrityResult | null>(null);
  const canEdit = Boolean(
    user?.roles.some((role) =>
      [
        "SystemAdmin",
        "Chairperson",
        "Secretary",
        "AssistantSecretary",
      ].includes(role),
    ),
  );
  const [visibilitySaving, setVisibilitySaving] = useState(false);
  const queryClient = useQueryClient();
  const visibility = useQuery({
    queryKey: ["member-distribution-visibility", user?.id],
    queryFn: async () =>
      (
        await api.get<{
          financialYearId: string | null;
          financialYearName: string | null;
          visible: boolean;
        }>("/ledger/member-distribution-visibility")
      ).data,
    staleTime: 0,
    gcTime: 0,
    retry: 1,
  });
  const setVisibility = async (visible: boolean) => {
    if (!canEdit || visibilitySaving) return;
    setVisibilitySaving(true);
    try {
      const response = await api.put("/ledger/member-distribution-visibility", {
        visible,
      });
      queryClient.setQueryData(
        ["member-distribution-visibility", user?.id],
        response.data,
      );
      void queryClient.invalidateQueries({ queryKey: ["member-distribution"] });
      toastSuccess(
        visible
          ? "Members can now view their own distribution estimates."
          : "Member distribution estimates are now hidden.",
      );
    } catch (error) {
      toastError(apiError(error));
    } finally {
      setVisibilitySaving(false);
    }
  };

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { financialYear: fy } = await ledgerApi.getSystemSettings();
      const nextForm: SettingsForm = {
        startDate: isoDate(fy.startDate),
        endDate: isoDate(fy.endDate),
        savingsStopDate: isoDate(fy.savingsStopDate),
        agmDate: isoDate(fy.agmDate),
        ...(fy.settings ?? {}),
      };
      setFinancialYear(fy);
      setForm(nextForm);
      setSavedForm(nextForm);
    } catch (error) {
      toastError(apiError(error));
    } finally {
      setLoading(false);
    }
  }, [toastError]);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  const setField = (field: keyof SettingsForm, value: string, type: string) => {
    setForm((current) => ({
      ...current,
      [field]:
        type === "number"
          ? Number(value)
          : type === "checkbox"
            ? value === "true"
            : value,
    }));
  };

  const toggleVoucherRole = (
    field: "voucherManagementApproverRoles" | "voucherRequiredSignatoryRoles",
    role: VoucherSignatoryRole,
  ) => {
    setForm((current) => {
      const existing = (current[field] ??
        (field === "voucherManagementApproverRoles"
          ? DEFAULT_MGMT_ROLES
          : DEFAULT_SIGN_ROLES)) as VoucherSignatoryRole[];
      const next = existing.includes(role)
        ? existing.filter((entry) => entry !== role)
        : [...existing, role];
      return { ...current, [field]: next };
    });
  };

  const changedFields = useMemo(
    () =>
      (
        Object.keys({ ...savedForm, ...form }) as Array<keyof SettingsForm>
      ).filter(
        (field) =>
          field !== "id" &&
          field !== "financialYearId" &&
          field !== "memberDistributionVisible" &&
          fieldChanged(form, savedForm, field),
      ),
    [form, savedForm],
  );
  const dirty = changedFields.length > 0;
  const fieldsDisabled = loading || !financialYear || !canEdit;

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const save = async () => {
    if (!financialYear || !canEdit) return;
    const mgmtRoles = form.voucherManagementApproverRoles ?? DEFAULT_MGMT_ROLES;
    const signRoles = form.voucherRequiredSignatoryRoles ?? DEFAULT_SIGN_ROLES;
    if (!mgmtRoles.length || !signRoles.length) {
      toastError(
        "Select at least one management approver and one required signatory.",
      );
      return;
    }
    setSaving(true);
    try {
      const payload = { ...form } as SettingsForm & {
        id?: string;
        financialYearId?: string;
      };
      delete payload.id;
      delete payload.financialYearId;
      delete payload.memberDistributionVisible;
      await ledgerApi.updateSystemSettings({
        ...payload,
        startDate: payload.startDate || undefined,
        endDate: payload.endDate || undefined,
        savingsStopDate: payload.savingsStopDate || undefined,
        agmDate: payload.agmDate || undefined,
      });
      setConfirmOpen(false);
      toastSuccess("System settings updated.");
      await load();
    } catch (error) {
      toastError(apiError(error));
    } finally {
      setSaving(false);
    }
  };

  const downloadBackup = async () => {
    setBackingUp(true);
    try {
      await ledgerApi.downloadDatabaseBackup();
      setBackupConfirmOpen(false);
      toastSuccess("Database backup downloaded.");
    } catch (error) {
      toastError(await readBlobError(error));
    } finally {
      setBackingUp(false);
    }
  };

  const runLoanIntegrityAudit = async () => {
    setAuditingLoans(true);
    try {
      const response = await api.post("/loans/integrity-audit");
      setLoanAudit(response.data.data);
    } catch (error) {
      toastError(apiError(error));
    } finally {
      setAuditingLoans(false);
    }
  };

  const sectionHasChanges = (fields?: Array<keyof SettingsForm>) =>
    Boolean(fields?.some((field) => changedFields.includes(field)));

  const mgmtRoles = (form.voucherManagementApproverRoles ??
    DEFAULT_MGMT_ROLES) as VoucherSignatoryRole[];
  const signRoles = (form.voucherRequiredSignatoryRoles ??
    DEFAULT_SIGN_ROLES) as VoucherSignatoryRole[];

  return (
    <AdminPageLayout className="pb-8">
      <PageHeader
        title="System settings"
        subtitle="Live welfare configuration used by contributions, meetings, fines, loans, and year-end workflows."
        action={
          <Button
            variant="secondary"
            icon={<FiRefreshCw />}
            onClick={() => void load()}
            disabled={loading || dirty}
          >
            Refresh
          </Button>
        }
      />
      <AdminPageMain>
        {loading && !financialYear ? (
          <SettingsPageSkeleton />
        ) : (
          <>
            <div className="mb-5 rounded-[1.1rem] border border-ink-100 bg-white px-4 py-3 shadow-sm sm:px-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-extrabold text-ink-900">
                    {financialYear?.name ?? "No active financial year"}
                  </p>
                  <p className="text-xs text-ink-500">
                    {canEdit
                      ? "Changes apply immediately to new validations and workflow screens after refresh."
                      : "View-only access. Settings changes are handled by the chairperson or secretariat."}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <StatusBadge variant={canEdit ? "success" : "default"}>
                    {canEdit ? "Editable" : "View only"}
                  </StatusBadge>
                  <StatusBadge
                    status={financialYear?.status ?? "Unavailable"}
                    variant={
                      financialYear?.status === "OPEN" ? "success" : "warning"
                    }
                  >
                    {financialYear?.status ?? "Unavailable"}
                  </StatusBadge>
                </div>
              </div>
            </div>

            <div className="grid min-w-0 items-start gap-5 lg:grid-cols-[19rem_minmax(0,1fr)]">
              <nav
                aria-label="Settings sections"
                className="flex gap-1 overflow-x-auto rounded-[1.1rem] border border-ink-100 bg-white p-2 shadow-sm lg:sticky lg:top-4 lg:flex-col"
              >
                {sections.map((item) => {
                  const active = item.id === section.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      aria-current={active ? "page" : undefined}
                      onClick={() =>
                        setParams({ section: item.id }, { replace: true })
                      }
                      className={clsx(
                        "flex shrink-0 items-start gap-3 rounded-xl px-3 py-2.5 hover:cursor-pointer text-left transition-colors focus-visible:outline focus-visible:outline-gray-500",
                        active
                          ? "bg-gray-300 text-amber-900"
                          : "text-gray-700 hover:bg-gray-100",
                      )}
                    >
                      <span
                        aria-hidden
                        className={clsx(
                          "text-lg pt-0.5",
                          active ? "text-amber-900" : "text-gray-600",
                        )}
                      >
                        {item.icon}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block whitespace-nowrap text-[0.875rem] font-bold lg:text-sm">
                          {item.label}
                        </span>
                        <span className="hidden text-[0.75rem] text-ink-500 lg:block lg:text-[0.875rem]">
                          {item.description}
                        </span>
                      </span>
                      {sectionHasChanges(item.fields) ? (
                        <span
                          title="Changes not saved"
                          className="h-2 w-2 shrink-0 rounded-full bg-amber-500"
                        />
                      ) : null}
                    </button>
                  );
                })}
              </nav>

              <div className="min-w-0 space-y-5">
                {section.id === "year" ? (
                  <SettingsPanel
                    title="Operating period"
                    description="Controls the open financial year and AGM/end-year dates. On or after the savings stop date, meetings collect fines and loan repayments only. Lending stays closed until the next financial year opens. The constitution sets the stop date as the last Thursday of September."
                  >
                    <SettingRow
                      title="Start date"
                      help="The first day of the open operating period."
                      changed={fieldChanged(form, savedForm, "startDate")}
                    >
                      <div className="w-44">
                        <DateInput
                          aria-label="Start date"
                          value={form.startDate ?? ""}
                          disabled={fieldsDisabled}
                          onChange={(event) =>
                            setField("startDate", event.target.value, "date")
                          }
                        />
                      </div>
                    </SettingRow>
                    <SettingRow
                      title="End date"
                      help="The last day of the financial year."
                      changed={fieldChanged(form, savedForm, "endDate")}
                    >
                      <div className="w-44">
                        <DateInput
                          aria-label="End date"
                          value={form.endDate ?? ""}
                          disabled={fieldsDisabled}
                          onChange={(event) =>
                            setField("endDate", event.target.value, "date")
                          }
                        />
                      </div>
                    </SettingRow>
                    <SettingRow
                      title="Savings stop date"
                      help="Meetings on or after this date skip weekly savings and new lending. Continue with fines, repayments, summary and AOB, then close."
                      changed={fieldChanged(form, savedForm, "savingsStopDate")}
                    >
                      <div className="w-44">
                        <DateInput
                          aria-label="Savings stop date"
                          value={form.savingsStopDate ?? ""}
                          disabled={fieldsDisabled}
                          onChange={(event) =>
                            setField(
                              "savingsStopDate",
                              event.target.value,
                              "date",
                            )
                          }
                        />
                      </div>
                    </SettingRow>
                    <SettingRow
                      title="AGM / year close date"
                      help="The date used for the annual general meeting and year close."
                      changed={fieldChanged(form, savedForm, "agmDate")}
                    >
                      <div className="w-44">
                        <DateInput
                          aria-label="AGM / year close date"
                          value={form.agmDate ?? ""}
                          disabled={fieldsDisabled}
                          onChange={(event) =>
                            setField("agmDate", event.target.value, "date")
                          }
                        />
                      </div>
                    </SettingRow>
                  </SettingsPanel>
                ) : null}

                {section.id === "contributions" ? (
                  <SettingsPanel
                    title="Contribution rules"
                    description="Used by contribution posting, meeting collections, and member balances."
                  >
                    <SettingRow
                      title="Registration fee"
                      help="Charged when a new member joins."
                      changed={fieldChanged(
                        form,
                        savedForm,
                        "registrationFeeAmount",
                      )}
                    >
                      <NumberControl
                        label="Registration fee (KES)"
                        value={form.registrationFeeAmount}
                        unit="KES"
                        disabled={fieldsDisabled}
                        onChange={(value) =>
                          setField("registrationFeeAmount", value, "number")
                        }
                      />
                    </SettingRow>
                    <SettingRow
                      title="Minimum share capital"
                      help="The lowest share capital a member must hold."
                      changed={fieldChanged(form, savedForm, "minShareCapital")}
                    >
                      <NumberControl
                        label="Minimum share capital (KES)"
                        value={form.minShareCapital}
                        unit="KES"
                        disabled={fieldsDisabled}
                        onChange={(value) =>
                          setField("minShareCapital", value, "number")
                        }
                      />
                    </SettingRow>
                    <SettingRow
                      title="Maximum share capital"
                      help="The highest share capital a member may hold."
                      changed={fieldChanged(form, savedForm, "maxShareCapital")}
                    >
                      <NumberControl
                        label="Maximum share capital (KES)"
                        value={form.maxShareCapital}
                        unit="KES"
                        disabled={fieldsDisabled}
                        onChange={(value) =>
                          setField("maxShareCapital", value, "number")
                        }
                      />
                    </SettingRow>
                    <SettingRow
                      title="Minimum weekly savings"
                      help="The smallest weekly savings amount accepted at a meeting."
                      changed={fieldChanged(
                        form,
                        savedForm,
                        "minWeeklySavings",
                      )}
                    >
                      <NumberControl
                        label="Minimum weekly savings (KES)"
                        value={form.minWeeklySavings}
                        unit="KES"
                        disabled={fieldsDisabled}
                        onChange={(value) =>
                          setField("minWeeklySavings", value, "number")
                        }
                      />
                    </SettingRow>
                    <SettingRow
                      title="Maximum weekly savings"
                      help="The largest weekly savings amount accepted at a meeting."
                      changed={fieldChanged(
                        form,
                        savedForm,
                        "maxWeeklySavings",
                      )}
                    >
                      <NumberControl
                        label="Maximum weekly savings (KES)"
                        value={form.maxWeeklySavings}
                        unit="KES"
                        disabled={fieldsDisabled}
                        onChange={(value) =>
                          setField("maxWeeklySavings", value, "number")
                        }
                      />
                    </SettingRow>
                    <SettingRow
                      title="Monthly welfare kitty"
                      help="The monthly welfare contribution expected from each member."
                      changed={fieldChanged(
                        form,
                        savedForm,
                        "monthlyWelfareContribution",
                      )}
                    >
                      <NumberControl
                        label="Monthly welfare kitty (KES)"
                        value={form.monthlyWelfareContribution}
                        unit="KES"
                        disabled={fieldsDisabled}
                        onChange={(value) =>
                          setField(
                            "monthlyWelfareContribution",
                            value,
                            "number",
                          )
                        }
                      />
                    </SettingRow>
                  </SettingsPanel>
                ) : null}

                {section.id === "meetings" ? (
                  <>
                    <SettingsPanel
                      title="Attendance fines"
                      description="Used during attendance, fines generation, and meeting notification workflows."
                    >
                      <SettingRow
                        title="Late attendance fine"
                        help="Charged when a member arrives late."
                        changed={fieldChanged(form, savedForm, "lateFine")}
                      >
                        <NumberControl
                          label="Late attendance fine (KES)"
                          value={form.lateFine}
                          unit="KES"
                          disabled={fieldsDisabled}
                          onChange={(value) =>
                            setField("lateFine", value, "number")
                          }
                        />
                      </SettingRow>
                      <SettingRow
                        title="Absent with apology"
                        help="Fee charged when a member is absent and has sent an apology."
                        changed={fieldChanged(
                          form,
                          savedForm,
                          "monthlyAbsentFineWithApology",
                        )}
                      >
                        <NumberControl
                          label="Absent with apology fee (KES)"
                          value={form.monthlyAbsentFineWithApology}
                          unit="KES"
                          disabled={fieldsDisabled}
                          onChange={(value) =>
                            setField(
                              "monthlyAbsentFineWithApology",
                              value,
                              "number",
                            )
                          }
                        />
                      </SettingRow>
                      <SettingRow
                        title="Absent without apology"
                        help="Fine charged when a member is absent without an apology."
                        changed={fieldChanged(
                          form,
                          savedForm,
                          "monthlyAbsentFineWithoutApology",
                        )}
                      >
                        <NumberControl
                          label="Absent without apology fine (KES)"
                          value={form.monthlyAbsentFineWithoutApology}
                          unit="KES"
                          disabled={fieldsDisabled}
                          onChange={(value) =>
                            setField(
                              "monthlyAbsentFineWithoutApology",
                              value,
                              "number",
                            )
                          }
                        />
                      </SettingRow>
                      <SettingRow
                        title="Weekly savings not paid"
                        help="Fine charged when the weekly savings amount is not paid."
                        changed={fieldChanged(
                          form,
                          savedForm,
                          "unpaidWeeklySavingsFine",
                        )}
                      >
                        <NumberControl
                          label="Weekly savings not paid fine (KES)"
                          value={form.unpaidWeeklySavingsFine}
                          unit="KES"
                          disabled={fieldsDisabled}
                          onChange={(value) =>
                            setField("unpaidWeeklySavingsFine", value, "number")
                          }
                        />
                      </SettingRow>
                    </SettingsPanel>
                    <SettingsPanel title="Meeting emails">
                      <SettingRow
                        title="Send meeting emails"
                        help="Email members about upcoming meetings and related notices."
                        changed={fieldChanged(
                          form,
                          savedForm,
                          "meetingEmailRemindersEnabled",
                        )}
                      >
                        <ToggleSwitch
                          checked={Boolean(
                            form.meetingEmailRemindersEnabled ?? true,
                          )}
                          disabled={fieldsDisabled}
                          onChange={(checked) =>
                            setField(
                              "meetingEmailRemindersEnabled",
                              String(checked),
                              "checkbox",
                            )
                          }
                          variant="success"
                          title="Send meeting emails"
                        />
                      </SettingRow>
                    </SettingsPanel>
                  </>
                ) : null}

                {section.id === "loans" ? (
                  <SettingsPanel
                    title="Loan rules"
                    description="Used by loan eligibility, applications, interest, rollover, and penalties."
                  >
                    <SettingRow
                      title="Monthly interest rate"
                      help="Interest charged each month on an active loan."
                      changed={fieldChanged(
                        form,
                        savedForm,
                        "loanInterestRateMonthly",
                      )}
                    >
                      <NumberControl
                        label="Loan interest rate (% monthly)"
                        value={form.loanInterestRateMonthly}
                        unit="% monthly"
                        disabled={fieldsDisabled}
                        onChange={(value) =>
                          setField("loanInterestRateMonthly", value, "number")
                        }
                      />
                    </SettingRow>
                    <SettingRow
                      title="Loan multiplier limit"
                      help="How many times a member’s qualifying balance they may borrow."
                      changed={fieldChanged(
                        form,
                        savedForm,
                        "loanMultiplierLimit",
                      )}
                    >
                      <NumberControl
                        label="Loan multiplier limit"
                        value={form.loanMultiplierLimit}
                        unit="times"
                        disabled={fieldsDisabled}
                        onChange={(value) =>
                          setField("loanMultiplierLimit", value, "number")
                        }
                      />
                    </SettingRow>
                    <SettingRow
                      title="Minimum loan"
                      help="The smallest loan, as a percentage of the member’s maximum."
                      changed={fieldChanged(
                        form,
                        savedForm,
                        "loanMinimumPercent",
                      )}
                    >
                      <NumberControl
                        label="Minimum loan (% of member's maximum)"
                        value={form.loanMinimumPercent}
                        unit="% of maximum"
                        disabled={fieldsDisabled}
                        onChange={(value) =>
                          setField("loanMinimumPercent", value, "number")
                        }
                      />
                    </SettingRow>
                    <SettingRow
                      title="Standard term"
                      help="The default repayment period for a new loan."
                      changed={fieldChanged(
                        form,
                        savedForm,
                        "loanStandardTermDays",
                      )}
                    >
                      <NumberControl
                        label="Standard term (days)"
                        value={form.loanStandardTermDays}
                        unit="days"
                        disabled={fieldsDisabled}
                        onChange={(value) =>
                          setField("loanStandardTermDays", value, "number")
                        }
                      />
                    </SettingRow>
                    <SettingRow
                      title="Maximum rollover"
                      help="How many months a loan may be rolled over."
                      changed={fieldChanged(
                        form,
                        savedForm,
                        "loanMaxRolloverMonths",
                      )}
                    >
                      <NumberControl
                        label="Max rollover months"
                        value={form.loanMaxRolloverMonths}
                        unit="months"
                        disabled={fieldsDisabled}
                        onChange={(value) =>
                          setField("loanMaxRolloverMonths", value, "number")
                        }
                      />
                    </SettingRow>
                    <SettingRow
                      title="Late or default penalty rate"
                      help="Percentage penalty applied when a loan is late or in default."
                      changed={fieldChanged(form, savedForm, "latePenaltyRate")}
                    >
                      <NumberControl
                        label="Late/default penalty rate (%)"
                        value={form.latePenaltyRate}
                        unit="%"
                        disabled={fieldsDisabled}
                        onChange={(value) =>
                          setField("latePenaltyRate", value, "number")
                        }
                      />
                    </SettingRow>
                    <SettingRow
                      title="Fixed late penalty"
                      help="A fixed amount added when a loan repayment is late."
                      changed={fieldChanged(
                        form,
                        savedForm,
                        "loanLatePenaltyFixed",
                      )}
                    >
                      <NumberControl
                        label="Fixed late penalty (KES)"
                        value={form.loanLatePenaltyFixed}
                        unit="KES"
                        disabled={fieldsDisabled}
                        onChange={(value) =>
                          setField("loanLatePenaltyFixed", value, "number")
                        }
                      />
                    </SettingRow>
                  </SettingsPanel>
                ) : null}

                {section.id === "vouchers" ? (
                  <>
                    <SettingsPanel
                      title="Management approvers"
                      description="Officers who must management-approve a disbursement voucher. Select at least one."
                    >
                      {VOUCHER_ROLE_OPTIONS.map((option) => (
                        <SettingRow
                          key={`mgmt-${option.value}`}
                          title={option.label}
                          help={option.help}
                          changed={
                            mgmtRoles.includes(option.value) !==
                            (
                              (savedForm.voucherManagementApproverRoles ??
                                DEFAULT_MGMT_ROLES) as VoucherSignatoryRole[]
                            ).includes(option.value)
                          }
                        >
                          <ToggleSwitch
                            checked={mgmtRoles.includes(option.value)}
                            disabled={fieldsDisabled}
                            onChange={() =>
                              toggleVoucherRole(
                                "voucherManagementApproverRoles",
                                option.value,
                              )
                            }
                            variant="primary"
                            title={`${option.label} management approver`}
                          />
                        </SettingRow>
                      ))}
                    </SettingsPanel>
                    <SettingsPanel
                      title="Required signatories"
                      description="All selected signature roles must sign. Select at least one."
                    >
                      {VOUCHER_ROLE_OPTIONS.map((option) => (
                        <SettingRow
                          key={`sign-${option.value}`}
                          title={option.label}
                          help={option.help}
                          changed={
                            signRoles.includes(option.value) !==
                            (
                              (savedForm.voucherRequiredSignatoryRoles ??
                                DEFAULT_SIGN_ROLES) as VoucherSignatoryRole[]
                            ).includes(option.value)
                          }
                        >
                          <ToggleSwitch
                            checked={signRoles.includes(option.value)}
                            disabled={fieldsDisabled}
                            onChange={() =>
                              toggleVoucherRole(
                                "voucherRequiredSignatoryRoles",
                                option.value,
                              )
                            }
                            variant="primary"
                            title={`${option.label} required signatory`}
                          />
                        </SettingRow>
                      ))}
                    </SettingsPanel>
                  </>
                ) : null}

                {section.id === "communications" ? (
                  <>
                    <SettingsPanel
                      title="Email delivery"
                      description="Controls system-wide email delivery for operational notices and member messages."
                    >
                      <SettingRow
                        title="Master email notifications"
                        help="When this is off, the system does not send operational or member emails."
                        changed={fieldChanged(
                          form,
                          savedForm,
                          "emailNotificationsEnabled",
                        )}
                      >
                        <ToggleSwitch
                          checked={Boolean(
                            form.emailNotificationsEnabled ?? true,
                          )}
                          disabled={fieldsDisabled}
                          onChange={(checked) =>
                            setField(
                              "emailNotificationsEnabled",
                              String(checked),
                              "checkbox",
                            )
                          }
                          variant="primary"
                          title="Master email notifications"
                        />
                      </SettingRow>
                    </SettingsPanel>
                    <SettingsPanel
                      title="Member distribution visibility"
                      description="Show each member their own income-share estimate, the default formula, group totals and their capital history. Other members’ individual balances are never shown. Off hides the dashboard amount and blocks the details and history."
                    >
                      <SettingRow
                        title="Show member distribution estimates"
                        help={
                          <>
                            This control saves immediately and remains available
                            during year closing. It does not approve or post a
                            payout.{" "}
                            <span className="font-semibold text-primary-700">
                              {visibility.data?.financialYearName ??
                                "No eligible financial year"}{" "}
                              ·{" "}
                              {visibilitySaving
                                ? "Updating…"
                                : visibility.isPending
                                  ? "Loading visibility…"
                                  : visibility.isError
                                    ? "Visibility unavailable"
                                    : visibility.data?.visible
                                      ? "Visible to members"
                                      : "Hidden from members"}
                            </span>
                            {visibility.isError ? (
                              <>
                                {" "}
                                <button
                                  type="button"
                                  className="font-semibold text-red-700 underline"
                                  onClick={() => void visibility.refetch()}
                                >
                                  Try again
                                </button>
                              </>
                            ) : null}
                          </>
                        }
                        error={
                          visibility.isError
                            ? "Visibility could not be loaded."
                            : null
                        }
                      >
                        <ToggleSwitch
                          checked={visibility.data?.visible ?? false}
                          disabled={
                            !canEdit ||
                            visibilitySaving ||
                            visibility.isPending ||
                            visibility.isError ||
                            !visibility.data?.financialYearId
                          }
                          onChange={(checked) => void setVisibility(checked)}
                          title="Show member distribution estimates"
                          variant="primary"
                        />
                      </SettingRow>
                    </SettingsPanel>
                  </>
                ) : null}

                {/* Stays mounted, so an unsaved length survives a look at another section. */}
                <div hidden={section.id !== "sign-in"}>
                  <SessionLengthPanel canEdit={canEdit} />
                </div>

                {section.id === "maintenance" ? (
                  <>
                    {canEdit ? (
                      <SettingsPanel
                        title="Database backup"
                        description="Download a full PostgreSQL backup of the welfare database to this computer for disaster recovery."
                        action={
                          <Button
                            variant="secondary"
                            icon={<FiDownload />}
                            disabled={loading || backingUp}
                            isLoading={backingUp}
                            onClick={() => setBackupConfirmOpen(true)}
                          >
                            Download backup
                          </Button>
                        }
                      >
                        <div className="px-5 py-4">
                          <p className="text-xs font-semibold text-amber-700 lg:text-[0.875rem]">
                            The file contains sensitive member and financial
                            data. Store it securely and do not share it
                            casually.
                          </p>
                        </div>
                      </SettingsPanel>
                    ) : null}
                    <SettingsPanel
                      title="Loan records integrity"
                      description="Check every active loan for balance mismatches, repayment allocation errors, incorrect return dates, rollover gaps, stale statuses, and missing journal links."
                      action={
                        <Button
                          variant="secondary"
                          icon={<TbHeartbeat />}
                          isLoading={auditingLoans}
                          disabled={loading || auditingLoans}
                          onClick={() => void runLoanIntegrityAudit()}
                        >
                          Check active loans
                        </Button>
                      }
                    >
                      <div className="px-5 py-4">
                        <p className="flex items-center gap-2 text-xs font-semibold text-primary-700 lg:text-[0.875rem]">
                          <TbCash className="h-4 w-4" />
                          This is a read-only check and will not change loan
                          records.
                        </p>
                      </div>
                    </SettingsPanel>
                  </>
                ) : null}

                {canEdit && dirty ? (
                  <div
                    role="status"
                    className="sticky bottom-4 z-20 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-ink-100 bg-white px-5 py-3 shadow-xl"
                  >
                    <p className="text-xs font-semibold text-ink-700">
                      {changedFields.length}{" "}
                      {changedFields.length === 1 ? "change" : "changes"} not
                      saved
                    </p>
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        rounded="full"
                        variant="secondary"
                        disabled={saving}
                        onClick={() => setForm(savedForm)}
                      >
                        Discard
                      </Button>
                      <Button
                        size="sm"
                        rounded="full"
                        icon={<FiSave />}
                        isLoading={saving}
                        disabled={!financialYear || saving}
                        onClick={() => setConfirmOpen(true)}
                      >
                        Save changes
                      </Button>
                    </div>
                  </div>
                ) : null}
              </div>
            </div>
          </>
        )}
      </AdminPageMain>

      <NotificationModal
        isOpen={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        title="Save system settings?"
        message="These values are used immediately by new contribution validation, meeting workflows, fines, loan calculations, and financial-year rules."
        confirmText="Save Settings"
        onConfirm={() => void save()}
      />

      <Modal
        open={Boolean(loanAudit)}
        title={
          loanAudit?.healthy
            ? "All active loans passed"
            : "Loan integrity issues found"
        }
        subtitle={
          loanAudit
            ? `${loanAudit.checkedLoans} active loan(s) checked · ${loanAudit.errorCount} errors · ${loanAudit.warningCount} warnings`
            : undefined
        }
        size="xl"
        onClose={() => setLoanAudit(null)}
        footer={
          <div className="flex justify-end">
            <Button onClick={() => setLoanAudit(null)}>Close</Button>
          </div>
        }
      >
        {loanAudit?.healthy ? (
          <div className="rounded-xl border border-green-200 bg-green-50 p-5 text-sm font-semibold text-green-800">
            Balances, repayment allocations, dates, rollovers, statuses, and
            journal links are internally consistent as of this check.
          </div>
        ) : (
          <div className="max-h-[65vh] space-y-3 overflow-y-auto pr-1">
            {loanAudit?.issues.map((issue, index) => (
              <article
                key={`${issue.loanNumber}-${issue.code}-${index}`}
                className={`rounded-xl border p-4 ${issue.severity === "ERROR" ? "border-red-200 bg-red-50/70" : "border-amber-200 bg-amber-50/70"}`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-extrabold text-ink-900">
                      {issue.loanNumber} · {issue.memberName}
                    </p>
                    <p className="mt-1 text-sm text-ink-700">{issue.message}</p>
                  </div>
                  <div className="flex gap-2">
                    <StatusBadge
                      status={issue.severity}
                      variant={
                        issue.severity === "ERROR" ? "danger" : "warning"
                      }
                    />
                    <Badge tone="neutral">{issue.category}</Badge>
                  </div>
                </div>
                {issue.expected !== undefined || issue.actual !== undefined ? (
                  <div className="mt-3 grid gap-2 text-xs sm:grid-cols-2">
                    <div className="rounded-lg bg-white/80 px-3 py-2">
                      <span className="font-bold text-ink-500">Expected:</span>{" "}
                      <span className="font-semibold text-ink-800">
                        {String(issue.expected ?? "—")}
                      </span>
                    </div>
                    <div className="rounded-lg bg-white/80 px-3 py-2">
                      <span className="font-bold text-ink-500">Recorded:</span>{" "}
                      <span className="font-semibold text-ink-800">
                        {String(issue.actual ?? "—")}
                      </span>
                    </div>
                  </div>
                ) : null}
              </article>
            ))}
          </div>
        )}
      </Modal>

      <NotificationModal
        isOpen={backupConfirmOpen}
        onClose={() => !backingUp && setBackupConfirmOpen(false)}
        title="Download database backup?"
        message="This will create a compressed SQL dump of the full database and download it to this computer. The process may take a minute depending on database size."
        confirmText="Download backup"
        onConfirm={() => void downloadBackup()}
      />
    </AdminPageLayout>
  );
}
