import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { PageHeader } from "@/components/ui/PageHeader";
import { RefreshIconButton } from "@/components/ui/RefreshIconButton";
import { SearchBar } from "@/components/ui/SearchBar";
import { useAuthStore } from "@/store/auth";
import {
  memberDate,
  memberDistributionApi,
  memberMoney,
  type PayoutHistory,
} from "@/services/memberDistribution";
import { TbArrowLeft } from "react-icons/tb";

type PayoutRow = PayoutHistory["rows"][number];

function formatPct(value: number) {
  return `${value.toLocaleString("en-KE", { minimumFractionDigits: 2, maximumFractionDigits: 4 })}%`;
}

function moneyCell(value: number, emphasis = false) {
  return (
    <span
      className={
        emphasis
          ? "font-google text-sm font-extrabold tabular-nums text-ink-900"
          : "font-google font-semibold tabular-nums text-ink-800"
      }
    >
      {memberMoney(value)}
    </span>
  );
}

function PayoutCards({
  rows,
  loading,
  searched,
}: {
  rows: PayoutRow[];
  loading: boolean;
  searched: boolean;
}) {
  if (loading) {
    return (
      <div className="space-y-3" role="status">
        <span className="sr-only">Loading payouts…</span>
        {[0, 1].map((item) => (
          <div
            key={item}
            className="h-40 animate-pulse rounded-2xl bg-slate-100"
          />
        ))}
      </div>
    );
  }
  if (rows.length === 0) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white px-4 py-10 text-center">
        <p className="font-semibold text-ink-900">
          {searched ? "No matching payouts" : "No payouts recorded yet"}
        </p>
        <p className="mt-1 text-sm text-ink-500">
          {searched
            ? "No closed year matches that search."
            : "Payouts appear here after an AGM distribution is recorded."}
        </p>
      </div>
    );
  }
  return (
    <ul className="space-y-3">
      {rows.map((row) => (
        <li
          key={row.financialYear.id}
          className="rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_8px_32px_-24px_rgba(15,23,42,0.3)]"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="font-semibold text-ink-900">
                {row.financialYear.name}
              </p>
              <p className="mt-0.5 text-xs text-ink-500">
                Paid {memberDate(row.paidAt)}
                {row.meetingNumber ? ` · ${row.meetingNumber}` : ""}
              </p>
            </div>
            <div className="shrink-0 text-right">
              <p className="text-[0.75rem] font-medium text-ink-500">Received</p>
              <p className="font-google text-base font-extrabold tabular-nums text-ink-900">
                {memberMoney(row.amountReceived)}
              </p>
            </div>
          </div>
          <dl className="mt-3 grid grid-cols-2 gap-2">
            {(
              [
                ["Share capital", row.shareCapital],
                ["Savings", row.savings],
                ["Total capital", row.capital],
                ["Income share", row.incomeShare],
              ] as const
            ).map(([label, value]) => (
              <div key={label} className="rounded-xl bg-slate-50 px-3 py-2">
                <dt className="text-[0.75rem] text-ink-500">{label}</dt>
                <dd className="mt-0.5 font-google text-sm font-semibold tabular-nums text-ink-900">
                  {memberMoney(value)}
                </dd>
              </div>
            ))}
          </dl>
          <p className="mt-3 text-xs leading-5 text-emerald-800">
            <span className="font-semibold">{formatPct(row.percentage)}</span>{" "}
            of group capital ({memberMoney(row.groupCapital)})
          </p>
        </li>
      ))}
    </ul>
  );
}

const columns: Column<PayoutRow>[] = [
  {
    id: "year",
    header: "Year",
    sortable: true,
    sortType: "date",
    sortValue: (row) => row.financialYear.startDate,
    cell: (row) => (
      <div className="min-w-0 py-0.5">
        <p className="font-semibold text-ink-900">{row.financialYear.name}</p>
        <p className="mt-0.5 text-xs text-ink-500">
          Paid {memberDate(row.paidAt)}
          {row.meetingNumber ? ` · ${row.meetingNumber}` : ""}
        </p>
      </div>
    ),
  },
  {
    id: "shareCapital",
    header: "Share capital",
    sortable: true,
    sortType: "number",
    sortValue: (row) => row.shareCapital,
    headerClassName: "text-right [&>button]:ml-auto",
    cellClassName: "text-right",
    cell: (row) => moneyCell(row.shareCapital),
  },
  {
    id: "savings",
    header: "Savings",
    sortable: true,
    sortType: "number",
    sortValue: (row) => row.savings,
    headerClassName: "text-right [&>button]:ml-auto",
    cellClassName: "text-right",
    cell: (row) => moneyCell(row.savings),
  },
  {
    id: "capital",
    header: "Total capital",
    sortable: true,
    sortType: "number",
    sortValue: (row) => row.capital,
    headerClassName: "text-right [&>button]:ml-auto",
    cellClassName: "text-right",
    cell: (row) => moneyCell(row.capital),
  },
  {
    id: "percentage",
    header: "% of group capital",
    sortable: true,
    sortType: "number",
    sortValue: (row) => row.percentage,
    headerClassName: "text-right [&>button]:ml-auto",
    cellClassName: "text-right",
    cell: (row) => (
      <div className="text-right">
        <p className="font-semibold tabular-nums text-emerald-800">
          {formatPct(row.percentage)}
        </p>
        <p className="mt-0.5 text-xs text-ink-500">
          of {memberMoney(row.groupCapital)}
        </p>
      </div>
    ),
  },
  {
    id: "incomeShare",
    header: "Income share",
    sortable: true,
    sortType: "number",
    sortValue: (row) => row.incomeShare,
    headerClassName: "text-right [&>button]:ml-auto",
    cellClassName: "text-right",
    cell: (row) => moneyCell(row.incomeShare),
  },
  {
    id: "amountReceived",
    header: "Amount received",
    sortable: true,
    sortType: "number",
    sortValue: (row) => row.amountReceived,
    headerClassName: "text-right [&>button]:ml-auto",
    cellClassName: "text-right",
    cell: (row) => moneyCell(row.amountReceived, true),
  },
];

export function MemberPayoutHistoryPage() {
  const userId = useAuthStore((state) => state.user?.id);
  const [search, setSearch] = useState("");
  const payouts = useQuery({
    queryKey: ["member-payouts", userId],
    queryFn: () => memberDistributionApi.payouts(),
    gcTime: 0,
    retry: 1,
  });
  const rows = payouts.data?.rows ?? [];
  const needle = search.trim().toLowerCase();
  const visibleRows = useMemo(
    () =>
      rows.filter((row) => {
        if (!needle) return true;
        return [
          row.financialYear.name,
          memberDate(row.paidAt),
          row.meetingNumber ?? "",
          memberMoney(row.amountReceived),
        ]
          .join(" ")
          .toLowerCase()
          .includes(needle);
      }),
    [needle, rows],
  );

  return (
    <div className="space-y-4">
      <PageHeader
        title="Previous payouts"
        subtitle="Share capital, savings, and the income paid out for other years"
        action={
          <div className="flex items-center gap-1">
            <TbArrowLeft className="h-4 w-4 text-gray-600" />
            <Link
              to={`/member/distribution`}
              className="text-[0.875rem] lg:text-sm font-semibold text-gray-600 underline-offset-2 hover:underline"
            >
              Back to share-out
            </Link>
          </div>
        }
      />

      {payouts.isError ? (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-4 text-sm text-ink-600"
        >
          Previous payouts could not be loaded.
          <RefreshIconButton
            title="Try again"
            onClick={() => void payouts.refetch()}
          />
        </div>
      ) : (
        <>
          <div className="space-y-3 lg:hidden">
            <SearchBar
              value={search}
              onChange={setSearch}
              placeholder="Search by year or meeting..."
              aria-label="Search previous payouts"
              wrapperClassName="relative max-w-none"
            />
            <PayoutCards
              rows={visibleRows}
              loading={payouts.isPending}
              searched={needle.length > 0}
            />
          </div>
          <div className="hidden lg:block">
            <DataTable
              columns={columns}
              rows={visibleRows}
              getRowKey={(row) => row.financialYear.id}
              showAutoNumber
              tableLoading={payouts.isPending}
              loadingSkeletonRows={4}
              search
              searchValue={search}
              onSearchChange={setSearch}
              searchPlaceholder="Search by year or meeting..."
              searchAriaLabel="Search previous payouts"
              hasSearched={needle.length > 0}
              pageSize={10}
              emptyTitle={
                needle ? "No matching payouts" : "No payouts recorded yet"
              }
              emptyMessage={
                needle
                  ? "No closed year matches that search."
                  : "Payouts appear here after an AGM distribution is recorded."
              }
              containerClassName="rounded-2xl shadow-[0_8px_32px_-24px_rgba(15,23,42,0.3)]"
            />
          </div>
        </>
      )}
    </div>
  );
}
