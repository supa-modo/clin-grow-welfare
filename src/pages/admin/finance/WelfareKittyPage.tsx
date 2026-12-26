import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FiAlertCircle, FiPlus } from "react-icons/fi";
import { TbPlus, TbWallet } from "react-icons/tb";
import { AdminPageLayout, AdminPageStatsGrid } from "@/layouts/AdminPageLayout";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { StatusBadge } from "@/components/ui/StatusBadge";
import DateInput from "@/components/ui/DateInput";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { CenteredDialog } from "@/components/ui/CenteredDialog";
import Input from "@/components/ui/Input";
import Select from "@/components/ui/Select";
import { RefreshIconButton } from "@/components/ui/RefreshIconButton";
import { SearchBar } from "@/components/ui/SearchBar";
import StatCard from "@/components/ui/StatCard";
import { StatCardsSkeleton } from "@/components/ui/Skeleton";
import {
  contributionApi,
  type WelfareKittyRegister,
  type WelfareKittyRow,
  type WelfareKittyStatus,
} from "@/services/contributionApi";
import { ledgerApi } from "@/services/ledgerApi";
import { useAuthStore } from "@/store/auth";
import { useUiStore } from "@/store/uiStore";

type StatusFilter = "ALL" | WelfareKittyStatus;
type PaymentMethod = "CASH" | "BANK" | "MPESA" | "TRANSFER" | "OTHER";

const SHORT_MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

function money(value: number) {
  return `KES ${value.toLocaleString("en-KE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function monthOption(value: string) {
  const index = Number(value.slice(5, 7)) - 1;
  return `${SHORT_MONTHS[index] ?? value.slice(5, 7)} ${value.slice(0, 4)}`;
}

function paidOn(iso: string) {
  return new Date(iso).toLocaleDateString("en-KE", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Africa/Nairobi",
  });
}

function todayInNairobi() {
  return new Date().toLocaleDateString("en-CA", { timeZone: "Africa/Nairobi" });
}

function methodLabel(method: string) {
  if (method === "MPESA") return "M-Pesa";
  if (method === "CASH") return "Cash";
  if (method === "BANK") return "Bank";
  if (method === "TRANSFER") return "Transfer";
  return "Other";
}

function memberStatusLabel(status: string) {
  if (status === "NON_COMPLIANT") return "Non-compliant";
  if (status === "SUSPENDED") return "Suspended";
  if (status === "WITHDRAWN") return "Withdrawn";
  if (status === "EXPELLED") return "Expelled";
  if (status === "DECEASED") return "Deceased";
  if (status === "PENDING") return "Pending";
  return "";
}

function statusLabel(status: WelfareKittyStatus) {
  if (status === "PAID") return "Paid";
  if (status === "PARTIAL") return "Part paid";
  return "Not paid";
}

function isStatusFilter(value: string): value is StatusFilter {
  return (
    value === "ALL" ||
    value === "PAID" ||
    value === "PARTIAL" ||
    value === "UNPAID"
  );
}

function isPaymentMethod(value: string): value is PaymentMethod {
  return (
    value === "CASH" ||
    value === "BANK" ||
    value === "MPESA" ||
    value === "TRANSFER" ||
    value === "OTHER"
  );
}

const STATUS_OPTIONS = [
  { value: "ALL", label: "All statuses" },
  { value: "PAID", label: "Paid" },
  { value: "PARTIAL", label: "Part paid" },
  { value: "UNPAID", label: "Not paid" },
];

const METHOD_OPTIONS = [
  { value: "CASH", label: "Cash" },
  { value: "MPESA", label: "M-Pesa" },
  { value: "BANK", label: "Bank" },
  { value: "TRANSFER", label: "Transfer" },
  { value: "OTHER", label: "Other" },
];

function KittyStatusBadge({ status }: { status: WelfareKittyStatus }) {
  const variant =
    status === "PAID" ? "success" : status === "PARTIAL" ? "warning" : "danger";
  return (
    <StatusBadge status={status} variant={variant}>
      {statusLabel(status)}
    </StatusBadge>
  );
}

function apiError(error: unknown, fallback: string) {
  if (error && typeof error === "object" && "response" in error) {
    const response = error.response;
    if (response && typeof response === "object" && "data" in response) {
      const data = response.data;
      if (
        data &&
        typeof data === "object" &&
        "error" in data &&
        typeof data.error === "string"
      )
        return data.error;
    }
  }
  return fallback;
}

function PaymentFacts({
  row,
  yearName,
}: {
  row: WelfareKittyRow;
  yearName: string;
}) {
  if (row.payments.length === 0)
    return <span className="text-ink-400">Not paid</span>;
  return (
    <div className="space-y-1">
      {row.payments.map((payment) => (
        <div key={payment.id}>
          <p className="font-medium text-ink-800">
            {paidOn(payment.periodDate)} · {money(payment.amount)}
          </p>
          <p className="text-xs text-ink-500">
            {methodLabel(payment.paymentMethod)}
            {payment.paymentReference ? ` · ${payment.paymentReference}` : ""}
            {payment.receiptNo ? ` · ${payment.receiptNo}` : ""}
            {payment.financialYearName !== yearName
              ? ` · ${payment.financialYearName}`
              : ""}
          </p>
        </div>
      ))}
    </div>
  );
}

function KittyCards({
  rows,
  loading,
  searched,
  yearName,
  canRecord,
  onRecord,
}: {
  rows: WelfareKittyRow[];
  loading: boolean;
  searched: boolean;
  yearName: string;
  canRecord: boolean;
  onRecord: (row: WelfareKittyRow) => void;
}) {
  if (loading) {
    return (
      <div className="space-y-3" role="status">
        <span className="sr-only">Loading welfare kitty…</span>
        {[0, 1, 2].map((item) => (
          <div
            key={item}
            className="h-36 animate-pulse rounded-2xl bg-slate-100"
          />
        ))}
      </div>
    );
  }
  if (rows.length === 0) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white px-4 py-10 text-center">
        <p className="font-semibold text-ink-900">
          {searched ? "No matching members" : "No members to show"}
        </p>
        <p className="mt-1 text-sm text-ink-500">
          {searched
            ? "Try another name, number, or status."
            : "Active members appear here for the selected month."}
        </p>
      </div>
    );
  }
  return (
    <ul className="space-y-3">
      {rows.map((row) => {
        const extra = memberStatusLabel(row.memberStatus);
        return (
          <li
            key={row.memberId}
            className="rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_8px_32px_-24px_rgba(15,23,42,0.3)]"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-semibold text-ink-900">{row.name}</p>
                <p className="text-xs text-ink-500">
                  {row.membershipNumber}
                  {extra ? ` · ${extra}` : ""}
                </p>
              </div>
              <KittyStatusBadge status={row.paymentStatus} />
            </div>
            <dl className="mt-3 grid grid-cols-3 gap-2 text-sm">
              <div>
                <dt className="text-xs text-ink-500">Expected</dt>
                <dd className="font-semibold tabular-nums">
                  {money(row.expected)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-ink-500">Paid</dt>
                <dd className="font-semibold tabular-nums">
                  {money(row.paid)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-ink-500">Balance</dt>
                <dd className="font-semibold tabular-nums">
                  {money(row.outstanding)}
                </dd>
              </div>
            </dl>
            <div className="mt-3 text-sm">
              <PaymentFacts row={row} yearName={yearName} />
            </div>
            {canRecord && row.paymentStatus !== "PAID" ? (
              <Button
                className="mt-3"
                size="sm"
                variant="outline"
                onClick={() => onRecord(row)}
              >
                Record payment
              </Button>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}

export function WelfareKittyPage() {
  const location = useLocation();
  const queryClient = useQueryClient();
  const permissions = useAuthStore((state) => state.user?.permissions ?? []);
  const toastSuccess = useUiStore((state) => state.toastSuccess);
  const toastError = useUiStore((state) => state.toastError);
  const canPost = permissions.includes("officialsPortal.contributions.post");
  const base = location.pathname.startsWith("/officials")
    ? "/officials"
    : "/dashboard";

  const [yearId, setYearId] = useState("");
  const [month, setMonth] = useState("");
  const [status, setStatus] = useState<StatusFilter>("ALL");
  const [search, setSearch] = useState("");
  const [recordOpen, setRecordOpen] = useState(false);
  const [memberId, setMemberId] = useState("");
  const [amount, setAmount] = useState("");
  const [periodDate, setPeriodDate] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("CASH");
  const [paymentReference, setPaymentReference] = useState("");

  const yearsQuery = useQuery({
    queryKey: ["financial-years"],
    queryFn: () => ledgerApi.listFinancialYears(),
  });
  const years = yearsQuery.data ?? [];

  useEffect(() => {
    if (yearId || years.length === 0) return;
    const latest = [...years].sort((a, b) =>
      b.startDate.localeCompare(a.startDate),
    )[0];
    setYearId(latest.id);
  }, [yearId, years]);

  const registerQuery = useQuery({
    queryKey: ["welfare-kitty", yearId, month],
    queryFn: () =>
      contributionApi.welfareKitty({
        financialYearId: yearId,
        ...(month ? { month } : {}),
      }),
    enabled: Boolean(yearId),
  });
  const register: WelfareKittyRegister | undefined = registerQuery.data;

  useEffect(() => {
    if (!register || month || register.financialYear.id !== yearId) return;
    setMonth(register.month);
  }, [register, month, yearId]);

  const recordWindow = register?.recordWindow ?? null;
  const payableRows = useMemo(
    () => (register?.rows ?? []).filter((row) => row.paymentStatus !== "PAID"),
    [register?.rows],
  );
  const selectedMember =
    register?.rows.find((row) => row.memberId === memberId) ?? null;

  const receiptDate = useCallback(
    (window: { from: string; to: string } | null) => {
      const today = todayInNairobi();
      if (window && today >= window.from && today <= window.to) return today;
      return window?.from ?? today;
    },
    [],
  );

  const openRecord = useCallback(
    (row?: WelfareKittyRow) => {
      const next = row ?? payableRows[0];
      setMemberId(next?.memberId ?? "");
      setAmount(
        next && next.outstanding > 0 ? next.outstanding.toFixed(2) : "",
      );
      setPeriodDate(receiptDate(recordWindow));
      setPaymentMethod("CASH");
      setPaymentReference("");
      setRecordOpen(true);
    },
    [payableRows, receiptDate, recordWindow],
  );

  const chooseMember = (id: string) => {
    const row = register?.rows.find((item) => item.memberId === id);
    setMemberId(id);
    setAmount(row && row.outstanding > 0 ? row.outstanding.toFixed(2) : "");
  };

  const postPayment = useMutation({
    mutationFn: async () => {
      if (!memberId) throw new Error("Choose a member");
      await contributionApi.post({
        memberId,
        contributionType: "WELFARE_KITTY",
        amount: Number(amount),
        periodDate,
        paymentMethod,
        paymentReference: paymentReference.trim() || undefined,
      });
    },
    onSuccess: async () => {
      const name = selectedMember?.name ?? "Member";
      setRecordOpen(false);
      toastSuccess("Kitty recorded", `${name} is updated for this month.`);
      await queryClient.invalidateQueries({
        queryKey: ["welfare-kitty", yearId],
      });
    },
    onError: (error: unknown) => {
      toastError(
        "Kitty was not recorded",
        apiError(error, "The payment could not be posted."),
      );
    },
  });

  const needle = search.trim().toLowerCase();
  const visibleRows = useMemo(() => {
    const rows = register?.rows ?? [];
    return rows.filter((row) => {
      if (status !== "ALL" && row.paymentStatus !== status) return false;
      if (!needle) return true;
      const paidText = row.payments
        .map(
          (payment) =>
            `${paidOn(payment.periodDate)} ${payment.receiptNo ?? ""} ${payment.paymentReference ?? ""}`,
        )
        .join(" ");
      return `${row.name} ${row.membershipNumber} ${statusLabel(row.paymentStatus)} ${paidText}`
        .toLowerCase()
        .includes(needle);
    });
  }, [needle, register?.rows, status]);

  const columns = useMemo<Column<WelfareKittyRow>[]>(() => {
    const yearName = register?.financialYear.name ?? "";
    const defined: Column<WelfareKittyRow>[] = [
      {
        id: "member",
        header: "Member",
        sortable: true,
        sortValue: (row) => row.membershipNumber,
        cell: (row) => {
          const extra = memberStatusLabel(row.memberStatus);
          return (
            <div>
              <p className="font-semibold text-ink-900">{row.name}</p>
              <p className="text-xs text-ink-500">
                {row.membershipNumber}
                {extra ? ` · ${extra}` : ""}
              </p>
            </div>
          );
        },
      },
      {
        id: "expected",
        header: "Expected",
        sortable: true,
        sortType: "number",
        sortValue: (row) => row.expected,
        headerClassName: "text-right [&>button]:ml-auto",
        cellClassName: "text-right tabular-nums",
        cell: (row) => money(row.expected),
      },
      {
        id: "paid",
        header: "Paid",
        sortable: true,
        sortType: "number",
        sortValue: (row) => row.paid,
        headerClassName: "text-right [&>button]:ml-auto",
        cellClassName: "text-right tabular-nums font-semibold",
        cell: (row) => money(row.paid),
      },
      {
        id: "outstanding",
        header: "Balance",
        sortable: true,
        sortType: "number",
        sortValue: (row) => row.outstanding,
        headerClassName: "text-right [&>button]:ml-auto",
        cellClassName: "text-right tabular-nums",
        cell: (row) => money(row.outstanding),
      },
      {
        id: "status",
        header: "Status",
        sortable: true,
        sortValue: (row) => row.paymentStatus,
        cell: (row) => <KittyStatusBadge status={row.paymentStatus} />,
      },
      {
        id: "when",
        header: "When paid",
        cell: (row) => <PaymentFacts row={row} yearName={yearName} />,
      },
    ];
    if (canPost) {
      defined.push({
        id: "record",
        header: "",
        cell: (row) =>
          row.paymentStatus === "PAID" ? null : (
            <Button
              size="xs"
              variant="outline"
              disabled={!recordWindow}
              title={
                recordWindow
                  ? "Record this month's kitty"
                  : "Open the next financial year before recording this payment"
              }
              onClick={() => openRecord(row)}
            >
              Record
            </Button>
          ),
      });
    }
    return defined;
  }, [canPost, openRecord, recordWindow, register?.financialYear.name]);

  const summary = register?.summary;
  const statusSelect = (
    <Select
      dense
      aria-label="Payment status"
      placeholder=""
      value={status}
      onChange={(event) => {
        if (isStatusFilter(event.target.value)) setStatus(event.target.value);
      }}
      wrapperClassName="!w-auto min-w-40 shrink-0"
      options={STATUS_OPTIONS}
    />
  );

  return (
    <AdminPageLayout>
      <PageHeader
        title="Welfare kitty"
        subtitle={
          register
            ? `${register.monthLabel} · ${money(register.expectedAmount)} expected`
            : "Monthly kitty by member"
        }
        action={
          <div className="flex flex-wrap items-center gap-2">
            <RefreshIconButton
              size="sm"
              title="Refresh kitty register"
              loading={registerQuery.isFetching}
              onClick={() => void registerQuery.refetch()}
            />
            <Select
              dense
              aria-label="Financial year"
              placeholder=""
              value={yearId}
              onChange={(event) => {
                setYearId(event.target.value);
                setMonth("");
                setSearch("");
              }}
              wrapperClassName="!w-auto min-w-44 shrink-0"
              options={years.map((year) => ({
                value: year.id,
                label: `${year.name} · ${year.status}`,
              }))}
            />
            <Select
              dense
              aria-label="Month"
              placeholder=""
              value={month || register?.month || ""}
              onChange={(event) => setMonth(event.target.value)}
              wrapperClassName="!w-auto min-w-36 shrink-0"
              options={(register?.months ?? []).map((value) => ({
                value,
                label: monthOption(value),
              }))}
            />

            {canPost ? (
              <Button
                size="sm"
                rounded="full"
                icon={<TbPlus size={16} />}
                disabled={!recordWindow || payableRows.length === 0}
                title={
                  recordWindow
                    ? "Record a kitty payment for this month"
                    : "Activate the next financial year before recording this payment"
                }
                onClick={() => openRecord()}
              >
                Record payment
              </Button>
            ) : null}
          </div>
        }
      />

      {register ? (
        <div
          className={`mb-4 rounded-2xl border px-4 py-3 text-sm ${register.spansClosedYear ? "border-amber-200 bg-amber-50 text-amber-950" : "border-slate-200 bg-white text-ink-700"}`}
        >
          <p>{register.guidance}</p>
          {register.needsNextYear ? (
            <Link
              to={`${base}/ledger/financial-years`}
              className="mt-2 inline-block font-semibold underline underline-offset-2"
            >
              Plan the next financial year
            </Link>
          ) : null}
        </div>
      ) : null}

      {registerQuery.isPending && !summary ? (
        <StatCardsSkeleton count={4} className="mb-3" />
      ) : (
        <AdminPageStatsGrid>
          <StatCard
            icon={TbWallet}
            iconColor="#1f7a76"
            label="Members"
            value={summary?.members ?? "—"}
            subtitle="On this register"
          />
          <StatCard
            icon={TbWallet}
            iconColor="#16a34a"
            label="Paid"
            value={summary?.paid ?? "—"}
            subtitle={summary ? money(summary.collected) : "Collected"}
          />
          <StatCard
            icon={TbWallet}
            iconColor="#d97706"
            label="Part paid"
            value={summary?.partial ?? "—"}
            subtitle="Still short this month"
          />
          <StatCard
            icon={TbWallet}
            iconColor="#dc2626"
            label="Not paid"
            value={summary?.unpaid ?? "—"}
            subtitle={
              summary
                ? `${money(summary.outstanding)} outstanding`
                : "Outstanding"
            }
          />
        </AdminPageStatsGrid>
      )}

      {yearsQuery.isError || registerQuery.isError ? (
        <div
          role="alert"
          className="mb-4 flex items-start gap-2 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          <FiAlertCircle className="mt-0.5 shrink-0" />
          <span>The kitty register could not be loaded.</span>
        </div>
      ) : (
        <>
          <div className="space-y-3 lg:hidden">
            <div className="flex flex-wrap items-center gap-2">
              <SearchBar
                value={search}
                onChange={setSearch}
                placeholder="Search member or receipt..."
                aria-label="Search welfare kitty"
                wrapperClassName="relative min-w-0 flex-1 max-w-none"
              />
              {statusSelect}
            </div>
            <KittyCards
              rows={visibleRows}
              loading={registerQuery.isPending}
              searched={needle.length > 0 || status !== "ALL"}
              yearName={register?.financialYear.name ?? ""}
              canRecord={canPost && Boolean(recordWindow)}
              onRecord={openRecord}
            />
          </div>
          <div className="hidden lg:block">
            <DataTable
              columns={columns}
              rows={visibleRows}
              getRowKey={(row) => row.memberId}
              showAutoNumber
              tableLoading={registerQuery.isPending}
              loadingSkeletonRows={6}
              search
              searchValue={search}
              onSearchChange={setSearch}
              searchPlaceholder="Search member or receipt..."
              searchAriaLabel="Search welfare kitty"
              actionsButtons={statusSelect}
              hasSearched={needle.length > 0 || status !== "ALL"}
              pageSize={25}
              emptyTitle={
                needle || status !== "ALL"
                  ? "No matching members"
                  : "No members to show"
              }
              emptyMessage={
                needle || status !== "ALL"
                  ? "Try another name, number, or status."
                  : "Active members appear here for the selected month."
              }
              containerClassName="rounded-2xl shadow-[0_8px_32px_-24px_rgba(15,23,42,0.3)]"
            />
          </div>
        </>
      )}

      <CenteredDialog
        open={recordOpen}
        title="Record kitty payment"
        description={
          <>
            {register
              ? `${register.monthLabel}${selectedMember ? ` · balance ${money(selectedMember.outstanding)}` : ""}. `
              : null}
            {register?.guidance} A past month can be recorded when the date you
            enter is inside the open financial year. The payment then counts for
            that calendar month.
          </>
        }
        confirmLabel="Post payment"
        loading={postPayment.isPending}
        loadingText="Saving..."
        confirmDisabled={
          !recordWindow ||
          !memberId ||
          !amount ||
          Number(amount) <= 0 ||
          !periodDate
        }
        closeOnEscape={!postPayment.isPending}
        closeOnBackdrop={!postPayment.isPending}
        onConfirm={() => postPayment.mutate()}
        onClose={() => {
          if (!postPayment.isPending) setRecordOpen(false);
        }}
      >
        <Select
          label="Member"
          aria-label="Member"
          placeholder="Select a member"
          value={memberId}
          onChange={(event) => chooseMember(event.target.value)}
          options={payableRows.map((row) => ({
            value: row.memberId,
            label: `${row.membershipNumber} · ${row.name} · ${money(row.outstanding)} due`,
          }))}
        />
        <div className="grid grid-cols-2 gap-3">
          <Input
            id="kitty-amount"
            label="Amount (KES)"
            type="number"
            min="0.01"
            step="0.01"
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
          />
          <DateInput
            id="kitty-date"
            label="Date received"
            min={recordWindow?.from}
            max={recordWindow?.to}
            value={periodDate}
            onChange={(event) => setPeriodDate(event.target.value)}
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Select
            label="Payment method"
            aria-label="Payment method"
            placeholder=""
            value={paymentMethod}
            onChange={(event) => {
              if (isPaymentMethod(event.target.value)) {
                setPaymentMethod(event.target.value);
              }
            }}
            options={METHOD_OPTIONS}
          />
          <Input
            id="kitty-reference"
            label="Reference"
            placeholder="M-Pesa code, optional"
            value={paymentReference}
            onChange={(event) => setPaymentReference(event.target.value)}
          />
        </div>
      </CenteredDialog>
    </AdminPageLayout>
  );
}
