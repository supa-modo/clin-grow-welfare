import type { ReactNode } from "react";
import DateInput from "@/components/ui/DateInput";
import Input from "@/components/ui/Input";
import ToggleSwitch from "@/components/ui/ToggleSwitch";
import { SettingRow, SettingsPanel } from "./SettingsPanel";
import {
  fieldError,
  isChanged,
  rolesOf,
  type NumberField,
  type RoleField,
  type SettingsForm,
  type VoucherSignatoryRole,
} from "./settingsModel";

export function NumberControl({
  label,
  value,
  unit,
  min,
  max,
  step,
  disabled,
  onChange,
}: {
  label: string;
  value: string | number;
  unit?: string;
  min?: number;
  max?: number;
  step?: number;
  disabled: boolean;
  onChange: (value: string) => void;
}) {
  return (
    <span className="flex items-center gap-2 whitespace-nowrap text-xs text-gray-600 lg:text-[0.85rem]">
      <Input
        aria-label={label}
        type="number"
        className="!w-24 bg-gray-50 text-right"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
      />
      {unit}
    </span>
  );
}

/** A number setting. `label` names the control for screen readers, with its unit. */
export function NumberRow({
  form,
  name,
  title,
  label,
  unit,
  help,
}: {
  form: SettingsForm;
  name: NumberField;
  title: string;
  label: string;
  unit: string;
  help: ReactNode;
}) {
  const value = form.values[name];
  const changed = isChanged(form, name);
  return (
    <SettingRow
      title={title}
      help={help}
      changed={changed}
      error={changed ? fieldError(form.values, name) : null}
    >
      <NumberControl
        label={label}
        unit={unit}
        value={value === undefined || Number.isNaN(value) ? "" : value}
        disabled={form.disabled}
        onChange={(next) =>
          form.onChange(name, next === "" ? Number.NaN : Number(next))
        }
      />
    </SettingRow>
  );
}

export function DateRow({
  form,
  name,
  title,
  help,
}: {
  form: SettingsForm;
  name: "startDate" | "endDate" | "savingsStopDate" | "agmDate";
  title: string;
  help: ReactNode;
}) {
  return (
    <SettingRow title={title} help={help} changed={isChanged(form, name)}>
      <div className="w-44">
        <DateInput
          aria-label={title}
          value={form.values[name] ?? ""}
          disabled={form.disabled}
          onChange={(event) => form.onChange(name, event.target.value)}
        />
      </div>
    </SettingRow>
  );
}

/** A switch that is on until someone turns it off. */
export function SwitchRow({
  form,
  name,
  title,
  help,
}: {
  form: SettingsForm;
  name: "meetingEmailRemindersEnabled" | "emailNotificationsEnabled";
  title: string;
  help: ReactNode;
}) {
  return (
    <SettingRow title={title} help={help} changed={isChanged(form, name)}>
      <ToggleSwitch
        title={title}
        variant="primary"
        checked={form.values[name] ?? true}
        disabled={form.disabled}
        onChange={(checked) => form.onChange(name, checked)}
      />
    </SettingRow>
  );
}

const OFFICERS: Array<{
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

/** A panel with a switch for each officer, where at least one must be on. */
export function OfficersPanel({
  form,
  name,
  title,
  description,
  duty,
}: {
  form: SettingsForm;
  name: RoleField;
  title: string;
  description: string;
  duty: string;
}) {
  const roles = rolesOf(form.values, name);
  const saved = rolesOf(form.saved, name);
  const error = fieldError(form.values, name);
  return (
    <SettingsPanel title={title} description={description}>
      {error ? (
        <p
          role="alert"
          className="px-5 py-3 text-xs font-semibold text-red-600 lg:text-[0.8rem]"
        >
          {error}
        </p>
      ) : null}
      {OFFICERS.map(({ value, label, help }) => {
        const on = roles.includes(value);
        return (
          <SettingRow
            key={value}
            title={label}
            help={help}
            changed={on !== saved.includes(value)}
          >
            <ToggleSwitch
              title={`${label} ${duty}`}
              variant="primary"
              checked={on}
              disabled={form.disabled}
              onChange={() =>
                form.onChange(
                  name,
                  on ? roles.filter((role) => role !== value) : [...roles, value],
                )
              }
            />
          </SettingRow>
        );
      })}
    </SettingsPanel>
  );
}
