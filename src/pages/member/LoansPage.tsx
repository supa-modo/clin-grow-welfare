import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { FiDownload, FiInfo, FiPlus } from "react-icons/fi";
import { Button } from "@/components/ui/Button";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { Modal } from "@/components/ui/Modal";
import { EmptyState } from "@/components/ui/Feedback";
import { Skeleton, TableBlockSkeleton } from "@/components/ui/Skeleton";
import { StatusBadge, toneToStatusVariant } from "@/components/ui/StatusBadge";
import { findActiveLoan, money } from "@/components/member/MemberCards";
import {
  LoanRepaymentBlock,
  MobileRecordCard,
} from "@/components/member/MemberFinancePrimitives";
import {
  MemberHeroCard,
  MemberWelcomeHeader,
} from "@/components/member/MemberPortalUi";
import { loanApi } from "@/services/loanApi";
import { useUiStore } from "@/store/uiStore";
import type { Loan, LoanEligibility, LoanStatement } from "@/types/loan";
import { TbChevronRight } from "react-icons/tb";
import { formatLoanDate, loanDueDate } from "@/lib/loanDates";

const STATUS_TONE: Record<
  string,
  "success" | "warning" | "danger" | "neutral"
> = {
  ACTIVE: "success",
  PARTIALLY_PAID: "success",
  CLOSED: "neutral",
  DEFAULTED: "danger",
  OVERDUE: "danger",
  SUBMITTED: "warning",
  PENDING_MEETING_APPROVAL: "warning",
  READY_FOR_DISBURSEMENT: "warning",
  REJECTED: "danger",
  IN_ROLLOVER: "warning",
  AGREEMENT_PENDING: "warning",
};

function formatDate(value?: string) {
  if (!value) return "—";
  return new Date(value).toLocaleDateString("en-KE", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function repaymentProgress(repaid: number, totalDue: number) {
  if (totalDue <= 0) return 0;
  return Math.round((repaid / totalDue) * 100);
}

function getApiError(e: unknown): string {
  if (
    e &&
    typeof e === "object" &&
    "response" in e &&
    e.response &&
    typeof e.response === "object" &&
    "data" in e.response &&
    e.response.data &&
    typeof e.response.data === "object" &&
    "error" in e.response.data
  ) {
    return String(e.response.data.error);
  }
  return "Something went wrong. Please try again.";
}

function turnText(turn: LoanEligibility["turn"]) {
  if (!turn) return "Apply when a meeting loan window is open";
  if (turn.status === "SERVED") return "You have had your loan turn in this round";
  if (turn.inTurn) return `Number ${turn.allocationNumber} on the rotation register. It is your turn`;
  return `Number ${turn.allocationNumber} on the rotation register. ${turn.membersAhead} ${turn.membersAhead === 1 ? "member" : "members"} ahead of you`;
}

export function MemberLoansPage() {
  const toastSuccess = useUiStore((s) => s.toastSuccess);
  const toastError = useUiStore((s) => s.toastError);
  const [loans, setLoans] = useState<Loan[]>([]);
  const [eligibility, setEligibility] = useState<LoanEligibility | null>(null);
  const [activeLoan, setActiveLoan] = useState<Loan | null>(null);
  const [activeStatement, setActiveStatement] = useState<LoanStatement | null>(
    null,
  );
  const [loading, setLoading] = useState(true);
  const [showApply, setShowApply] = useState(false);
  const [saving, setSaving] = useState(false);
  const navigate = useNavigate();
  const [form, setForm] = useState({
    requestedAmount: "",
    purpose: "",
  });

  const load = async () => {
    setLoading(true);
    try {
      const [loanList, elig] = await Promise.all([
        loanApi.myLoans(),
        loanApi.myEligibility(),
      ]);
      setLoans(loanList);
      setEligibility(elig);
      const active = findActiveLoan(loanList);
      setActiveLoan(active);
      if (active) {
        const detail = await loanApi.myLoan(active.id);
        setActiveStatement(detail.statement);
      } else {
        setActiveStatement(null);
      }
    } catch {
      toastError("Could not load loans");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const openDetail = (loan: Loan) => {
    navigate(`/member/loans/${loan.id}`);
  };

  const apply = async () => {
    if (!form.requestedAmount) return;
    setSaving(true);
    try {
      await loanApi.applyMember({
        requestedAmount: Number(form.requestedAmount),
        purpose: form.purpose || undefined,
      });
      setShowApply(false);
      setForm({ requestedAmount: "", purpose: "" });
      toastSuccess(
        "Application submitted",
        "Your loan application was sent for review.",
      );
      await load();
    } catch (e: unknown) {
      toastError("Application failed", getApiError(e));
    } finally {
      setSaving(false);
    }
  };

  const acknowledgeAgreement = async (loan: Loan) => {
    try {
      await loanApi.acknowledgeMyAgreement(loan.id);
      toastSuccess("Agreement acknowledged");
      await load();
    } catch (e: unknown) {
      toastError("Could not acknowledge", getApiError(e));
    }
  };

  const columns: Column<Loan>[] = [
    {
      key: "loanNumber",
      header: "Loan No",
      render: (l) => (
        <span className="font-mono text-xs font-semibold text-brand-700">
          {l.loanNumber}
        </span>
      ),
    },
    {
      key: "amount",
      header: "Amount",
      render: (l) => money(l.approvedAmount ?? l.requestedAmount),
    },
    {
      key: "rate",
      header: "Rate",
      render: (l) => `${l.interestRate}% pm`,
    },
    {
      key: "status",
      header: "Status",
      render: (l) => (
        <StatusBadge status={l.status} variant={toneToStatusVariant(STATUS_TONE[l.status])} />
      ),
    },
    {
      key: "date",
      header: "Applied",
      render: (l) => {
        const dueDate = loanDueDate(l);
        return (
          <div className="leading-tight">
            <p className="font-semibold text-ink-800">
              {formatLoanDate(l.applicationDate)}
            </p>
            {dueDate ? (
              <p className="mt-1 text-[0.8125rem] font-semibold text-amber-700">
                Due: {formatLoanDate(dueDate)}
              </p>
            ) : null}
          </div>
        );
      },
    },
    {
      key: "actions",
      header: "",
      render: (l) => (
        <div className="flex flex-wrap items-center gap-1">
          <Button
            size="sm"
            variant="ghost"
            icon={<FiInfo size={12} />}
            onClick={(e) => {
              e.stopPropagation();
              openDetail(l);
            }}
          >
            Details
          </Button>
          {l.status === "AGREEMENT_PENDING" ? (
            <>
              <Button
                size="sm"
                variant="ghost"
                icon={<FiDownload size={12} />}
                onClick={(e) => {
                  e.stopPropagation();
                  loanApi.downloadMyAgreement(l.id, l.loanNumber);
                }}
              >
                Agreement
              </Button>
              {!l.memberAcknowledgedAt ? (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={(e) => {
                    e.stopPropagation();
                    void acknowledgeAgreement(l);
                  }}
                >
                  Acknowledge
                </Button>
              ) : null}
            </>
          ) : null}
          {[
            "ACTIVE",
            "PARTIALLY_PAID",
            "IN_ROLLOVER",
            "OVERDUE",
            "DEFAULTED",
            "CLOSED",
          ].includes(l.status) ? (
            <Button
              size="sm"
              variant="ghost"
              icon={<FiDownload size={12} />}
              onClick={(e) => {
                e.stopPropagation();
                loanApi.downloadMyStatement(l.id, l.loanNumber);
              }}
            >
              Statement
            </Button>
          ) : null}
        </div>
      ),
    },
  ];

  const activeLoanSummary = useMemo(() => {
    if (!activeLoan || !activeStatement) return null;
    const disbursed = Number(
      activeLoan.approvedAmount ??
        activeLoan.requestedAmount ??
        activeStatement.disbursed ??
        0,
    );
    const totalDue =
      Number(activeStatement.disbursed ?? disbursed) +
      Number(activeStatement.totalInterest ?? 0) +
      Number(activeStatement.totalPenalties ?? 0);
    const repaid = Number(activeStatement.totalRepaid ?? 0);
    const outstanding = Number(
      activeStatement.outstanding ?? activeLoan.outstandingPrincipal ?? 0,
    );
    return {
      outstanding,
      totalDue,
      repaid,
      progress: repaymentProgress(repaid, totalDue),
    };
  }, [activeLoan, activeStatement]);
  const activeLoanDueDate = activeLoan ? loanDueDate(activeLoan) : undefined;

  return (
    <div className="mx-auto w-full max-w-7xl space-y-5 pb-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <MemberWelcomeHeader
          greeting=""
          name="Borrowing & repayments"
          membershipNumber="Track eligibility, active loans, and history"
          statusLabel={
            eligibility?.hasActiveLoan
              ? "Active loan on account"
              : "No active loan"
          }
        />
        {eligibility && !eligibility.hasActiveLoan ? (
          <Button
            icon={<FiPlus size={14} />}
            className="w-full shrink-0 sm:w-auto"
            onClick={() => setShowApply(true)}
          >
            Apply for a Loan
          </Button>
        ) : null}
      </div>

      {loading ? (
        <Skeleton className="h-36 w-full rounded-2xl" />
      ) : activeLoan && activeLoanSummary ? (
        <LoanRepaymentBlock
          loanNumber={activeLoan.loanNumber}
          status={activeLoan.status}
          outstanding={money(activeLoanSummary.outstanding)}
          progress={activeLoanSummary.progress}
          repaid={money(activeLoanSummary.repaid)}
          totalDue={money(activeLoanSummary.totalDue)}
          dueDateLabel={activeLoanDueDate ? "Loan due" : undefined}
          dueDateValue={activeLoanDueDate}
          scheduleHint={
            activeLoan.status === "IN_ROLLOVER"
              ? "Monthly compound interest continues on the outstanding balance."
              : activeLoanDueDate
                ? "Repay in full before the next interest date to avoid additional charges."
                : undefined
          }
          formatDate={formatDate}
          detailsHref={`/member/loans/${activeLoan.id}`}
        />
      ) : !loading && eligibility && !eligibility.hasActiveLoan ? (
        <MemberHeroCard
          label="Maximum eligible to borrow"
          value={money(eligibility.maxEligible)}
          hint={
            eligibility.minEligible !== undefined
              ? `Minimum ${money(eligibility.minEligible)} · ${eligibility.multiplier}× your ${money(eligibility.baseAmount)} savings and share capital`
              : `${eligibility.multiplier}× base · ${money(eligibility.baseAmount)} contribution base`
          }
          trendLabel={turnText(eligibility.turn)}
        />
      ) : null}

      {eligibility?.hasActiveLoan ? (
        <div className="flex items-center gap-2 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
          <FiInfo className="shrink-0" />
          You have an active loan. Apply for a new loan once the current one is
          fully repaid.
        </div>
      ) : null}

      <div>
        <h1 className="pl-2 mb-2 text-sm lg:text-[0.95rem] font-semibold text-secondary-700">
          Loan Applications History
        </h1>
        {loading ? (
          <TableBlockSkeleton rows={5} columns={4} />
        ) : loans.length === 0 ? (
          <EmptyState
            title="No loans yet"
            message="Apply for your first loan when you are eligible and a meeting loan window is open."
          />
        ) : (
          <>
            <div className="hidden md:block">
              <DataTable
                showAutoNumber
                columns={columns}
                rows={loans}
                getRowKey={(l) => l.id}
                onRowClick={openDetail}
              />
            </div>
            <div className=" md:hidden">
              {loans.map((l) => (
                <MobileRecordCard key={l.id}>
                  <Link
                    to={`/member/loans/${l.id}`}
                    className="relative block w-full pr-6 text-left"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-mono text-xs font-bold text-brand-700">
                        {l.loanNumber}
                      </span>
                      <StatusBadge status={l.status} variant={toneToStatusVariant(STATUS_TONE[l.status])} />
                    </div>
                    <p className="mt-2 font-google text-xl font-extrabold text-ink-950">
                      {money(l.approvedAmount ?? l.requestedAmount)}
                    </p>
                    <p className="mt-1 text-xs text-ink-500">
                      {l.interestRate}% pm · Applied {formatLoanDate(l.applicationDate)}
                    </p>
                    {loanDueDate(l) ? (
                      <p className="mt-1 text-xs font-bold text-amber-700">
                        Due: {formatLoanDate(loanDueDate(l))}
                      </p>
                    ) : null}
                    <TbChevronRight
                      size={18}
                      className="absolute bottom-0 right-0 text-ink-400"
                      aria-hidden
                    />
                  </Link>
                </MobileRecordCard>
              ))}
            </div>
          </>
        )}
      </div>

      <Modal
        open={showApply}
        title="Apply for Loan"
        onClose={() => setShowApply(false)}
        footer={
          <div className="flex justify-end gap-2 px-5 py-3">
            <Button variant="secondary" onClick={() => setShowApply(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => void apply()}
              disabled={!form.requestedAmount}
              isLoading={saving}
              loadingText="Submitting…"
            >
              Submit Application
            </Button>
          </div>
        }
      >
        <div className="space-y-4 p-5">
          {eligibility ? (
            <div className="rounded-lg bg-brand-50 p-3 text-sm text-brand-800">
              Maximum eligible:{" "}
              <strong>{money(eligibility.maxEligible)}</strong> (
              {eligibility.multiplier}× base)
              {eligibility.minEligible !== undefined ? (
                <p className="mt-1">
                  Minimum: <strong>{money(eligibility.minEligible)}</strong>. A lower amount is only possible when the money available is less than this.
                </p>
              ) : null}
              {eligibility.turn ? <p className="mt-1">{turnText(eligibility.turn)}.</p> : null}
            </div>
          ) : null}
          <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm font-semibold text-amber-800">
            Loans run for 4 weeks and carry 10% interest even when repaid early.
          </p>
          <div>
            <label className="mb-1 block text-sm font-semibold text-slate-700">
              Requested Amount (KES) <span className="text-red-500">*</span>
            </label>
            <input
              type="number"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              value={form.requestedAmount}
              onChange={(e) =>
                setForm({ ...form, requestedAmount: e.target.value })
              }
              max={eligibility?.maxEligible}
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-semibold text-slate-700">
              Purpose
            </label>
            <textarea
              className="w-full resize-none rounded-lg border border-slate-300 px-3 py-2 text-sm"
              rows={2}
              value={form.purpose}
              onChange={(e) => setForm({ ...form, purpose: e.target.value })}
              placeholder="Brief description of loan purpose…"
            />
          </div>
        </div>
      </Modal>

    </div>
  );
}
