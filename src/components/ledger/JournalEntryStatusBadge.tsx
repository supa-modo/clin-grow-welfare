import { StatusBadge } from "@/components/ui/StatusBadge";
import type { JournalStatus } from "@/types/ledger";

export function JournalStatusBadge({ status }: { status: JournalStatus }) {
  return <StatusBadge status={status} />;
}
