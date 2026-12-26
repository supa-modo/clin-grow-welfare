import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import Input from "@/components/ui/Input";
import DateInput from "@/components/ui/DateInput";
import { CentreModal } from "@/components/ui/CentreModal";
import Select from "@/components/ui/Select";
import SearchableDropdown, {
  type DropdownOption,
} from "@/components/ui/SearchableDropdown";
import ToggleSwitch from "@/components/ui/ToggleSwitch";
import { Button } from "@/components/ui/Button";
import { memberApi } from "@/services/memberApi";
import type { Member, MemberFormValues } from "@/types/member";

const relationships = [
  "Spouse",
  "Child",
  "Parent",
  "Sibling",
  "Guardian",
  "Other relative",
  "Friend",
];

function FormSection({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <fieldset className="grid gap-x-6 gap-y-3 py-5 first:pt-1 last:pb-0 md:grid-cols-[10.5rem_minmax(0,1fr)]">
      <legend className="sr-only">{title}</legend>
      <div>
        <p aria-hidden className="text-sm font-bold text-ink-900">
          {title}
        </p>
        {description ? (
          <p className="mt-1 text-xs text-ink-500">{description}</p>
        ) : null}
      </div>
      <div className="grid min-w-0 gap-4 sm:grid-cols-2">{children}</div>
    </fieldset>
  );
}

type MemberFormErrors = Partial<Record<keyof MemberFormValues, string>>;

const initialValues: MemberFormValues = {
  firstName: "",
  lastName: "",
  email: "",
  phone: "",
  idNumber: "",
  dateJoined: new Date().toISOString().slice(0, 10),
  introducedByMemberId: "",
  registrationFeePaid: false,
  beneficiaryName: "",
  beneficiaryPhone: "",
  beneficiaryRelationship: "",
};

function valuesFromMember(member?: Member | null): MemberFormValues {
  if (!member) return initialValues;
  return {
    firstName: member.firstName ?? "",
    lastName: member.lastName ?? "",
    email: member.email ?? "",
    phone: member.phone ?? "",
    idNumber: member.idNumber ?? "",
    dateJoined: member.dateJoined
      ? member.dateJoined.slice(0, 10)
      : initialValues.dateJoined,
    introducedByMemberId: member.introducedByMemberId ?? "",
    registrationFeePaid: Boolean(member.registrationFeePaid),
    beneficiaryName: member.beneficiaryName ?? "",
    beneficiaryPhone: member.beneficiaryPhone ?? "",
    beneficiaryRelationship: member.beneficiaryRelationship ?? "",
  };
}

function validate(values: MemberFormValues) {
  const errors: MemberFormErrors = {};
  if (!values.firstName.trim()) errors.firstName = "First name is required.";
  if (!values.lastName.trim()) errors.lastName = "Last name is required.";
  if (!values.email?.trim())
    errors.email = "Email is required for member portal login credentials.";
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email))
    errors.email = "Enter a valid email address.";
  if (!values.phone?.trim()) errors.phone = "Phone number is required.";
  else if (!/^[+\d][\d\s-]{6,}$/.test(values.phone))
    errors.phone = "Enter a valid phone number.";
  if (!values.beneficiaryName.trim())
    errors.beneficiaryName = "Beneficiary name is required.";
  if (!values.beneficiaryPhone.trim())
    errors.beneficiaryPhone = "Beneficiary phone is required.";
  if (!values.beneficiaryRelationship.trim())
    errors.beneficiaryRelationship = "Relationship is required.";
  return errors;
}

export type MemberFormModalProps = {
  open: boolean;
  member?: Member | null;
  submitting?: boolean;
  error?: string;
  onClose: () => void;
  onSubmit: (values: MemberFormValues) => Promise<void> | void;
};

export function MemberFormModal({
  open,
  member,
  submitting,
  error,
  onClose,
  onSubmit,
}: MemberFormModalProps) {
  const isEdit = Boolean(member);
  const [values, setValues] = useState<MemberFormValues>(initialValues);
  const [errors, setErrors] = useState<MemberFormErrors>({});
  const [introducerOptions, setIntroducerOptions] = useState<DropdownOption[]>(
    [],
  );

  const loadIntroducers = useCallback(
    async (search = "") => {
      try {
        const data = await memberApi.list({
          page: 1,
          pageSize: 50,
          search,
          status: "ACTIVE",
        });
        const rows = data.data ?? data.members ?? [];
        setIntroducerOptions(
          rows
            .filter((row) => row.id !== member?.id)
            .map((row) => ({
              value: row.id,
              label: `${row.membershipNumber} - ${row.name}`,
            })),
        );
      } catch {
        setIntroducerOptions([]);
      }
    },
    [member?.id],
  );

  useEffect(() => {
    if (open) {
      setValues(valuesFromMember(member));
      setErrors({});
      void loadIntroducers();
    }
  }, [member, open, loadIntroducers]);

  const introducerDropdownOptions = useMemo(() => {
    const selectedId = values.introducedByMemberId?.trim();
    if (!selectedId || introducerOptions.some((o) => o.value === selectedId)) {
      return introducerOptions;
    }
    const intro = member?.introducedBy;
    if (intro?.id === selectedId) {
      return [
        {
          value: intro.id,
          label: `${intro.membershipNumber} - ${intro.name}`,
        },
        ...introducerOptions,
      ];
    }
    return introducerOptions;
  }, [introducerOptions, member?.introducedBy, values.introducedByMemberId]);

  const set = (key: keyof MemberFormValues, value: string | boolean) => {
    setValues((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
  };

  const handleSave = () => {
    const nextErrors = validate(values);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;
    void onSubmit({
      ...values,
      firstName: values.firstName.trim(),
      lastName: values.lastName.trim(),
      email: values.email?.trim(),
      phone: values.phone?.trim(),
      idNumber: values.idNumber?.trim(),
      introducedByMemberId: values.introducedByMemberId?.trim(),
      beneficiaryName: values.beneficiaryName.trim(),
      beneficiaryPhone: values.beneficiaryPhone.trim(),
      beneficiaryRelationship: values.beneficiaryRelationship.trim(),
    });
  };

  const relationshipOptions = useMemo(() => {
    const current = values.beneficiaryRelationship;
    return (
      current && !relationships.includes(current)
        ? [current, ...relationships]
        : relationships
    ).map((value) => ({ value, label: value }));
  }, [values.beneficiaryRelationship]);

  return (
    <CentreModal
      open={open}
      onClose={() => {
        if (!submitting) onClose();
      }}
      variant="soft"
      size="lg"
      closeOnBackdrop={false}
      title={isEdit ? "Edit member" : "New member"}
      subtitle={
        member
          ? `${member.name}, ${member.membershipNumber}`
          : "The member stays pending until an official approves them."
      }
      footer={
        <>
          <Button
            type="button"
            variant="ghost"
            rounded="full"
            disabled={submitting}
            onClick={onClose}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            form="member-form"
            rounded="full"
            isLoading={submitting}
            loadingText="Saving..."
          >
            {isEdit ? "Save changes" : "Add member"}
          </Button>
        </>
      }
    >
      <form
        id="member-form"
        noValidate
        className="divide-y divide-ink-100"
        onSubmit={(event) => {
          event.preventDefault();
          handleSave();
        }}
      >
        <FormSection title="Personal details">
          <Input
            label="First name"
            value={values.firstName}
            onChange={(e) => set("firstName", e.target.value)}
            error={errors.firstName}
            autoComplete="off"
            required
          />
          <Input
            label="Last name"
            value={values.lastName}
            onChange={(e) => set("lastName", e.target.value)}
            error={errors.lastName}
            autoComplete="off"
            required
          />
          <Input
            label="National ID or passport"
            value={values.idNumber ?? ""}
            onChange={(e) => set("idNumber", e.target.value)}
            autoComplete="off"
          />
          <DateInput
            label="Date joined"
            value={values.dateJoined ?? ""}
            onChange={(e) => set("dateJoined", e.target.value)}
          />
        </FormSection>

        <FormSection
          title="Contact"
          description="Sign-in details are sent to this email address."
        >
          <Input
            label="Phone number"
            type="tel"
            value={values.phone ?? ""}
            onChange={(e) => set("phone", e.target.value)}
            error={errors.phone}
            placeholder="0712 345 678"
            autoComplete="off"
            required
          />
          <Input
            label="Email address"
            type="email"
            value={values.email ?? ""}
            onChange={(e) => set("email", e.target.value)}
            error={errors.email}
            placeholder="member@example.com"
            autoComplete="off"
            required
          />
        </FormSection>

        <FormSection title="Beneficiary">
          <Input
            label="Full name"
            wrapperClassName="sm:col-span-2"
            value={values.beneficiaryName}
            onChange={(e) => set("beneficiaryName", e.target.value)}
            error={errors.beneficiaryName}
            autoComplete="off"
            required
          />
          <Select
            label="Relationship"
            dense={false}
            placeholder="Choose"
            options={relationshipOptions}
            value={values.beneficiaryRelationship}
            onChange={(e) => set("beneficiaryRelationship", e.target.value)}
            error={errors.beneficiaryRelationship}
            required
          />
          <Input
            label="Phone number"
            type="tel"
            value={values.beneficiaryPhone}
            onChange={(e) => set("beneficiaryPhone", e.target.value)}
            error={errors.beneficiaryPhone}
            autoComplete="off"
            required
          />
        </FormSection>

        <FormSection title="Membership">
          <SearchableDropdown
            label="Introduced by"
            options={introducerDropdownOptions}
            value={values.introducedByMemberId ?? ""}
            onChange={(memberId) => set("introducedByMemberId", memberId)}
            onSearchChange={(query) => {
              void loadIntroducers(query);
            }}
            placeholder="Search active members"
            clearable
          />
          <div className="flex items-center justify-between gap-3 self-end rounded-[0.6rem] border border-gray-400/70 px-4 py-2">
            <span className="text-xs font-medium text-ink-700 lg:text-sm">
              Registration fee paid
            </span>
            <ToggleSwitch
              checked={Boolean(values.registrationFeePaid)}
              onChange={() =>
                set("registrationFeePaid", !values.registrationFeePaid)
              }
              variant="success"
              title="Registration fee paid"
              disabled={Boolean(member?.registrationFeePaid)}
            />
          </div>
        </FormSection>
      </form>
      {error ? (
        <p
          role="alert"
          className="mt-2 rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700"
        >
          {error}
        </p>
      ) : null}
    </CentreModal>
  );
}

export default MemberFormModal;
