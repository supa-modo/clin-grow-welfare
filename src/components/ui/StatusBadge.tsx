import clsx from "clsx";
import type { ReactNode } from "react";
import type { IconType } from "react-icons";
import {
  HiCheckCircle,
  HiMiniExclamationTriangle,
  HiInformationCircle,
  HiMiniExclamationCircle,
  HiMinusCircle,
} from "react-icons/hi2";

export type StatusBadgeVariant =
  | "success"
  | "warning"
  | "info"
  | "danger"
  | "default";

const VISUAL: Record<StatusBadgeVariant, { icon: IconType; pill: string }> = {
  success: { icon: HiCheckCircle, pill: "bg-green-700" },
  warning: { icon: HiMiniExclamationTriangle, pill: "bg-amber-600" },
  info: { icon: HiInformationCircle, pill: "bg-blue-600" },
  danger: { icon: HiMiniExclamationCircle, pill: "bg-[#c2410c]" },
  default: { icon: HiMinusCircle, pill: "bg-slate-500" },
};

const VARIANT_BY_STATUS: Record<string, StatusBadgeVariant> = {
  AVAILABLE: "success",
  ASSIGNED: "info",
  IN_USE: "success",
  ACTIVE: "success",
  ACKNOWLEDGED: "success",
  RETURNED: "success",
  APPROVED: "success",
  COMPLETED: "success",
  POSTED: "success",
  OPEN: "success",
  PAID: "success",
  CONFIRMED: "success",
  EFFECTIVE: "success",
  RECEIVED: "success",
  GOOD: "success",
  EXCELLENT: "success",
  NEW: "success",
  FUNCTIONAL: "success",
  RESOLVED: "success",
  SETTLED: "success",
  SENT: "success",
  CLEARED: "success",
  FOUND: "success",
  CURRENT: "success",
  CLOSED: "success",
  PARTIALLY_PAID: "success",
  ALLOCATED: "success",
  ACCEPTED: "success",
  DISBURSED: "success",
  AUDITED: "success",
  APPLIED: "success",

  PENDING: "warning",
  PENDING_APPROVAL: "warning",
  PENDING_CLEARANCE: "warning",
  BORROWED: "warning",
  FAIR: "warning",
  POOR: "warning",
  SUSPENDED: "danger",
  EXPIRING_SOON: "warning",
  SUBMITTED: "warning",
  UNDER_REVIEW: "warning",
  IN_REVIEW: "warning",
  ON_HOLD: "warning",
  FORM_GENERATED: "warning",
  SIGNED_FORM_UPLOADED: "warning",
  PARTIALLY_SENT: "warning",
  EXTENDED: "warning",
  PAUSED: "warning",
  MODERATE: "warning",
  DUE_SOON: "warning",
  WAITING_FOR_EMPLOYEE: "warning",
  WAITING_FOR_HR: "warning",
  NON_COMPLIANT: "warning",
  COLLECTIONS_OPEN: "warning",
  LOAN_WINDOW_OPEN: "warning",
  CLOSING_REVIEW: "warning",
  CLOSING: "warning",
  PARTIAL: "warning",
  IN_ROLLOVER: "warning",
  READY_FOR_DISBURSEMENT: "warning",
  AGREEMENT_PENDING: "warning",
  PENDING_MEETING_APPROVAL: "warning",
  PAYMENT_PENDING: "warning",
  DEFERRED: "warning",
  UNREAD: "warning",
  NOT_ACKNOWLEDGED: "warning",

  SCHEDULED: "info",
  IN_PROGRESS: "info",
  ISSUED: "info",
  ON_LEAVE: "info",
  TRANSFERRED: "info",
  CALCULATED: "info",
  PREBOARDING: "info",
  TRAINING: "info",
  QUEUED: "info",
  SENDING: "info",
  REPORTED: "info",
  MINOR: "info",
  PLANNED: "info",
  MOVED: "info",
  NOTICE_SENT: "info",
  ATTENDANCE_RECORDING: "info",

  DAMAGED: "danger",
  LOST: "danger",
  DISPOSED: "danger",
  DECLINED: "danger",
  REJECTED: "danger",
  OVERDUE: "danger",
  EXITED: "danger",
  REVERSED: "danger",
  CANCELLED: "danger",
  CANCELED: "danger",
  LOST_DURING_BORROW: "danger",
  DAMAGED_DURING_BORROW: "danger",
  NON_FUNCTIONAL: "danger",
  OBSOLETE: "danger",
  WORN_OUT: "danger",
  TERMINATED: "danger",
  EXPIRED: "danger",
  BLOCKED: "danger",
  FAILED: "danger",
  STOLEN: "danger",
  SEVERE: "danger",
  CRITICAL: "danger",
  HIGH: "danger",
  MISSING: "danger",
  ESCALATED: "danger",
  NON_REPAIRABLE: "danger",
  DISPOSAL_APPROVED: "danger",
  DISABLED: "danger",
  LOCKED: "danger",
  UNPAID: "danger",
  DEFAULTED: "danger",
  EXPELLED: "danger",
  ERROR: "danger",

  INACTIVE: "default",
  IN_STORAGE: "default",
  DRAFT: "default",
  ARCHIVED: "default",
  NOT_STARTED: "default",
  INITIATED: "info",
  TODO: "default",
  SKIPPED: "default",
  UNKNOWN: "default",
  SUPERSEDED: "default",
  WAIVED: "default",
  NOT_REQUIRED: "default",
  WITHDRAWN: "default",
  DECEASED: "default",
  READ: "default",
};

export function normalizeStatusKey(status?: string | null) {
  return String(status ?? "")
    .trim()
    .toUpperCase()
    .replace(/[\s-]+/g, "_");
}

export function statusToVariant(status?: string | null): StatusBadgeVariant {
  const key = normalizeStatusKey(status);
  if (!key) return "default";
  const exact = VARIANT_BY_STATUS[key];
  if (exact) return exact;
  if (key.startsWith("AWAITING_") || key.includes("PENDING")) return "warning";
  if (
    key.includes("COMPLETE") ||
    key.includes("APPROV") ||
    key.includes("SUCCESS")
  ) {
    return "success";
  }
  if (
    key.includes("PROGRESS") ||
    key.includes("SCHEDULE") ||
    key.includes("INFO")
  ) {
    return "info";
  }
  if (
    key.includes("REJECT") ||
    key.includes("CANCEL") ||
    key.includes("OVERDUE") ||
    key.includes("DAMAGE") ||
    key.includes("LOST") ||
    key.includes("FAIL")
  ) {
    return "danger";
  }
  return "default";
}

export function toneToStatusVariant(
  tone?: string | null,
): StatusBadgeVariant {
  if (tone === "success") return "success";
  if (tone === "warning") return "warning";
  if (tone === "danger") return "danger";
  if (tone === "info") return "info";
  return "default";
}

export function formatStatusLabel(status?: string | null) {
  const key = normalizeStatusKey(status);
  if (!key) return "Unknown";
  return key
    .replace(/_/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

export function StatusBadge({
  status,
  variant,
  children,
  icon,
  className,
}: {
  status?: string;
  variant?: StatusBadgeVariant;
  children?: ReactNode;
  icon?: IconType;
  className?: string;
}) {
  const resolved = variant ?? (status ? statusToVariant(status) : "default");
  const visual = VISUAL[resolved];
  const Icon = icon ?? visual.icon;
  const label = children ?? (status ? formatStatusLabel(status) : "");

  return (
    <span
      className={clsx(
        "inline-flex max-w-full items-center gap-1 rounded-full py-0.5 pl-[0.15rem] pr-2.5 text-[0.72rem] font-semibold leading-none text-white",
        visual.pill,
        className,
      )}
    >
      <Icon className="h-4 w-4 text-white" aria-hidden />
      <span className="truncate">{label}</span>
    </span>
  );
}
