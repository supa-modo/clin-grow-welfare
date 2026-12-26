import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Link, useParams } from "react-router-dom";
import clsx from "clsx";
import { FiChevronDown, FiDownload } from "react-icons/fi";
import { LuArrowLeft, LuCalendarDays } from "react-icons/lu";
import { Button } from "@/components/ui/Button";
import { StatusBadge, toneToStatusVariant } from "@/components/ui/StatusBadge";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { EmptyState } from "@/components/ui/Feedback";
import { DetailPageSkeleton } from "@/components/ui/Skeleton";
import { money } from "@/components/member/MemberCards";
import { loanApi } from "@/services/loanApi";
import { useUiStore } from "@/store/uiStore";
import type {
  Loan,
  LoanInterestCharge,
  LoanMeetingRollover,
  LoanPenalty,
  LoanRepayment,
  LoanStatement,
} from "@/types/loan";
import { formatLoanDate, loanDueDate } from "@/lib/loanDates";

type BadgeTone = "success" | "warning" | "danger" | "neutral";

type StatusLook = {
  tone: BadgeTone;
  shell: string;
  bar: string;
  track: string;
};

type InterestPeriodRow = {
  id: string;
  periodNumber: number;
  charges: LoanInterestCharge[];
  rollovers: LoanMeetingRollover[];
};

const STATEMENT_STATUSES = [
  "ACTIVE",
  "PARTIALLY_PAID",
  "IN_ROLLOVER",
  "OVERDUE",
  "DEFAULTED",
  "CLOSED",
  "RECOVERY",
  "WRITTEN_OFF",
];

function statusLabel(status: string) {
  return status
    .toLowerCase()
    .replace(/_/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function statusLook(status: string): StatusLook {
  if (["OVERDUE", "DEFAULTED", "RECOVERY", "WRITTEN_OFF", "REJECTED"].includes(status)) {
    return {
      tone: "danger",
      shell: "border-red-200 bg-gradient-to-br from-red-50 via-white to-rose-50",
      bar: "bg-red-600",
      track: "bg-red-100",
    };
  }
  if (status === "IN_ROLLOVER") {
    return {
      tone: "warning",
      shell: "border-amber-200 bg-gradient-to-br from-amber-50 via-white to-orange-50",
      bar: "bg-amber-500",
      track: "bg-amber-100",
    };
  }
  if (
    [
      "DRAFT",
      "SUBMITTED",
      "UNDER_REVIEW",
      "PENDING_MEETING_APPROVAL",
      "APPROVED",
      "AGREEMENT_PENDING",
      "READY_FOR_DISBURSEMENT",
    ].includes(status)
  ) {
    return {
      tone: "warning",
      shell: "border-sky-200 bg-gradient-to-br from-sky-50 via-white to-white",
      bar: "bg-sky-600",
      track: "bg-sky-100",
    };
  }
  if (status === "CLOSED") {
    return {
      tone: "neutral",
      shell: "border-slate-200 bg-gradient-to-br from-slate-50 via-white to-white",
      bar: "bg-slate-700",
      track: "bg-slate-200",
    };
  }
  return {
    tone: "success",
    shell: "border-emerald-200 bg-gradient-to-br from-emerald-50 via-white to-white",
    bar: "bg-emerald-600",
    track: "bg-emerald-100",
  };
}

function duePresentation(status: string, dueIso: string | undefined) {
  if (status === "CLOSED") return { label: "Settled", value: null as string | null, overdue: false };
  if (status === "WRITTEN_OFF") return { label: "Written off", value: null, overdue: false };
  if (!dueIso) return { label: "Due date", value: "Not set yet", overdue: false };
  const overdue =
    ["OVERDUE", "DEFAULTED", "RECOVERY"].includes(status) ||
    new Date(dueIso).getTime() < Date.now();
  return {
    label: overdue ? "Overdue since" : "Next due",
    value: formatLoanDate(dueIso),
    overdue,
  };
}

function rolloverTone(status: LoanMeetingRollover["status"]): BadgeTone {
  if (status === "CONFIRMED") return "warning";
  if (status === "WAIVED") return "neutral";
  return "danger";
}

function buildPeriodRows(
  charges: LoanInterestCharge[],
  rollovers: LoanMeetingRollover[],
): InterestPeriodRow[] {
  const numbers = new Set<number>();
  for (const charge of charges) numbers.add(charge.periodNumber);
  for (const rollover of rollovers) numbers.add(rollover.periodNumber);
  return [...numbers]
    .sort((left, right) => left - right)
    .map((periodNumber) => {
      const periodCharges = charges.filter((charge) => charge.periodNumber === periodNumber);
      return {
        id: periodCharges[0]?.id ?? `period-${periodNumber}`,
        periodNumber,
        charges: periodCharges,
        rollovers: rollovers.filter((rollover) => rollover.periodNumber === periodNumber),
      };
    });
}

function periodInterest(row: InterestPeriodRow) {
  return row.charges.reduce((sum, charge) => sum + Number(charge.interestAmount), 0);
}

function periodDate(row: InterestPeriodRow) {
  const dated =
    row.charges[0]?.chargeDate ??
    row.rollovers[0]?.confirmedAt ??
    row.rollovers[0]?.meeting?.meetingDate;
  return dated ? formatLoanDate(dated) : "—";
}

function getApiError(error: unknown): string {
  if (
    error &&
    typeof error === "object" &&
    "response" in error &&
    error.response &&
    typeof error.response === "object" &&
    "data" in error.response &&
    error.response.data &&
    typeof error.response.data === "object" &&
    "error" in error.response.data
  ) {
    return String(error.response.data.error);
  }
  return "Something went wrong. Please try again.";
}

function Section({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
}) {
  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="border-b border-slate-100 px-4 py-3.5 sm:px-5">
        <h2 className="text-sm font-extrabold text-ink-950 sm:text-base">{title}</h2>
        {subtitle ? <p className="mt-1 text-xs leading-5 text-ink-500 sm:text-sm">{subtitle}</p> : null}
      </div>
      {children}
    </section>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0 rounded-xl bg-white/80 px-3 py-2.5 ring-1 ring-black/5">
      <p className="text-[0.75rem] font-bold uppercase tracking-wide text-ink-500">{label}</p>
      <p className="mt-0.5 text-sm font-extrabold tabular-nums text-ink-900">{value}</p>
    </div>
  );
}

export function MemberLoanDetailPage() {
  const { loanId } = useParams();
  const toastSuccess = useUiStore((state) => state.toastSuccess);
  const toastError = useUiStore((state) => state.toastError);
  const [loan, setLoan] = useState<Loan | null>(null);
  const [statement, setStatement] = useState<LoanStatement | null>(null);
  const [loading, setLoading] = useState(true);
  const [missing, setMissing] = useState(false);
  const [acknowledging, setAcknowledging] = useState(false);
  const [selectedPeriodId, setSelectedPeriodId] = useState<string | null>(null);

  useEffect(() => {
    if (!loanId) return;
    let cancelled = false;
    setLoading(true);
    setMissing(false);
    setSelectedPeriodId(null);
    loanApi
      .myLoan(loanId)
      .then((detail) => {
        if (cancelled) return;
        setLoan(detail.loan);
        setStatement(detail.statement);
      })
      .catch(() => {
        if (cancelled) return;
        setLoan(null);
        setStatement(null);
        setMissing(true);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [loanId]);

  const acknowledgeAgreement = async () => {
    if (!loan) return;
    setAcknowledging(true);
    try {
      await loanApi.acknowledgeMyAgreement(loan.id);
      const detail = await loanApi.myLoan(loan.id);
      setLoan(detail.loan);
      setStatement(detail.statement);
      toastSuccess("Agreement acknowledged");
    } catch (error: unknown) {
      toastError("Could not acknowledge", getApiError(error));
    } finally {
      setAcknowledging(false);
    }
  };

  const repayments = useMemo(
    () => (loan?.repayments ?? []).filter((row) => !row.reversedAt),
    [loan],
  );
  const reversedCount = (loan?.repayments ?? []).filter((row) => row.reversedAt).length;
  const interestCharges = loan?.interestCharges ?? [];
  const rollovers = loan?.meetingRollovers ?? [];
  const penalties = loan?.penalties ?? [];
  const periodRows = useMemo(
    () => buildPeriodRows(interestCharges, rollovers),
    [interestCharges, rollovers],
  );
  const selectedPeriod = periodRows.find((row) => row.id === selectedPeriodId) ?? null;
  const accumulatedRolloverInterest = interestCharges
    .filter((charge) => charge.periodNumber >= 2 && !charge.waivedAt)
    .reduce((sum, charge) => sum + Number(charge.interestAmount), 0);

  const periodColumns: Column<InterestPeriodRow>[] = [
    {
      key: "period",
      header: "Period",
      render: (row) => <span className="font-semibold text-ink-900">P{row.periodNumber}</span>,
    },
    {
      key: "date",
      header: "Date",
      render: (row) => periodDate(row),
    },
    {
      key: "principal",
      header: "Principal",
      headerClassName: "hidden sm:table-cell",
      cellClassName: "hidden sm:table-cell",
      render: (row) => (row.charges[0] ? money(Number(row.charges[0].principalBalance)) : "—"),
    },
    {
      key: "interest",
      header: "Interest",
      render: (row) => (
        <span className="font-semibold">
          {row.charges.length ? money(periodInterest(row)) : "—"}
        </span>
      ),
    },
    {
      key: "charge",
      header: "Charge",
      headerClassName: "hidden md:table-cell",
      cellClassName: "hidden md:table-cell",
      render: (row) => {
        if (!row.charges.length) return <span className="text-ink-400">None</span>;
        const waived = row.charges.every((charge) => charge.waivedAt);
        return <StatusBadge status={waived ? "WAIVED" : "APPLIED"}>{waived ? "Waived" : "Applied"}</StatusBadge>;
      },
    },
    {
      key: "rollover",
      header: "Rollover",
      render: (row) => {
        if (!row.rollovers.length) return <span className="text-ink-400">None</span>;
        const latest = row.rollovers[row.rollovers.length - 1];
        if (!latest) return null;
        return (
          <StatusBadge status={latest.status} variant={toneToStatusVariant(rolloverTone(latest.status))}>
            {row.rollovers.length > 1 ? `${row.rollovers.length} · ` : ""}
            {statusLabel(latest.status)}
          </StatusBadge>
        );
      },
    },
    {
      key: "more",
      header: "",
      headerClassName: "w-10",
      cellClassName: "w-10",
      render: (row) => (
        <FiChevronDown
          aria-hidden
          className={clsx(
            "h-4 w-4 text-ink-400 transition-transform",
            selectedPeriodId === row.id && "rotate-180 text-ink-700",
          )}
        />
      ),
    },
  ];

  const rolloverColumns: Column<LoanMeetingRollover>[] = [
    {
      key: "period",
      header: "Period",
      render: (row) => <span className="font-semibold text-ink-900">P{row.periodNumber}</span>,
    },
    {
      key: "meeting",
      header: "Meeting",
      render: (row) => row.meeting?.meetingNumber ?? "Meeting unavailable",
    },
    {
      key: "date",
      header: "Date",
      headerClassName: "hidden sm:table-cell",
      cellClassName: "hidden sm:table-cell",
      render: (row) => formatLoanDate(row.meeting?.meetingDate ?? row.confirmedAt),
    },
    {
      key: "proposed",
      header: "Proposed",
      headerClassName: "hidden md:table-cell",
      cellClassName: "hidden md:table-cell",
      render: (row) => money(Number(row.proposedAmount)),
    },
    {
      key: "retained",
      header: "Retained",
      render: (row) =>
        money(Number(row.status === "WAIVED" ? 0 : row.confirmedAmount ?? row.proposedAmount)),
    },
    {
      key: "status",
      header: "Status",
      render: (row) => <StatusBadge status={row.status} variant={toneToStatusVariant(rolloverTone(row.status))}>{statusLabel(row.status)}</StatusBadge>,
    },
  ];

  const repaymentColumns: Column<LoanRepayment>[] = [
    {
      key: "date",
      header: "Date",
      render: (row) => formatLoanDate(row.paymentDate),
    },
    {
      key: "amount",
      header: "Amount",
      render: (row) => <span className="font-semibold">{money(Number(row.amount))}</span>,
    },
    {
      key: "principal",
      header: "Principal",
      headerClassName: "hidden sm:table-cell",
      cellClassName: "hidden sm:table-cell",
      render: (row) => money(Number(row.principalPaid)),
    },
    {
      key: "interest",
      header: "Interest",
      headerClassName: "hidden md:table-cell",
      cellClassName: "hidden md:table-cell",
      render: (row) => money(Number(row.interestPaid)),
    },
    {
      key: "penalty",
      header: "Penalty",
      headerClassName: "hidden lg:table-cell",
      cellClassName: "hidden lg:table-cell",
      render: (row) => money(Number(row.penaltyPaid)),
    },
    {
      key: "method",
      header: "Method",
      render: (row) => (
        <div className="min-w-0">
          <p>{statusLabel(row.paymentMethod)}</p>
          {row.paymentReference ? (
            <p className="truncate text-xs text-ink-500">{row.paymentReference}</p>
          ) : null}
        </div>
      ),
    },
  ];

  const penaltyColumns: Column<LoanPenalty>[] = [
    {
      key: "date",
      header: "Date",
      render: (row) => formatLoanDate(row.penaltyDate),
    },
    {
      key: "type",
      header: "Type",
      render: (row) => statusLabel(row.penaltyType),
    },
    {
      key: "amount",
      header: "Amount",
      render: (row) => <span className="font-semibold">{money(Number(row.amount))}</span>,
    },
    {
      key: "reason",
      header: "Reason",
      headerClassName: "hidden sm:table-cell",
      cellClassName: "hidden sm:table-cell",
      render: (row) => row.reason || "—",
    },
  ];

  if (loading) {
    return <DetailPageSkeleton />;
  }

  if (missing || !loan || !statement) {
    return (
      <div className="space-y-4">
        <Link
          to="/member/loans"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-700"
        >
          <LuArrowLeft className="h-4 w-4" />
          Back to loans
        </Link>
        <EmptyState title="Loan not found" message="This loan is not on your account." />
      </div>
    );
  }

  const look = statusLook(loan.status);
  const dueDate = loanDueDate(loan);
  const due = duePresentation(loan.status, dueDate);
  const disbursed = Number(statement.disbursed ?? 0);
  const interest = Number(statement.totalInterest ?? 0);
  const penaltyTotal = Number(statement.totalPenalties ?? 0);
  const repaid = Number(statement.totalRepaid ?? 0);
  const outstanding = Number(
    statement.outstanding ?? loan.totalOutstanding ?? loan.outstandingPrincipal ?? 0,
  );
  const principal = Number(loan.outstandingPrincipal ?? 0);
  const obligation = disbursed + interest + penaltyTotal;
  const progress =
    obligation > 0 ? Math.max(0, Math.min(100, Math.round((repaid / obligation) * 100))) : 0;
  const showPrincipalSplit = Math.abs(principal - outstanding) > 0.5 && principal > 0;
  const hasDisbursement = Boolean(loan.disbursedAt);
  const canDownloadStatement = STATEMENT_STATUSES.includes(loan.status) || hasDisbursement;

  const schedule = [
    { label: "Applied", value: formatLoanDate(loan.applicationDate) },
    loan.approvedAt ? { label: "Approved", value: formatLoanDate(loan.approvedAt) } : null,
    loan.memberAcknowledgedAt
      ? { label: "Agreement signed", value: formatLoanDate(loan.memberAcknowledgedAt) }
      : null,
    loan.disbursedAt ? { label: "Disbursed", value: formatLoanDate(loan.disbursedAt) } : null,
    due.value ? { label: due.label, value: due.value } : null,
    loan.closedAt ? { label: "Closed", value: formatLoanDate(loan.closedAt) } : null,
    loan.termWeeks ? { label: "Term", value: `${loan.termWeeks} weeks` } : null,
    loan.currentRolloverMonth > 0
      ? { label: "Rollover month", value: String(loan.currentRolloverMonth) }
      : null,
  ].filter((item): item is { label: string; value: string } => Boolean(item));

  return (
    <div className="mx-auto w-full max-w-7xl space-y-4 pb-6 sm:space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <Link
            to="/member/loans"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-700 sm:text-sm"
          >
            <LuArrowLeft className="h-4 w-4" />
            Back to loans
          </Link>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <h1 className="font-google text-xl font-extrabold tracking-tight text-ink-950 sm:text-2xl">
              {loan.loanNumber}
            </h1>
            <StatusBadge status={loan.status} variant={toneToStatusVariant(look.tone)}>{statusLabel(loan.status)}</StatusBadge>
          </div>
          <p className="mt-1 text-xs text-ink-500 sm:text-sm">
            {loan.interestRate}% per month
            {loan.purpose ? ` · ${loan.purpose}` : ""}
          </p>
        </div>
        <div className="flex flex-col gap-2 min-[420px]:flex-row min-[420px]:flex-wrap">
          {canDownloadStatement ? (
            <Button
              size="sm"
              variant="secondary"
              className="w-full min-[420px]:w-auto"
              icon={<FiDownload size={13} />}
              onClick={() => loanApi.downloadMyStatement(loan.id, loan.loanNumber)}
            >
              Statement
            </Button>
          ) : null}
          {loan.status === "AGREEMENT_PENDING" || loan.agreementGeneratedAt ? (
            <Button
              size="sm"
              variant="secondary"
              className="w-full min-[420px]:w-auto"
              icon={<FiDownload size={13} />}
              onClick={() => loanApi.downloadMyAgreement(loan.id, loan.loanNumber)}
            >
              Agreement
            </Button>
          ) : null}
          {loan.status === "AGREEMENT_PENDING" && !loan.memberAcknowledgedAt ? (
            <Button
              size="sm"
              className="w-full min-[420px]:w-auto"
              isLoading={acknowledging}
              loadingText="Saving…"
              onClick={() => void acknowledgeAgreement()}
            >
              Acknowledge
            </Button>
          ) : null}
        </div>
      </div>

      {loan.rejectionReason ? (
        <p className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          <span className="font-semibold">Not approved.</span> {loan.rejectionReason}
        </p>
      ) : null}

      <section className={clsx("rounded-2xl border p-4 shadow-sm sm:p-5", look.shell)}>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <p className="text-[0.75rem] font-bold uppercase tracking-[0.14em] text-ink-500">
              Outstanding
            </p>
            <p className="mt-1 font-google text-3xl font-extrabold tracking-tight text-ink-950 sm:text-4xl">
              {money(outstanding)}
            </p>
            {showPrincipalSplit ? (
              <p className="mt-1 text-xs text-ink-600">
                Principal still owed {money(principal)}
              </p>
            ) : null}
          </div>
          <div
            className={clsx(
              "flex items-center gap-3 rounded-xl bg-white/85 px-3 py-2.5 ring-1 ring-black/5 sm:block sm:text-right",
              due.overdue && "ring-red-200",
            )}
          >
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-amber-50 text-amber-700 sm:hidden">
              <LuCalendarDays className="h-4 w-4" />
            </span>
            <div>
              <p className="text-[0.75rem] font-bold uppercase tracking-wide text-ink-500">
                {due.label}
              </p>
              <p
                className={clsx(
                  "text-sm font-extrabold",
                  due.overdue ? "text-red-700" : "text-ink-900",
                )}
              >
                {due.value ?? (loan.closedAt ? formatLoanDate(loan.closedAt) : "—")}
              </p>
            </div>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Fact label="Disbursed" value={money(disbursed)} />
          <Fact label="Interest" value={money(interest)} />
          <Fact label="Penalties" value={money(penaltyTotal)} />
          <Fact label="Repaid" value={money(repaid)} />
        </div>

        <div className="mt-4">
          <div className="mb-2 flex items-center justify-between gap-3 text-xs">
            <span className="font-semibold text-ink-700">Repayment progress</span>
            <span className="font-extrabold tabular-nums text-ink-950">
              {hasDisbursement ? `${progress}%` : "—"}
            </span>
          </div>
          <div
            className={clsx("h-2 overflow-hidden rounded-full", look.track)}
            role="progressbar"
            aria-valuenow={hasDisbursement ? progress : 0}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Repayment progress"
          >
            <div
              className={clsx("h-full rounded-full transition-all duration-500", look.bar)}
              style={{ width: `${hasDisbursement ? progress : 0}%` }}
            />
          </div>
          <div className="mt-2 flex flex-wrap justify-between gap-2 text-xs text-ink-600">
            <span>{money(repaid)} repaid</span>
            <span>
              {hasDisbursement
                ? `${money(obligation)} to clear`
                : "Progress starts after disbursement"}
            </span>
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <h2 className="text-sm font-extrabold text-ink-950">Dates & schedule</h2>
        <dl className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {schedule.map((item) => (
            <div key={item.label} className="min-w-0">
              <dt className="text-[0.75rem] font-bold uppercase tracking-wide text-ink-500">
                {item.label}
              </dt>
              <dd className="mt-1 text-sm font-semibold text-ink-900">{item.value}</dd>
            </div>
          ))}
        </dl>
        {loan.status === "IN_ROLLOVER" ? (
          <p className="mt-4 text-xs leading-5 text-ink-600">
            Monthly compound interest continues on the outstanding balance while this loan is in rollover.
          </p>
        ) : null}
      </section>

      <Section
        title="Interest accrual"
        subtitle="Each period shows the interest charged on the principal, and whether that period was rolled over."
      >
        {accumulatedRolloverInterest > 0 ? (
          <p className="px-4 pt-3 text-xs text-ink-600 sm:px-5">
            Rollover interest still on the loan:{" "}
            <span className="font-semibold text-ink-900">{money(accumulatedRolloverInterest)}</span>
          </p>
        ) : null}
        <div className="p-3 sm:p-4">
          <DataTable
            columns={periodColumns}
            rows={periodRows}
            getRowKey={(row) => row.id}
            selectedRowId={selectedPeriodId}
            onRowClick={(row) =>
              setSelectedPeriodId((current) => (current === row.id ? null : row.id))
            }
            clientPagination={false}
            emptyTitle="No interest periods"
            emptyMessage="Interest charges appear here after the loan is disbursed."
          />
        </div>
        {selectedPeriod ? (
          <div className="border-t border-slate-100 px-4 py-4 sm:px-5">
            <PeriodDetail row={selectedPeriod} />
          </div>
        ) : periodRows.length ? (
          <p className="border-t border-slate-100 px-4 py-3 text-xs text-ink-500 sm:px-5">
            Select a period to see the charge and rollover detail.
          </p>
        ) : null}
      </Section>

      <Section
        title="Rollovers"
        subtitle="Decisions recorded when a loan period was carried into a later meeting."
      >
        <div className="p-3 sm:p-4">
          <DataTable
            columns={rolloverColumns}
            rows={rollovers}
            getRowKey={(row) => row.id}
            clientPagination={false}
            emptyTitle="No rollovers"
            emptyMessage="This loan has not been rolled over."
          />
        </div>
      </Section>

      <Section
        title="Repayment history"
        subtitle={
          reversedCount > 0
            ? `${reversedCount} reversed payment${reversedCount === 1 ? "" : "s"} omitted.`
            : "Payments posted against this loan, split across principal, interest, and penalties."
        }
      >
        <div className="p-3 sm:p-4">
          <DataTable
            columns={repaymentColumns}
            rows={repayments}
            getRowKey={(row) => row.id}
            clientPagination={false}
            emptyTitle="No repayments yet"
            emptyMessage="Repayments will appear here once they are recorded."
          />
        </div>
      </Section>

      {penalties.length ? (
        <Section title="Penalties" subtitle="Charges recorded separately from monthly interest.">
          <div className="p-3 sm:p-4">
            <DataTable
              columns={penaltyColumns}
              rows={penalties}
              getRowKey={(row) => row.id}
              clientPagination={false}
              emptyTitle="No penalties"
              emptyMessage="No penalty charges are recorded on this loan."
            />
          </div>
        </Section>
      ) : null}
    </div>
  );
}

function PeriodDetail({ row }: { row: InterestPeriodRow }) {
  return (
    <div className="grid gap-3 lg:grid-cols-2">
      <div className="rounded-xl bg-slate-50 p-3 ring-1 ring-slate-100">
        <p className="text-[0.75rem] font-bold uppercase tracking-wide text-ink-500">
          Interest charge
        </p>
        {row.charges.length ? (
          row.charges.map((charge) => (
            <div key={charge.id} className="mt-2 space-y-1 text-sm text-ink-800">
              <p>
                Charged {formatLoanDate(charge.chargeDate)} on principal{" "}
                {money(Number(charge.principalBalance))}
              </p>
              <p>
                Interest {money(Number(charge.interestAmount))}
                {Number(charge.compoundedInterest) > 0 &&
                Math.abs(Number(charge.compoundedInterest) - Number(charge.interestAmount)) > 0.5
                  ? ` · compounded ${money(Number(charge.compoundedInterest))}`
                  : ""}
              </p>
              {charge.waivedAt ? (
                <p className="text-xs text-ink-500">
                  Waived {formatLoanDate(charge.waivedAt)}
                  {charge.waiverReason ? ` · ${charge.waiverReason}` : ""}
                </p>
              ) : null}
            </div>
          ))
        ) : (
          <p className="mt-2 text-sm text-ink-500">No interest charge was posted for this period.</p>
        )}
      </div>
      <div className="rounded-xl bg-slate-50 p-3 ring-1 ring-slate-100">
        <p className="text-[0.75rem] font-bold uppercase tracking-wide text-ink-500">Rollover</p>
        {row.rollovers.length ? (
          row.rollovers.map((rollover) => (
            <div key={rollover.id} className="mt-2 space-y-1 text-sm text-ink-800">
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge status={rollover.status} variant={toneToStatusVariant(rolloverTone(rollover.status))}>{statusLabel(rollover.status)}</StatusBadge>
                <span className="font-semibold">
                  {rollover.meeting?.meetingNumber ?? "Meeting unavailable"}
                </span>
              </div>
              <p className="text-xs text-ink-500">
                {formatLoanDate(rollover.meeting?.meetingDate)}
                {rollover.confirmedAt ? ` · decided ${formatLoanDate(rollover.confirmedAt)}` : ""}
              </p>
              <p>
                Proposed {money(Number(rollover.proposedAmount))}
                {" · "}
                Retained{" "}
                {money(
                  Number(
                    rollover.status === "WAIVED"
                      ? 0
                      : rollover.confirmedAmount ?? rollover.proposedAmount,
                  ),
                )}
              </p>
              {rollover.chargeDecision?.waiveInterest ? (
                <p className="text-xs text-ink-600">
                  Interest waived: {money(Number(rollover.chargeDecision.interestAmount))}
                </p>
              ) : null}
              {rollover.chargeDecision?.waivePenalty ? (
                <p className="text-xs text-ink-600">
                  Penalty waived: {money(Number(rollover.chargeDecision.penaltyAmount))}
                </p>
              ) : null}
              {rollover.waiverReason ? (
                <p className="text-xs text-ink-500">{rollover.waiverReason}</p>
              ) : null}
              {rollover.chargeDecision?.reason ? (
                <p className="text-xs text-ink-500">{rollover.chargeDecision.reason}</p>
              ) : null}
            </div>
          ))
        ) : (
          <p className="mt-2 text-sm text-ink-500">This period was not rolled over.</p>
        )}
      </div>
    </div>
  );
}
