import type { ReactNode } from "react";
import Input from "@/components/ui/Input";
import Select from "@/components/ui/Select";

const PAYMENT_MODES = [
  { value: "CASH", label: "Cash" },
  { value: "BANK", label: "Bank" },
  { value: "MPESA", label: "M-Pesa" },
  { value: "TRANSFER", label: "Transfer" },
  { value: "OTHER", label: "Other" },
];

export function PaymentModeSelect({
  value = "CASH",
  name,
  disabled,
  onChange,
}: {
  value?: string;
  name: string;
  disabled?: boolean;
  onChange: (mode: string) => void;
}) {
  return (
    <Select
      dense
      wrapperClassName="!w-28"
      aria-label={`Payment mode for ${name}`}
      value={value}
      disabled={disabled}
      options={PAYMENT_MODES}
      onChange={(event) => onChange(event.target.value)}
    />
  );
}

export function AmountInput({
  value,
  name,
  disabled,
  invalid,
  onChange,
}: {
  value: string;
  name: string;
  disabled?: boolean;
  invalid?: boolean;
  onChange: (amount: string) => void;
}) {
  return (
    <Input
      dense
      wrapperClassName="!w-24"
      className={invalid ? "border-red-500 text-red-700" : undefined}
      inputMode="decimal"
      aria-label={`Amount for ${name}`}
      aria-invalid={invalid}
      value={value}
      disabled={disabled}
      onChange={(event) => onChange(event.target.value)}
    />
  );
}

/** Member name with a quieter line below. */
export function PersonCell({
  name,
  detail,
}: {
  name: string;
  detail?: ReactNode;
}) {
  return (
    <div className="min-w-32">
      <p className="font-bold text-gray-700 text-sm lg:text-[0.9rem]">{name}</p>
      {detail ? (
        <p className="text-[0.78rem] mt-1 text-gray-500">{detail}</p>
      ) : null}
    </div>
  );
}
