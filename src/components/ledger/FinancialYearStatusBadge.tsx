import { StatusBadge, toneToStatusVariant } from "@/components/ui/StatusBadge";
import type { FinancialYearStatus } from "@/types/ledger";

export function FinancialYearStatusBadge({ status }: { status: FinancialYearStatus }) {
  const tone = status === "OPEN" ? "success" : status === "CLOSING" ? "warning" : status === "CLOSED" ? "danger" : "neutral";
  return <StatusBadge status={status} variant={toneToStatusVariant(tone)} />;
}
