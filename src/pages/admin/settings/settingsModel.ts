import type { WelfareSetting } from "@/types/ledger";

export type VoucherSignatoryRole = NonNullable<
  WelfareSetting["voucherRequiredSignatoryRoles"]
>[number];

export type SettingsValues = Partial<WelfareSetting> & {
  startDate?: string;
  endDate?: string;
  savingsStopDate?: string;
  agmDate?: string;
};
export type SettingsField = keyof SettingsValues;

export type SettingsForm = {
  values: SettingsValues;
  saved: SettingsValues;
  disabled: boolean;
  onChange: (field: SettingsField, value: unknown) => void;
};

/** The limits the server checks, so a wrong value is caught before saving. */
const NUMBER_RULES = {
  registrationFeeAmount: { name: "registration fee" },
  minShareCapital: { name: "minimum share capital" },
  maxShareCapital: { name: "maximum share capital" },
  minWeeklySavings: { name: "minimum weekly savings" },
  maxWeeklySavings: { name: "maximum weekly savings" },
  monthlyWelfareContribution: { name: "monthly welfare kitty" },
  lateFine: { name: "late attendance fine" },
  monthlyAbsentFineWithApology: { name: "absent with apology" },
  monthlyAbsentFineWithoutApology: { name: "absent without apology" },
  unpaidWeeklySavingsFine: { name: "weekly savings not paid" },
  loanInterestRateMonthly: { name: "monthly interest rate" },
  loanMultiplierLimit: { name: "loan multiplier limit" },
  loanMinimumPercent: { name: "minimum loan", max: 100 },
  loanStandardTermDays: { name: "standard term", min: 1, whole: true },
  loanMaxRolloverMonths: { name: "maximum rollover", whole: true },
  latePenaltyRate: { name: "late or default penalty rate" },
  loanLatePenaltyFixed: { name: "fixed late penalty" },
} satisfies Partial<
  Record<
    SettingsField,
    { name: string; min?: number; max?: number; whole?: boolean }
  >
>;

export type NumberField = keyof typeof NUMBER_RULES;
type NumberRule = { name: string; min?: number; max?: number; whole?: boolean };

const numberRule = (field: SettingsField): NumberRule | undefined =>
  field in NUMBER_RULES ? NUMBER_RULES[field as NumberField] : undefined;

const DEFAULT_ROLES = {
  voucherManagementApproverRoles: ["CHAIRPERSON"],
  voucherRequiredSignatoryRoles: ["TREASURER", "CHAIRPERSON"],
} satisfies Record<string, VoucherSignatoryRole[]>;

export type RoleField = keyof typeof DEFAULT_ROLES;

export const rolesOf = (
  values: SettingsValues,
  field: RoleField,
): VoucherSignatoryRole[] => values[field] ?? DEFAULT_ROLES[field];

/** Money and rates arrive as text. As numbers, typing the saved value back counts as no change. */
export function withNumbers(values: SettingsValues): SettingsValues {
  return Object.fromEntries(
    Object.entries(values).map(([field, value]) => [
      field,
      numberRule(field as SettingsField) && value != null
        ? Number(value)
        : value,
    ]),
  );
}

/** An emptied number is NaN, which still differs from a setting that was never set. */
const comparable = (value: unknown) =>
  Number.isNaN(value) ? "empty" : JSON.stringify(value ?? null);

export const isChanged = (
  { values, saved }: Pick<SettingsForm, "values" | "saved">,
  field: SettingsField,
) => comparable(values[field]) !== comparable(saved[field]);

const NOT_EDITED_HERE: SettingsField[] = [
  "id",
  "financialYearId",
  "memberDistributionVisible",
];

export function changedFields(values: SettingsValues, saved: SettingsValues) {
  return (
    Object.keys({ ...saved, ...values }) as SettingsField[]
  ).filter(
    (field) =>
      !NOT_EDITED_HERE.includes(field) && isChanged({ values, saved }, field),
  );
}

export function fieldError(values: SettingsValues, field: SettingsField) {
  if (field in DEFAULT_ROLES) {
    return rolesOf(values, field as RoleField).length
      ? null
      : "Select at least one officer.";
  }
  const rule = numberRule(field);
  if (!rule) return null;
  const { min = 0, max, whole } = rule;
  const value = Number(values[field]);
  if (
    Number.isFinite(value) &&
    value >= min &&
    (max === undefined || value <= max) &&
    (!whole || Number.isInteger(value))
  ) {
    return null;
  }
  const kind = whole ? "whole number" : "number";
  return max === undefined
    ? `Enter a ${kind}, ${min} or more.`
    : `Enter a ${kind} from ${min} to ${max}.`;
}

export function fieldName(field: SettingsField) {
  if (field === "voucherManagementApproverRoles") return "management approvers";
  if (field === "voucherRequiredSignatoryRoles") return "required signatories";
  return numberRule(field)?.name ?? field;
}

export function apiError(error: unknown) {
  const data = (
    error as { response?: { data?: { message?: string; error?: string } } }
  )?.response?.data;
  return data?.message ?? data?.error ?? "Failed to save settings.";
}
