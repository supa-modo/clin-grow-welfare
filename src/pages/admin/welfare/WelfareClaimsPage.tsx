import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { TbListDetails, TbPlus, TbRefresh } from 'react-icons/tb';
import { Button } from '@/components/ui/Button';
import { CenteredDialog } from '@/components/ui/CenteredDialog';
import { CentreModal } from '@/components/ui/CentreModal';
import DataTable, { type Column } from '@/components/ui/DataTable';
import Input from '@/components/ui/Input';
import type { MultiFilterSection, MultiFilterValue } from '@/components/ui/MultiFilterDropdown';
import { PageHeader } from '@/components/ui/PageHeader';
import { FigureStrip, Statement } from '@/components/ui/Panel';
import { ReasonDialog } from '@/components/ui/ReasonDialog';
import { RowActionsMenu } from '@/components/ui/RowActionsMenu';
import { SegmentedTabs } from '@/components/ui/SegmentedTabs';
import { formatStatusLabel, StatusBadge, toneToStatusVariant } from '@/components/ui/StatusBadge';
import { AdminPageLayout } from '@/layouts/AdminPageLayout';
import { canApproveClaim, canPayClaim, canRejectClaim, getApiError, money, tone } from '@/pages/admin/shared/adminFormatters';
import { StateBlock, useLoad } from '@/pages/admin/shared/adminUi';
import { api } from '@/services/api';
import { useAuthStore } from '@/store/auth';
import { useUiStore } from '@/store/uiStore';
import { WelfareExpensesPanel } from './WelfareExpensesPanel';

type WelfareTab = 'claims' | 'expenses';

type ClaimType = {
  id: string;
  name: string;
  maxAmount?: number;
  approvalLevel?: string;
};

type WelfareClaim = {
  id: string;
  claimNumber: string;
  member?: { name: string; membershipNumber?: string };
  claimType?: { name: string };
  amountRequested: number;
  amountApproved?: number | null;
  status: string;
  reason?: string | null;
  createdAt?: string;
};

const claimFilterSections: MultiFilterSection[] = [
  {
    id: 'status',
    title: 'Claim status',
    options: ['SUBMITTED', 'UNDER_REVIEW', 'APPROVED', 'PAYMENT_PENDING', 'PAID', 'REJECTED'].map((status) => ({
      value: status,
      label: formatStatusLabel(status),
    })),
  },
  {
    id: 'stage',
    title: 'Stage',
    options: [
      { value: 'ACTIONABLE', label: 'Needs action' },
      { value: 'COMPLETED', label: 'Completed' },
    ],
  },
];

export function WelfarePage() {
  const toastSuccess = useUiStore((s) => s.toastSuccess);
  const toastError = useUiStore((s) => s.toastError);
  const { data, loading, error, reload } = useLoad(async () => {
    const [claims, types] = await Promise.all([
      api.get('/welfare', { params: { page: 1, pageSize: 50 } }),
      api.get('/welfare/types'),
    ]);
    return { claims: (claims.data.data ?? []) as WelfareClaim[], types: (types.data.types ?? []) as ClaimType[] };
  }, []);
  const permissions = useAuthStore((s) => s.user?.permissions ?? []);
  const mayApprove = permissions.includes('officialsPortal.welfareClaims.approve');
  const mayPay = permissions.includes('officialsPortal.welfareClaims.pay');
  const [searchParams, setSearchParams] = useSearchParams();
  const tab: WelfareTab = searchParams.get('tab') === 'expenses' ? 'expenses' : 'claims';
  const [busy, setBusy] = useState(false);
  const [action, setAction] = useState<{ kind: 'approve' | 'pay' | 'reject'; claim: WelfareClaim } | null>(null);
  const [approvedAmount, setApprovedAmount] = useState('');
  const [limitsOpen, setLimitsOpen] = useState(false);
  const [addExpenseOpen, setAddExpenseOpen] = useState(false);
  const [expenseRefresh, setExpenseRefresh] = useState(0);
  const [search, setSearch] = useState('');
  const [filterValue, setFilterValue] = useState<MultiFilterValue>({ status: [], stage: [] });

  const act = async (body?: Record<string, unknown>) => {
    if (!action) return;
    setBusy(true);
    try {
      await api.post(`/welfare/${action.claim.id}/${action.kind}`, body);
      toastSuccess(
        action.kind === 'approve' ? 'Claim approved' : action.kind === 'pay' ? 'Claim paid' : 'Claim rejected',
        action.claim.claimNumber,
      );
      setAction(null);
      await reload({ silent: true });
    } catch (err) {
      toastError('Claim could not be updated', getApiError(err));
    } finally {
      setBusy(false);
    }
  };

  const filteredClaims = useMemo(() => {
    const term = search.trim().toLowerCase();
    const status = String(filterValue.status?.[0] ?? '');
    const stage = String(filterValue.stage?.[0] ?? '');
    return (data?.claims ?? []).filter((claim) => {
      if (status && claim.status !== status) return false;
      if (stage === 'ACTIONABLE' && !canApproveClaim(claim.status) && !canPayClaim(claim.status)) return false;
      if (stage === 'COMPLETED' && !['PAID', 'REJECTED'].includes(claim.status)) return false;
      if (!term) return true;
      return [
        claim.claimNumber,
        claim.member?.name,
        claim.member?.membershipNumber,
        claim.claimType?.name,
        claim.status,
      ].some((value) => String(value ?? '').toLowerCase().includes(term));
    });
  }, [data?.claims, filterValue.stage, filterValue.status, search]);

  const stats = useMemo(() => {
    const claims = data?.claims ?? [];
    const sum = (rows: WelfareClaim[]) =>
      rows.reduce((total, claim) => total + Number(claim.amountApproved ?? claim.amountRequested), 0);
    const review = claims.filter((claim) => canApproveClaim(claim.status));
    const payment = claims.filter((claim) => canPayClaim(claim.status));
    const paid = claims.filter((claim) => claim.status === 'PAID');
    return { review, payment, paid, reviewTotal: sum(review), paymentTotal: sum(payment), paidTotal: sum(paid) };
  }, [data?.claims]);

  const claimCount = (count: number) => `${count} ${count === 1 ? 'claim' : 'claims'}`;

  const columns: Column<WelfareClaim>[] = [
    {
      key: 'member',
      header: 'Member',
      render: (claim) => (
        <div className="min-w-32">
          <p className="font-semibold text-ink-900">{claim.member?.name ?? 'Unknown member'}</p>
          <p className="text-xs text-ink-500">{claim.member?.membershipNumber}</p>
          <p className="text-xs font-semibold tabular-nums text-ink-900 sm:hidden">
            {money(claim.amountApproved ?? claim.amountRequested)}
          </p>
        </div>
      ),
    },
    {
      key: 'claim',
      header: 'Claim',
      render: (claim) => (
        <div className="min-w-28">
          <p className="text-ink-900">{claim.claimType?.name ?? 'Welfare claim'}</p>
          <p className="text-xs text-ink-500">{claim.claimNumber}</p>
        </div>
      ),
    },
    { key: 'status', header: 'Status', render: (claim) => <StatusBadge status={claim.status} variant={toneToStatusVariant(tone(claim.status))} /> },
    {
      key: 'requested',
      header: 'Requested',
      headerClassName: 'text-right',
      cellClassName: 'whitespace-nowrap text-right',
      render: (claim) => <span className="tabular-nums">{money(claim.amountRequested)}</span>,
    },
    {
      key: 'approved',
      header: 'Approved',
      headerClassName: 'text-right',
      cellClassName: 'whitespace-nowrap text-right',
      render: (claim) => (
        <span className="font-semibold tabular-nums text-ink-900">
          {claim.amountApproved != null ? money(claim.amountApproved) : '—'}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (claim) => (
        <div className="flex items-center justify-end gap-2">
          {mayApprove && canApproveClaim(claim.status) ? (
            <Button
              size="sm"
              rounded="full"
              disabled={busy}
              onClick={() => {
                setApprovedAmount(String(Number(claim.amountRequested)));
                setAction({ kind: 'approve', claim });
              }}
            >
              Approve
            </Button>
          ) : null}
          {mayPay && canPayClaim(claim.status) ? (
            <Button size="sm" rounded="full" disabled={busy} onClick={() => setAction({ kind: 'pay', claim })}>
              Pay
            </Button>
          ) : null}
          {mayApprove && canRejectClaim(claim.status) ? (
            <RowActionsMenu
              ariaLabel={`More actions for ${claim.claimNumber}`}
              items={[
                {
                  key: 'reject',
                  label: 'Reject',
                  variant: 'danger',
                  disabled: busy,
                  onClick: () => setAction({ kind: 'reject', claim }),
                },
              ]}
            />
          ) : null}
        </div>
      ),
    },
  ];

  const claim = action?.claim;
  const limit = data?.types.find((type) => type.name === claim?.claimType?.name)?.maxAmount;
  const amount = Number(approvedAmount);
  const overLimit = limit != null && amount > Number(limit);

  return (
    <AdminPageLayout>
      <PageHeader
        title="Welfare Claims & expenses"
        subtitle="Member claims paid from the welfare kitty, and the group's other welfare costs."
        action={
          <>
            <Button
              variant="secondary"
              rounded="full"
              icon={<TbRefresh className="h-4 w-4" />}
              onClick={() => (tab === 'claims' ? void reload() : setExpenseRefresh((key) => key + 1))}
            >
              Refresh
            </Button>
            {tab === 'claims' && data?.types.length ? (
              <Button
                variant="secondary"
                rounded="full"
                icon={<TbListDetails className="h-4 w-4" />}
                onClick={() => setLimitsOpen(true)}
              >
                Benefit limits
              </Button>
            ) : null}
            {tab === 'expenses' && mayApprove ? (
              <Button rounded="full" icon={<TbPlus className="h-4 w-4" />} onClick={() => setAddExpenseOpen(true)}>
                Add expense
              </Button>
            ) : null}
          </>
        }
      />

      <SegmentedTabs<WelfareTab>
        aria-label="Welfare claims and expenses"
        className="mb-4 sm:max-w-md"
        value={tab}
        onChange={(next) => setSearchParams(next === 'claims' ? {} : { tab: next }, { replace: true })}
        tabs={[
          { value: 'claims', label: 'Claims', count: stats.review.length + stats.payment.length || undefined },
          { value: 'expenses', label: 'Expenses' },
        ]}
      />

      {tab === 'claims' ? (
        <>
          <StateBlock error={error} />
          <FigureStrip
            className="mb-4"
            figures={[
              { label: 'Awaiting approval', value: money(stats.reviewTotal), note: claimCount(stats.review.length) },
              { label: 'Awaiting payment', value: money(stats.paymentTotal), note: claimCount(stats.payment.length) },
              { label: 'Paid', value: money(stats.paidTotal), note: claimCount(stats.paid.length) },
            ]}
          />
          <DataTable
            columns={columns}
            rows={filteredClaims}
            getRowKey={(row) => row.id}
            search
            searchValue={search}
            onSearchChange={setSearch}
            searchPlaceholder="Search member, claim number or type"
            filter
            filterValue={filterValue}
            onFilterChange={setFilterValue}
            filterSections={claimFilterSections}
            filterButtonLabel="Filter"
            filterTitle="Filter claims"
            tableLoading={loading}
            showAutoNumber
            emptyTitle="No claims"
            emptyMessage="Claims sent by members will be listed here."
          />
        </>
      ) : (
        <WelfareExpensesPanel
          createOpen={addExpenseOpen}
          onCreateClose={() => setAddExpenseOpen(false)}
          refreshKey={expenseRefresh}
        />
      )}

      <CentreModal
        open={limitsOpen}
        onClose={() => setLimitsOpen(false)}
        variant="soft"
        size="md"
        title="Benefit limits"
      >
        <Statement
          lines={(data?.types ?? []).map((type) => ({
            label: type.name,
            value: type.maxAmount ? money(type.maxAmount) : 'Decided at a meeting',
          }))}
        />
      </CentreModal>

      <CenteredDialog
        open={action?.kind === 'approve'}
        title="Approve claim"
        description={
          claim ? (
            <>
              <strong>{claim.member?.name}</strong> asked for {money(claim.amountRequested)} for{' '}
              {claim.claimType?.name?.toLowerCase() ?? 'a welfare claim'}.
            </>
          ) : null
        }
        confirmLabel="Approve claim"
        confirmDisabled={!(amount > 0) || overLimit}
        loading={busy}
        onClose={() => setAction(null)}
        onConfirm={() => void act({ amountApproved: amount })}
      >
        <Input
          label="Amount approved (KES)"
          type="number"
          min={0}
          step="0.01"
          value={approvedAmount}
          onChange={(event) => setApprovedAmount(event.target.value)}
          error={overLimit ? `The limit for this benefit is ${money(limit)}` : undefined}
          required
        />
      </CenteredDialog>
      <CenteredDialog
        open={action?.kind === 'pay'}
        title="Pay claim"
        description={
          claim ? (
            <>
              <strong>{money(claim.amountApproved ?? claim.amountRequested)}</strong> for{' '}
              <strong>{claim.member?.name}</strong> will be deducted from the welfare kitty.
            </>
          ) : null
        }
        confirmLabel="Pay claim"
        loading={busy}
        onClose={() => setAction(null)}
        onConfirm={() => void act()}
      />
      <ReasonDialog
        open={action?.kind === 'reject'}
        title="Reject claim"
        description={claim ? `${claim.claimNumber}, ${claim.member?.name ?? 'member'}` : null}
        confirmLabel="Reject claim"
        tone="danger"
        loading={busy}
        onClose={() => setAction(null)}
        onConfirm={(reason) => void act({ reason })}
      />
    </AdminPageLayout>
  );
}
