import { useMemo, useState } from "react";
import { FiRotateCcw } from "react-icons/fi";
import { Button } from "@/components/ui/Button";
import { CenteredDialog } from "@/components/ui/CenteredDialog";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { DataTable, type Column } from "@/components/ui/DataTable";
import Textarea from "@/components/ui/Textarea";
import { SegmentedTabs } from "@/components/ui/SegmentedTabs";
import { RowActionsMenu } from "@/components/ui/RowActionsMenu";
import { LoanDetailModal } from "@/components/loans/LoanDetailModal";
import { money } from "@/pages/admin/shared/adminFormatters";
import type { CollectionDraft, MeetingRecord, MeetingRoster, RolloverCandidate } from "../../types";
import { collectionDraftKey, collectionTotalsFromMeeting, isMeetingClosed, postedItems } from "../../utils";
import { AmountInput, PaymentModeSelect } from "../PaymentFields";
import { PostedItemsTable } from "../PostedItemsTable";
import { Skeleton } from "@/components/ui/Skeleton";
import { PostedItemsCorrectionPanel } from "../PostedItemsCorrectionPanel";
import {
  compareLoansForRepayment,
  formatLoanDate,
  isLoanOverdue,
  loanDueDate,
  loanRepaymentBucket,
  type LoanRepaymentBucket,
} from "@/lib/loanDates";
import { TbCheck } from "react-icons/tb";

type RepaymentRow = {
  key: string;
  memberId: string;
  memberName: string;
  membershipNumber: string;
  loanId: string;
  loanNumber: string;
  outstanding: number;
  status: string;
  applicationDate?: string;
  dueDate?: string;
  rolloverCount: number;
  rolloverCandidate?: RolloverCandidate;
  bucket: LoanRepaymentBucket;
};

type Props = {
  meeting: MeetingRecord;
  roster: MeetingRoster | null;
  busy: string;
  collectionDraft: CollectionDraft;
  setCollectionDraft: React.Dispatch<React.SetStateAction<CollectionDraft>>;
  rolloverCandidates: RolloverCandidate[];
  rolloverLoading?: boolean;
  rolloverLoadError?: string | null;
  onRefreshRollovers?: () => void;
  onConfirmRollover: (loanId: string, periodNumber: number) => void;
  onWaiveRollover: (loanId: string, periodNumber: number, reason: string, component?: 'INTEREST' | 'PENALTY' | 'BOTH') => void;
  onPost: (memberId: string, loanId: string, amount: number) => void;
  onReverseItem?: (itemId: string, reason: string) => void;
  onAdjustItem?: (itemId: string, amount: number, reason: string) => void;
};

function filterRows(rows: RepaymentRow[], search: string) {
  const q = search.trim().toLowerCase();
  if (!q) return rows;
  return rows.filter((r) =>
    [r.memberName, r.membershipNumber, r.loanNumber].some((v) =>
      v.toLowerCase().includes(q),
    ),
  );
}

const REPAYMENT_TYPES = ["LOAN_REPAYMENT"];

function Stat({ label, value, warn }: { label: string; value: string; warn?: boolean }) {
  return (
    <div className="min-w-40 flex-1 px-5 py-3">
      <dt className="text-xs text-ink-500">{label}</dt>
      <dd className={`mt-0.5 text-lg font-extrabold tabular-nums ${warn ? "text-amber-700" : "text-ink-900"}`}>{value}</dd>
    </div>
  );
}

export function RepaymentsStep(props: Props) {
  if (isMeetingClosed(props.meeting)) {
    const count = postedItems(props.meeting).filter((item) => item.collectionType === "LOAN_REPAYMENT").length;
    return (
      <div className="space-y-4">
        <dl className="flex flex-wrap divide-x divide-ink-100 rounded-2xl border border-ink-200 bg-white">
          <Stat label="Repaid at this meeting" value={money(collectionTotalsFromMeeting(props.meeting).LOAN_REPAYMENT)} />
          <Stat label="Repayments recorded" value={String(count)} />
        </dl>
        <PostedItemsTable meeting={props.meeting} types={REPAYMENT_TYPES} emptyTitle="No loan repayments recorded" />
      </div>
    );
  }
  return <OpenRepayments {...props} />;
}

function OpenRepayments({
  meeting,
  roster,
  busy,
  collectionDraft,
  setCollectionDraft,
  rolloverCandidates,
  rolloverLoading,
  rolloverLoadError,
  onRefreshRollovers,
  onConfirmRollover,
  onWaiveRollover,
  onPost,
  onReverseItem,
  onAdjustItem,
}: Props) {
  const [search, setSearch] = useState("");
  const [detailLoanId, setDetailLoanId] = useState<string | null>(null);
  const [rolloverModal, setRolloverModal] = useState<RolloverCandidate | null>(null);
  const [waiveModal, setWaiveModal] = useState<RolloverCandidate | null>(null);
  const [waiveReason, setWaiveReason] = useState("");
  const [waiveInterest, setWaiveInterest] = useState(false);
  const [waivePenalty, setWaivePenalty] = useState(false);
  const [tab, setTab] = useState<LoanRepaymentBucket>("due");
  const blocked = !!busy;

  const pendingRollovers = useMemo(
    () => rolloverCandidates.filter((c) => c.status === "PENDING"),
    [rolloverCandidates],
  );

  const rows = useMemo<RepaymentRow[]>(() => {
    const meetingDate = meeting.meetingDate;
    const candidateByLoan = new Map(
      rolloverCandidates.map((candidate) => [candidate.loanId, candidate]),
    );
    const built = (roster?.members ?? []).flatMap((row) =>
      row.expectations.loans.active.map((loan) => {
        const status = loan.status ?? "ACTIVE";
        const dueDate = loanDueDate(loan) ?? undefined;
        return {
          key: collectionDraftKey(meeting.id, row.member.id, "LOAN_REPAYMENT", loan.id),
          memberId: row.member.id,
          memberName: row.member.name,
          membershipNumber: row.member.membershipNumber,
          loanId: loan.id,
          loanNumber: loan.loanNumber ?? loan.id.slice(0, 8),
          outstanding: Number(loan.totalOutstanding ?? loan.outstandingPrincipal ?? 0),
          status,
          applicationDate: loan.applicationDate,
          dueDate,
          rolloverCount: loan.meetingRollovers?.length ?? loan.currentRolloverMonth ?? 0,
          rolloverCandidate: candidateByLoan.get(loan.id),
          bucket: loanRepaymentBucket(loan, meetingDate),
        };
      }),
    );
    return built.sort(compareLoansForRepayment);
  }, [meeting.id, meeting.meetingDate, rolloverCandidates, roster]);

  const tabRows = rows.filter((row) => row.bucket === tab);
  const visibleRows = filterRows(tabRows, search);
  const dueRows = rows.filter((row) => row.bucket === "due");

  const draftFor = (row: RepaymentRow) =>
    collectionDraft[row.key] ?? {
      type: "LOAN_REPAYMENT",
      amount: String(row.outstanding),
      paymentMethod: "CASH",
      loanId: row.loanId,
    };
  const setDraft = (row: RepaymentRow, patch: Partial<CollectionDraft[string]>) =>
    setCollectionDraft((state) => ({ ...state, [row.key]: { ...draftFor(row), ...state[row.key], ...patch } }));

  const columns: Column<RepaymentRow>[] = [
    {
      key: "member",
      header: "Member",
      render: (r) => (
        <div className="min-w-32">
          <p className="font-bold text-sm lg:text-[0.9rem] text-gray-800">{r.memberName}</p>
          <button
            type="button"
            className="mt-1 line-clamp-1 text-left text-xs font-semibold text-gray-500 hover:underline hover:cursor-pointer"
            onClick={() => setDetailLoanId(r.loanId)}
          >
            {r.loanNumber}
          </button>
        </div>
      ),
    },
    {
      key: "applied",
      header: "Applied",
      render: (r) => <span className="whitespace-nowrap font-googleflex font-semibold">{formatLoanDate(r.applicationDate)}</span>,
    },
    {
      key: "due",
      header: "Due",
      render: (r) => (
        <div className="whitespace-nowrap font-googleflex">
          <p className={isLoanOverdue(r.dueDate, meeting.meetingDate) ? "font-semibold text-red-700" : "text-gray-800"}>
            {formatLoanDate(r.dueDate)}
          </p>
          <p className={`text-xs ${r.rolloverCount > 0 ? "font-semibold text-amber-700" : "text-ink-500"}`}>
            Rollovers: {r.rolloverCount}
          </p>
        </div>
      ),
    },
    {
      key: "outstanding",
      header: "Outstanding",
      render: (r) => <span className="whitespace-nowrap font-bold font-googleflex tracking-wide text-gray-800">{money(r.outstanding)}</span>,
    },
    {
      key: "status",
      header: "Status",
      render: (r) => (
        <StatusBadge
          status={r.status}
          variant={["OVERDUE", "DEFAULTED"].includes(r.status) ? "danger" : "success"}
        />
      ),
    },
    {
      key: "amount",
      header: "Amount",
      render: (r) => {
        const { amount } = draftFor(r);
        const over = Number(amount) > r.outstanding;
        const full = Number(amount) === r.outstanding;
        return (
          <div className="w-24">
            <AmountInput
              name={`${r.memberName}, ${r.loanNumber}`}
              value={amount}
              invalid={over}
              onChange={(next) => setDraft(r, { amount: next })}
            />
            {over ? <p className="mt-1 text-xs font-semibold text-red-600">More than is owed</p> : null}
            {!full && !over ? (
              <button
                type="button"
                className="mt-1 text-xs font-semibold text-secondary-600 hover:underline"
                onClick={() => setDraft(r, { amount: String(r.outstanding) })}
              >
                Pay in full
              </button>
            ) : null}
          </div>
        );
      },
    },
    {
      key: "mode",
      header: "Mode",
      render: (r) => (
        <PaymentModeSelect
          name={`${r.memberName}, ${r.loanNumber}`}
          value={draftFor(r).paymentMethod}
          onChange={(paymentMethod) => setDraft(r, { paymentMethod })}
        />
      ),
    },
    {
      key: "actions",
      header: "",
      render: (r) => {
        const amount = Number(draftFor(r).amount || 0);
        const candidate = r.rolloverCandidate;
        return (
          <div className="flex items-center justify-end gap-2">
            {candidate ? (
              <Button
                size="xs"
                rounded="full"
                variant="secondary2"
                icon={<FiRotateCcw size={13} />}
                disabled={blocked}
                onClick={() => setRolloverModal(candidate)}
              >
                {candidate.chargeKind === "LATE_CHARGE" ? "Default charge" : "Rollover"}
              </Button>
            ) : null}
            <Button
              size="xs"
              rounded="full"
              icon={<TbCheck  className="w-4 h-4" />}
              disabled={blocked || !(amount > 0) || amount > r.outstanding}
              onClick={() => onPost(r.memberId, r.loanId, amount)}
            >
              Post
            </Button>
            {candidate ? (
              <RowActionsMenu
                ariaLabel={`Override actions for ${r.memberName}`}
                items={[
                  {
                    key: "waive",
                    label: candidate.chargeKind === "LATE_CHARGE" ? "Waive interest / penalty" : "Waive rollover",
                    variant: "danger",
                    disabled: blocked,
                    onClick: () => {
                      setWaiveModal(candidate);
                      setWaiveReason("");
                      setWaiveInterest(false);
                      setWaivePenalty(false);
                    },
                  },
                ]}
              />
            ) : null}
          </div>
        );
      },
    },
  ];

  const rowClassName = (r: RepaymentRow) =>
    ["OVERDUE", "DEFAULTED"].includes(r.status) ? "bg-red-50" : "";

  return (
    <div className="space-y-4">
      <section className="overflow-hidden rounded-2xl border border-ink-200 bg-white">
        <dl className="flex flex-wrap divide-x divide-ink-100">
          <Stat label={`Due now (${dueRows.length})`} value={money(dueRows.reduce((sum, row) => sum + row.outstanding, 0))} />
          <Stat label="Repaid at this meeting" value={money(collectionTotalsFromMeeting(meeting).LOAN_REPAYMENT)} />
          <Stat label="Rollovers to decide" value={String(pendingRollovers.length)} warn={pendingRollovers.length > 0} />
        </dl>
        {pendingRollovers.length > 0 ? (
          <p className="border-t border-amber-200 bg-amber-50 px-5 py-2.5 text-xs font-medium text-amber-900">
            Post repayments first, then confirm or waive each rollover before moving on.
          </p>
        ) : null}
      </section>

      {rolloverLoading ? (
        <div className="space-y-2 rounded-xl border border-ink-200 bg-ink-50 p-4" role="status">
          <span className="sr-only">Checking due rollovers</span>
          <Skeleton className="h-4 w-56" />
          <Skeleton className="h-10 w-full" />
        </div>
      ) : null}
      {rolloverLoadError ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          <div>
            <p className="font-semibold">Rollover check could not be loaded</p>
            <p className="mt-1">{rolloverLoadError}. Repayments remain blocked until this check succeeds.</p>
          </div>
          <Button size="sm" variant="secondary" disabled={blocked} onClick={onRefreshRollovers}>
            Retry check
          </Button>
        </div>
      ) : null}

      {onReverseItem && onAdjustItem ? (
        <PostedItemsCorrectionPanel
          meeting={meeting}
          busy={busy}
          collectionTypes={["LOAN_REPAYMENT"]}
          onReverse={onReverseItem}
          onAdjust={onAdjustItem}
        />
      ) : null}
      <LoanDetailModal
        loanId={detailLoanId}
        open={Boolean(detailLoanId)}
        onClose={() => setDetailLoanId(null)}
      />

      <SegmentedTabs<LoanRepaymentBucket>
        tabs={[
          { value: "due", label: "Repayments due", count: dueRows.length },
          { value: "advance", label: "Other active loans", count: rows.length - dueRows.length },
        ]}
        value={tab}
        onChange={setTab}
        variant="line"
        compact
        aria-label="Loans"
      />

      <DataTable
        key={tab}
        columns={columns}
        rows={visibleRows}
        getRowKey={(r) => r.loanId}
        getRowClassName={rowClassName}
        showAutoNumber
        search
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search member or loan"
        emptyTitle={tabRows.length ? "No matching loans" : tab === "due" ? "No loans due now" : "No other active loans"}
        emptyMessage={
          tabRows.length
            ? "Try a different search."
            : tab === "due"
              ? "No active loan is overdue or due within two days of this meeting."
              : "Every active loan is due now."
        }
        clientPagination={false}
      />

      <CenteredDialog
        open={Boolean(rolloverModal)}
        title={rolloverModal?.chargeKind === "LATE_CHARGE" ? "Confirm default-period charge" : "Confirm loan rollover"}
        description="The server will recalculate interest from the balance remaining after today's repayment."
        confirmLabel="Confirm rollover"
        confirmDisabled={blocked || !rolloverModal}
        loading={busy === `rollover-confirm-${rolloverModal?.loanId}`}
        loadingText="Confirming..."
        onConfirm={() => {
          if (!rolloverModal) return;
          onConfirmRollover(
            rolloverModal.loanId,
            rolloverModal.periodNumber,
          );
          setRolloverModal(null);
        }}
        onClose={() => setRolloverModal(null)}
      >
        {rolloverModal ? (
          <div className="space-y-3 text-sm">
            <p><span className="font-semibold">Loan:</span> {rolloverModal.loanNumber} — {rolloverModal.memberName}</p>
            <p><span className="font-semibold">Applied:</span> {formatLoanDate(rolloverModal.applicationDate)} · Disbursed {formatLoanDate(rolloverModal.disbursedAt)}</p>
            <p><span className="font-semibold">Period:</span> {rolloverModal.periodNumber} · Due {formatLoanDate(rolloverModal.dueDate)}</p>
            <p><span className="font-semibold">Current outstanding:</span> {money(rolloverModal.outstandingBalance)} · {rolloverModal.rolloverCount} prior rollover(s)</p>
            <p>
              <span className="font-semibold">
                {rolloverModal.chargeKind === "LATE_CHARGE" ? "Calculated 10% interest + 20% penalty (30% total):" : "Calculated rollover interest:"}
              </span>{' '}
              {money(rolloverModal.proposedAmount)}
            </p>
            {rolloverModal.chargeKind === 'LATE_CHARGE' ? <div className="grid gap-2 rounded-lg bg-ink-50 p-3 sm:grid-cols-2"><p>{rolloverModal.interestRate ?? 10}% interest: <strong>{money(rolloverModal.interestAmount ?? 0)}</strong></p><p>{rolloverModal.penaltyRate ?? 20}% penalty: <strong>{money(rolloverModal.penaltyAmount ?? 0)}</strong></p></div> : null}
            <p className="text-xs text-ink-500">
              This preview is refreshed after repayments. The final amount is recalculated and locked by the server when you confirm.
            </p>
          </div>
        ) : null}
      </CenteredDialog>

      <CenteredDialog
        open={Boolean(waiveModal)}
        title={waiveModal?.chargeKind === 'LATE_CHARGE' ? 'Interest and penalty waiver' : 'Waive loan rollover'}
        description="Record the charges members agreed to waive and the reason for their decision."
        confirmLabel="Record waiver"
        tone="danger"
        confirmDisabled={blocked || !waiveModal || waiveReason.trim().length < 3 || (waiveModal.chargeKind === 'LATE_CHARGE' && !waiveInterest && !waivePenalty)}
        loading={busy === `rollover-waive-${waiveModal?.loanId}`}
        loadingText="Recording..."
        onConfirm={() => {
          if (!waiveModal) return;
          onWaiveRollover(waiveModal.loanId, waiveModal.periodNumber, waiveReason.trim(), waiveModal.chargeKind === 'LATE_CHARGE' ? waiveInterest && waivePenalty ? 'BOTH' : waiveInterest ? 'INTEREST' : 'PENALTY' : 'INTEREST');
          setWaiveModal(null);
        }}
        onClose={() => setWaiveModal(null)}
      >
        {waiveModal ? (
          <div className="space-y-3 text-sm">
            <p><span className="font-semibold">Loan:</span> {waiveModal.loanNumber} — {waiveModal.memberName}</p>
            {waiveModal.chargeKind === 'LATE_CHARGE' ? <div className="space-y-3 rounded-xl border border-ink-200 p-4">
              <label className="flex items-center gap-3"><input type="checkbox" checked={waiveInterest} onChange={e => setWaiveInterest(e.target.checked)} />Waive {waiveModal.interestRate ?? 10}% interest — {money(waiveModal.interestAmount ?? 0)}</label>
              <label className="flex items-center gap-3"><input type="checkbox" checked={waivePenalty} onChange={e => setWaivePenalty(e.target.checked)} />Waive {waiveModal.penaltyRate ?? 20}% penalty — {money(waiveModal.penaltyAmount ?? 0)}</label>
              <p className="border-t border-ink-100 pt-3 font-semibold">Charge remaining: {money((waiveInterest ? 0 : waiveModal.interestAmount ?? 0) + (waivePenalty ? 0 : waiveModal.penaltyAmount ?? 0))}</p>
              <p className="text-xs text-ink-500">Only selected components are waived. The remaining charge is confirmed for this period.</p>
            </div> : null}
            <Textarea
              label="Waiver reason"
              aria-label="Waiver reason"
              required
              rows={3}
              value={waiveReason}
              onChange={(event) => setWaiveReason(event.target.value)}
            />
          </div>
        ) : null}
      </CenteredDialog>
    </div>
  );
}
