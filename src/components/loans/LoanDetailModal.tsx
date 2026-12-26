import { useCallback, useEffect, useMemo, useState } from 'react';
import { TbChevronDown, TbDownload, TbShieldCheck, TbTool } from 'react-icons/tb';
import clsx from 'clsx';
import { CentreModal } from '@/components/ui/CentreModal';
import { Button } from '@/components/ui/Button';
import { StatusBadge, toneToStatusVariant } from '@/components/ui/StatusBadge';
import { DataTable, type Column } from '@/components/ui/DataTable';
import { FactList, FigureStrip, Panel, type Fact } from '@/components/ui/Panel';
import { ReasonDialog } from '@/components/ui/ReasonDialog';
import { DetailPageSkeleton } from '@/components/ui/Skeleton';
import { SegmentedTabs } from '@/components/ui/SegmentedTabs';
import { loanApi } from '@/services/loanApi';
import { useUiStore } from '@/store/uiStore';
import { useAuthStore } from '@/store/auth';
import { getApiError } from '@/pages/admin/shared/adminFormatters';
import type {
  Loan,
  LoanInterestCharge,
  LoanIntegrityResult,
  LoanMeetingRollover,
  LoanRepayment,
  LoanStatement,
} from '@/types/loan';
import { loanDueDate } from '@/lib/loanDates';
import { formatDate } from '@/components/members/memberUi';

function money(n: number | string | undefined) {
  return `KES ${Number(n ?? 0).toLocaleString('en-KE', { maximumFractionDigits: 2 })}`;
}

type BadgeTone = 'success' | 'warning' | 'danger' | 'neutral';

function loanTone(status: string): BadgeTone {
  if (['OVERDUE', 'DEFAULTED', 'RECOVERY', 'WRITTEN_OFF', 'REJECTED'].includes(status)) return 'danger';
  if (
    [
      'IN_ROLLOVER',
      'DRAFT',
      'SUBMITTED',
      'UNDER_REVIEW',
      'PENDING_MEETING_APPROVAL',
      'APPROVED',
      'AGREEMENT_PENDING',
      'READY_FOR_DISBURSEMENT',
    ].includes(status)
  )
    return 'warning';
  if (status === 'CLOSED') return 'neutral';
  return 'success';
}

const barColour: Record<BadgeTone, string> = {
  success: 'bg-primary-600',
  warning: 'bg-amber-500',
  danger: 'bg-red-600',
  neutral: 'bg-slate-500',
};

function duePresentation(status: string, dueIso: string | undefined) {
  if (status === 'CLOSED') return { label: 'Closed', value: null as string | null, overdue: false };
  if (status === 'WRITTEN_OFF') return { label: 'Written off', value: null, overdue: false };
  if (['REJECTED', 'CANCELLED'].includes(status)) return null;
  if (!dueIso) return { label: 'Due date', value: 'Not set', overdue: false };
  const overdue = ['OVERDUE', 'DEFAULTED', 'RECOVERY'].includes(status) || new Date(dueIso).getTime() < Date.now();
  return {
    label: overdue ? 'Overdue since' : 'Next due',
    value: formatDate(dueIso),
    overdue,
  };
}

type InterestPeriodRow = {
  id: string;
  periodNumber: number;
  charges: LoanInterestCharge[];
  rollovers: LoanMeetingRollover[];
};

function buildPeriodRows(charges: LoanInterestCharge[], rollovers: LoanMeetingRollover[]): InterestPeriodRow[] {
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

function rolloverTone(status: LoanMeetingRollover['status']): BadgeTone {
  if (status === 'CONFIRMED') return 'warning';
  if (status === 'WAIVED') return 'neutral';
  return 'danger';
}

function periodInterest(row: InterestPeriodRow) {
  return row.charges.reduce((sum, charge) => sum + Number(charge.interestAmount), 0);
}

function periodDate(row: InterestPeriodRow) {
  const dated = row.charges[0]?.chargeDate ?? row.rollovers[0]?.confirmedAt ?? row.rollovers[0]?.meeting?.meetingDate;
  return dated ? formatDate(dated) : '—';
}

type DetailTab = 'overview' | 'periods' | 'repayments';

type Props = {
  loanId: string | null;
  open: boolean;
  onClose: () => void;
  /** Set above 200 when the loan is opened from another dialog. */
  layer?: number;
};

export function LoanDetailModal({ loanId, open, onClose, layer = 200 }: Props) {
  const [loan, setLoan] = useState<Loan | null>(null);
  const [statement, setStatement] = useState<LoanStatement | null>(null);
  const [tab, setTab] = useState<DetailTab>('overview');
  const [selectedPeriodId, setSelectedPeriodId] = useState<string | null>(null);
  const [loadError, setLoadError] = useState('');
  const [waiving, setWaiving] = useState<LoanInterestCharge | null>(null);
  const [savingWaiver, setSavingWaiver] = useState(false);
  const [integrity, setIntegrity] = useState<LoanIntegrityResult | null>(null);
  const [auditingIntegrity, setAuditingIntegrity] = useState(false);
  const [repairingIntegrity, setRepairingIntegrity] = useState(false);
  const [repairConfirmOpen, setRepairConfirmOpen] = useState(false);
  const toastSuccess = useUiStore((state) => state.toastSuccess);
  const toastError = useUiStore((state) => state.toastError);
  const user = useAuthStore((state) => state.user);
  const canRepairIntegrity = Boolean(
    user?.roles.includes('SystemAdmin')
      || user?.permissions.includes('officialsPortal.loans.postRepayment'),
  );

  const reload = useCallback(async (id: string) => {
    const detail = await loanApi.get(id);
    setLoan(detail.loan);
    setStatement(detail.statement);
  }, []);

  useEffect(() => {
    if (!open || !loanId) {
      return;
    }
    let cancelled = false;
    setTab('overview');
    setLoadError('');
    setLoan(null);
    setStatement(null);
    setIntegrity(null);
    setSelectedPeriodId(null);
    loanApi
      .get(loanId)
      .then((detail) => {
        if (cancelled) return;
        setLoan(detail.loan);
        setStatement(detail.statement);
      })
      .catch((error) => {
        if (!cancelled) setLoadError(getApiError(error));
      });
    return () => {
      cancelled = true;
    };
  }, [open, loanId]);

  const handleIntegrityAudit = async () => {
    if (!loan) return;
    setAuditingIntegrity(true);
    try {
      const result = await loanApi.auditIntegrity(loan.id);
      setIntegrity(result);
      if (result.healthy) {
        toastSuccess('No problems found', `${loan.loanNumber} agrees with its records.`);
      }
    } catch (error) {
      toastError('The check could not be run', getApiError(error));
    } finally {
      setAuditingIntegrity(false);
    }
  };

  const handleIntegrityRepair = async (reason: string) => {
    if (!loan || !reason.trim()) return;
    setRepairingIntegrity(true);
    try {
      const result = await loanApi.repairIntegrity(loan.id, reason.trim());
      setIntegrity(result.after);
      await reload(loan.id);
      setRepairConfirmOpen(false);
      toastSuccess(
        'Loan record corrected',
        result.repairedCodes.length
          ? `${result.repairedCodes.length} ${result.repairedCodes.length === 1 ? 'difference' : 'differences'} corrected.`
          : 'Nothing was left to correct.',
      );
    } catch (error) {
      toastError('The loan could not be corrected', getApiError(error));
    } finally {
      setRepairingIntegrity(false);
    }
  };

  const waiveCharge = async (reason: string) => {
    if (!loan || !waiving) return;
    setSavingWaiver(true);
    try {
      await loanApi.waiveInterestCharge(loan.id, waiving.id, reason);
      setWaiving(null);
      toastSuccess('Interest waived', `Period ${waiving.periodNumber}, ${loan.loanNumber}`);
      await reload(loan.id);
    } catch (error) {
      toastError('Interest could not be waived', getApiError(error));
    } finally {
      setSavingWaiver(false);
    }
  };

  const repayments = (loan?.repayments ?? []).filter((row) => !row.reversedAt);
  const reversedCount = (loan?.repayments ?? []).filter((row) => row.reversedAt).length;
  const interestCharges = useMemo(() => loan?.interestCharges ?? [], [loan?.interestCharges]);
  const rollovers = useMemo(() => loan?.meetingRollovers ?? [], [loan?.meetingRollovers]);
  const periodRows = useMemo(
    () => buildPeriodRows(interestCharges, rollovers),
    [interestCharges, rollovers],
  );
  const accumulatedRolloverInterest = interestCharges
    .filter((charge) => charge.periodNumber >= 2 && !charge.waivedAt)
    .reduce((sum, charge) => sum + Number(charge.interestAmount), 0);
  const dueDate = loan ? loanDueDate(loan) : undefined;
  const loading = Boolean(open && loanId && !loadError && loan?.id !== loanId);

  const tone = loan ? loanTone(loan.status) : 'neutral';
  const due = loan ? duePresentation(loan.status, dueDate) : null;
  const disbursed = Number(statement?.disbursed ?? 0);
  const interest = Number(statement?.totalInterest ?? 0);
  const penalties = Number(statement?.totalPenalties ?? 0);
  const repaid = Number(statement?.totalRepaid ?? 0);
  const outstanding = Number(statement?.outstanding ?? loan?.totalOutstanding ?? loan?.outstandingPrincipal ?? 0);
  const principal = Number(loan?.outstandingPrincipal ?? 0);
  const obligation = disbursed + interest + penalties;
  const progress = obligation > 0 ? Math.max(0, Math.min(100, Math.round((repaid / obligation) * 100))) : 0;
  const showPrincipalSplit = Math.abs(principal - outstanding) > 0.5 && principal > 0;
  const hasDisbursement = Boolean(loan?.disbursedAt);

  const terms: Fact[] = loan
    ? [
        { label: 'Interest rate', value: `${loan.interestRate}% a month` },
        { label: 'Requested', value: money(loan.requestedAmount) },
        { label: 'Approved', value: loan.approvedAmount != null ? money(loan.approvedAmount) : 'Not yet' },
        { label: 'Applied', value: formatDate(loan.applicationDate) },
        { label: 'Paid out', value: loan.disbursedAt ? formatDate(loan.disbursedAt) : 'Not yet' },
        ...(loan.closedAt ? [{ label: 'Closed', value: formatDate(loan.closedAt) }] : []),
        ...(loan.purpose
          ? [{ label: 'Purpose', value: <span className="font-normal text-ink-800">{loan.purpose}</span>, wide: true }]
          : []),
      ]
    : [];

  const repaymentColumns: Column<LoanRepayment>[] = [
    {
      key: 'date',
      header: 'Date',
      cellClassName: 'whitespace-nowrap',
      render: (row) => formatDate(row.paymentDate),
    },
    {
      key: 'amount',
      header: 'Amount',
      cellClassName: 'whitespace-nowrap',
      render: (row) => <span className="font-semibold">{money(row.amount)}</span>,
    },
    {
      key: 'principal',
      header: 'Principal',
      cellClassName: 'whitespace-nowrap',
      render: (row) => money(row.principalPaid),
    },
    {
      key: 'interest',
      header: 'Interest',
      cellClassName: 'whitespace-nowrap',
      render: (row) => money(row.interestPaid),
    },
    {
      key: 'penalty',
      header: 'Penalty',
      cellClassName: 'whitespace-nowrap',
      render: (row) => money(row.penaltyPaid),
    },
    {
      key: 'method',
      header: 'Method',
      render: (row) => (
        <div>
          <p>{row.paymentMethod}</p>
          {row.paymentReference ? <p className="text-xs text-ink-500">{row.paymentReference}</p> : null}
        </div>
      ),
    },
  ];

  return (
    <>
      <CentreModal
        open={open}
        title={loan ? `Loan ${loan.loanNumber}` : 'Loan details'}
        subtitle={loan?.member ? `${loan.member.name}, ${loan.member.membershipNumber}` : undefined}
        onClose={onClose}
        variant="soft"
        size="xl"
        layer={layer}
        footer={
          loan && statement && !loading ? (
            <>
              <Button
                variant="ghost"
                rounded="full"
                icon={<TbShieldCheck className="h-4 w-4" />}
                isLoading={auditingIntegrity}
                onClick={() => void handleIntegrityAudit()}
              >
                Check records
              </Button>
              <Button
                variant="secondary"
                rounded="full"
                icon={<TbDownload className="h-4 w-4" />}
                onClick={() =>
                  void Promise.resolve(
                    loanApi.downloadStatement(loan.id, `statement-${loan.loanNumber}.pdf`),
                  ).catch((error) => toastError('Statement could not be downloaded', getApiError(error)))
                }
              >
                Statement
              </Button>
            </>
          ) : undefined
        }
      >
        {loading ? (
          <DetailPageSkeleton />
        ) : loan && statement ? (
          <div className="space-y-5">
            <section>
              <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2.5">
                    <p className="text-sm text-ink-500">Balance to pay</p>
                    <StatusBadge status={loan.status} variant={toneToStatusVariant(tone)} />
                  </div>
                  <p className="mt-1 text-2xl font-bold tabular-nums tracking-tight text-ink-900 sm:text-3xl">
                    {money(outstanding)}
                  </p>
                  {showPrincipalSplit ? (
                    <p className="mt-1 text-xs text-ink-500">
                      {money(principal)} principal, the rest is interest and penalties
                    </p>
                  ) : null}
                </div>
                {due ? (
                  <div className="sm:text-right">
                    <p className="text-sm text-ink-500">{due.label}</p>
                    <p className={clsx('mt-0.5 text-base font-bold', due.overdue ? 'text-red-700' : 'text-ink-900')}>
                      {due.value ?? formatDate(loan.closedAt)}
                    </p>
                  </div>
                ) : null}
              </div>

              {hasDisbursement ? (
                <div className="mt-4">
                  <div
                    className="h-2 overflow-hidden rounded-full bg-ink-100"
                    role="progressbar"
                    aria-valuenow={progress}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label="Repayment progress"
                  >
                    <div
                      className={clsx('h-full rounded-full', barColour[tone])}
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                  <p className="mt-2 text-xs text-ink-600">
                    {progress}% paid: {money(repaid)} of {money(obligation)}
                  </p>
                </div>
              ) : null}
            </section>

            <FigureStrip
              figures={[
                { label: 'Paid out', value: money(disbursed) },
                { label: 'Interest', value: money(interest) },
                { label: 'Penalties', value: money(penalties), tone: penalties > 0 ? 'danger' : 'default' },
                { label: 'Repaid', value: money(repaid), tone: repaid > 0 ? 'positive' : 'default' },
              ]}
            />

            {integrity ? (
              <IntegrityReport
                integrity={integrity}
                canRepair={canRepairIntegrity}
                repairing={repairingIntegrity}
                onRepair={() => setRepairConfirmOpen(true)}
              />
            ) : null}

            <SegmentedTabs<DetailTab>
              aria-label="Loan record"
              value={tab}
              onChange={setTab}
              tabs={[
                { value: 'overview', label: 'Terms' },
                { value: 'periods', label: 'Interest & rollovers', count: periodRows.length },
                { value: 'repayments', label: 'Repayments', count: repayments.length },
              ]}
            />

            {tab === 'overview' ? (
              <Panel>
                <FactList columns={3} facts={terms} />
              </Panel>
            ) : null}

            {tab === 'periods' ? (
              periodRows.length ? (
                <div className="space-y-3">
                  {accumulatedRolloverInterest > 0 ? (
                    <p className="text-sm text-ink-600">
                      Interest charged after the first period:{' '}
                      <span className="font-semibold text-ink-900">{money(accumulatedRolloverInterest)}</span>
                    </p>
                  ) : null}
                  <Panel bodyClassName="divide-y divide-ink-100">
                    {periodRows.map((row) => (
                      <PeriodItem
                        key={row.id}
                        row={row}
                        open={selectedPeriodId === row.id}
                        onToggle={() =>
                          setSelectedPeriodId((current) => (current === row.id ? null : row.id))
                        }
                        onWaive={setWaiving}
                      />
                    ))}
                  </Panel>
                </div>
              ) : (
                <Panel>
                  <p className="py-6 text-center text-sm text-ink-500">No interest has been charged yet.</p>
                </Panel>
              )
            ) : null}

            {tab === 'repayments' ? (
              <div className="space-y-2">
                <DataTable
                  columns={repaymentColumns}
                  rows={repayments}
                  getRowKey={(row) => row.id}
                  showAutoNumber
                  clientPagination={false}
                  emptyTitle="No repayments"
                  emptyMessage="Repayments will be listed here once recorded."
                />
                {reversedCount > 0 ? (
                  <p className="text-xs text-ink-500">
                    {reversedCount} reversed {reversedCount === 1 ? 'payment is' : 'payments are'} not shown.
                  </p>
                ) : null}
              </div>
            ) : null}
          </div>
        ) : (
          <p role="alert" className="py-10 text-center text-sm text-red-700">
            {loadError || 'Loan details could not be loaded.'}
          </p>
        )}
      </CentreModal>

      <ReasonDialog
        open={open && Boolean(waiving)}
        title="Waive interest"
        description={
          waiving ? (
            <>
              {money(waiving.interestAmount)} charged for period {waiving.periodNumber} will be removed from the loan.
            </>
          ) : null
        }
        confirmLabel="Waive interest"
        loading={savingWaiver}
        onClose={() => setWaiving(null)}
        onConfirm={(reason) => void waiveCharge(reason)}
      />
      <ReasonDialog
        open={open && repairConfirmOpen}
        title="Correct this loan record"
        description="Updates the outstanding principal, period count, status and next due date. Interest, repayments and rollover decisions stay as they are."
        confirmLabel="Correct record"
        loading={repairingIntegrity}
        onClose={() => setRepairConfirmOpen(false)}
        onConfirm={(reason) => void handleIntegrityRepair(reason)}
      />
    </>
  );
}

function IntegrityReport({
  integrity,
  canRepair,
  repairing,
  onRepair,
}: {
  integrity: LoanIntegrityResult;
  canRepair: boolean;
  repairing: boolean;
  onRepair: () => void;
}) {
  const repairable = integrity.issues.some((issue) => issue.repairable);
  const manual = integrity.issues.some((issue) => !issue.repairable);
  return (
    <Panel
      title={integrity.healthy ? 'Records agree' : 'Differences found'}
      description={`Checked ${new Date(integrity.generatedAt).toLocaleString('en-KE')}`}
      action={
        !integrity.healthy && repairable && canRepair ? (
          <Button
            size="sm"
            rounded="full"
            variant="secondary"
            icon={<TbTool className="h-4 w-4" />}
            disabled={repairing}
            onClick={onRepair}
          >
            Correct record
          </Button>
        ) : null
      }
    >
      {integrity.healthy ? (
        <p className="text-sm text-ink-600">No differences between this loan and its records.</p>
      ) : (
        <>
          <ul className="divide-y divide-ink-100">
            {integrity.issues.map((issue, index) => (
              <li key={`${issue.code}-${index}`} className="flex flex-wrap items-start justify-between gap-2 py-3 first:pt-0">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-ink-900">{issue.message}</p>
                  {issue.expected !== undefined || issue.actual !== undefined ? (
                    <p className="mt-0.5 text-xs text-ink-500">
                      Expected {String(issue.expected ?? '—')}, recorded {String(issue.actual ?? '—')}
                    </p>
                  ) : null}
                </div>
                <StatusBadge variant={issue.repairable ? 'info' : issue.severity === 'ERROR' ? 'danger' : 'warning'}>
                  {issue.repairable ? 'Can be corrected' : 'Needs review'}
                </StatusBadge>
              </li>
            ))}
          </ul>
          {manual ? (
            <p className="mt-1 text-xs text-ink-600">
              Journals, repayments and rollover decisions marked for review must be corrected by an official.
            </p>
          ) : null}
        </>
      )}
    </Panel>
  );
}

function PeriodItem({
  row,
  open,
  onToggle,
  onWaive,
}: {
  row: InterestPeriodRow;
  open: boolean;
  onToggle: () => void;
  onWaive: (charge: LoanInterestCharge) => void;
}) {
  const panelId = `loan-period-${row.id}`;
  const waived = row.charges.length > 0 && row.charges.every((charge) => charge.waivedAt);
  const latest = row.rollovers[row.rollovers.length - 1];
  return (
    <div>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={onToggle}
        className="flex w-full items-center gap-4 px-4 py-3.5 text-left transition hover:bg-ink-50 focus:outline-none focus-visible:bg-ink-50 sm:px-5"
      >
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold text-ink-900">Period {row.periodNumber}</span>
          <span className="block text-xs text-ink-500">{periodDate(row)}</span>
        </span>
        {waived ? (
          <StatusBadge variant="default">Waived</StatusBadge>
        ) : latest ? (
          <StatusBadge status={latest.status} variant={toneToStatusVariant(rolloverTone(latest.status))}>
            {latest.status === 'CONFIRMED' ? 'Rolled over' : latest.status === 'WAIVED' ? 'Rollover waived' : 'Rollover reversed'}
          </StatusBadge>
        ) : null}
        <span
          className={clsx(
            'shrink-0 text-right text-sm font-semibold tabular-nums',
            waived ? 'text-ink-500 line-through' : 'text-ink-900',
          )}
        >
          {row.charges.length ? money(periodInterest(row)) : '—'}
        </span>
        <TbChevronDown
          aria-hidden
          className={clsx('h-4 w-4 shrink-0 text-ink-500 transition-transform', open && 'rotate-180')}
        />
      </button>
      {open ? (
        <div id={panelId} className="grid gap-6 bg-ink-50 px-4 py-4 sm:px-5 lg:grid-cols-2">
          <div>
            <h4 className="text-xs font-semibold text-ink-600">Interest</h4>
            {row.charges.length ? (
              row.charges.map((charge) => (
                <div key={charge.id} className="mt-2 space-y-1 text-sm text-ink-800">
                  <p>
                    {money(charge.interestAmount)} on {money(charge.principalBalance)}, charged{' '}
                    {formatDate(charge.chargeDate)}
                  </p>
                  {Number(charge.compoundedInterest) > 0 &&
                  Math.abs(Number(charge.compoundedInterest) - Number(charge.interestAmount)) > 0.5 ? (
                    <p className="text-xs text-ink-600">Compounded {money(charge.compoundedInterest)}</p>
                  ) : null}
                  {charge.waivedAt ? (
                    <p className="text-xs text-ink-600">
                      Waived {formatDate(charge.waivedAt)}
                      {charge.waiverReason ? `: ${charge.waiverReason}` : ''}
                    </p>
                  ) : charge.periodNumber >= 2 ? (
                    <Button
                      size="xs"
                      rounded="full"
                      variant="secondary"
                      className="mt-1.5"
                      onClick={() => onWaive(charge)}
                    >
                      Waive interest
                    </Button>
                  ) : (
                    <p className="text-xs text-ink-600">Interest for the first period cannot be waived.</p>
                  )}
                </div>
              ))
            ) : (
              <p className="mt-2 text-sm text-ink-600">No interest was charged.</p>
            )}
          </div>
          <div>
            <h4 className="text-xs font-semibold text-ink-600">Rollover</h4>
            {row.rollovers.length ? (
              row.rollovers.map((rollover) => {
                const waivedAmounts = [
                  rollover.chargeDecision?.waiveInterest
                    ? `interest ${money(rollover.chargeDecision.interestAmount)}`
                    : null,
                  rollover.chargeDecision?.waivePenalty
                    ? `penalty ${money(rollover.chargeDecision.penaltyAmount)}`
                    : null,
                ].filter(Boolean);
                const reason = rollover.waiverReason ?? rollover.chargeDecision?.reason;
                return (
                  <div key={rollover.id} className="mt-2 space-y-1 text-sm text-ink-800">
                    <p>
                      {money(rollover.status === 'WAIVED' ? 0 : (rollover.confirmedAmount ?? rollover.proposedAmount))}{' '}
                      added, {money(rollover.proposedAmount)} proposed
                    </p>
                    <p className="text-xs text-ink-600">
                      {[
                        rollover.meeting?.meetingNumber,
                        rollover.confirmedAt
                          ? `Decided ${formatDate(rollover.confirmedAt)}`
                          : formatDate(rollover.meeting?.meetingDate),
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                    {waivedAmounts.length ? (
                      <p className="text-xs text-ink-600">Waived: {waivedAmounts.join(', ')}</p>
                    ) : null}
                    {reason ? <p className="text-xs text-ink-600">{reason}</p> : null}
                  </div>
                );
              })
            ) : (
              <p className="mt-2 text-sm text-ink-600">Not rolled over.</p>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
