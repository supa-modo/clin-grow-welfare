import { useMemo, useState } from "react";
import { DataTable } from "@/components/ui/DataTable";
import { money } from "@/pages/admin/shared/adminFormatters";
import type { MeetingRecord } from "../types";
import { postedItems, typeLabel } from "../utils";

const MODE_LABELS: Record<string, string> = {
  CASH: "Cash",
  BANK: "Bank",
  MPESA: "M-Pesa",
  TRANSFER: "Transfer",
  OTHER: "Other",
};

/** Payments recorded at a meeting, for reading only. */
export function PostedItemsTable({
  meeting,
  types,
  emptyTitle = "No payments recorded",
}: {
  meeting: MeetingRecord;
  types: readonly string[];
  emptyTitle?: string;
}) {
  const [search, setSearch] = useState("");
  const rows = useMemo(() => {
    const query = search.trim().toLowerCase();
    return postedItems(meeting).filter(
      (item) =>
        types.includes(item.collectionType) &&
        (!query ||
          [item.member?.name, item.member?.membershipNumber, typeLabel(item.collectionType)].some((value) =>
            value?.toLowerCase().includes(query),
          )),
    );
  }, [meeting, search, types]);

  return (
    <DataTable
      rows={rows}
      getRowKey={(row) => row.id}
      columns={[
        {
          key: "member",
          header: "Member",
          render: (row) => (
            <div>
              <p className="font-semibold text-sm lg:text-[0.9rem] text-gray-800">{row.member?.name ?? "Not linked to a member"}</p>
              {/* {row.member?.membershipNumber ? <p className="mt-1 text-xs text-gray-500">{row.member.membershipNumber}</p> : null} */}
            </div>
          ),
        },
        { key: "type", header: "Payment", render: (row) => typeLabel(row.collectionType) },
        { key: "mode", header: "Mode", render: (row) => MODE_LABELS[row.paymentMethod ?? ""] ?? "-" },
        {
          key: "posted",
          header: "Recorded",
          render: (row) => {
            const date = row.postedAt ?? row.createdAt;
            return date ? new Date(date).toLocaleString("en-KE", { dateStyle: "medium", timeStyle: "short" }) : "-";
          },
        },
        {
          key: "amount",
          header: "Amount",
          render: (row) => <span className="whitespace-nowrap font-semibold text-ink-900">{money(row.amount)}</span>,
        },
      ]}
      showAutoNumber
      search
      searchValue={search}
      onSearchChange={setSearch}
      searchPlaceholder="Search member or payment"
      emptyTitle={emptyTitle}
      clientPagination={false}
    />
  );
}
