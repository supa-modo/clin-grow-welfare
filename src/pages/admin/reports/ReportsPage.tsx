import { useMemo, useState } from 'react';
import type { IconType } from 'react-icons';
import {
  TbCashBanknote,
  TbDownload,
  TbHeartHandshake,
  TbMail,
  TbRefresh,
  TbReportMoney,
  TbShieldCheck,
} from 'react-icons/tb';
import { loanAgeBuckets } from '@/components/dashboard/portalDashboardUtils';
import { BarList } from '@/components/ui/BarList';
import { Button } from '@/components/ui/Button';
import { CenteredDialog } from '@/components/ui/CenteredDialog';
import Checkbox from '@/components/ui/Checkbox';
import { PageHeader } from '@/components/ui/PageHeader';
import { Panel, Statement } from '@/components/ui/Panel';
import { SearchBar } from '@/components/ui/SearchBar';
import { SegmentedTabs } from '@/components/ui/SegmentedTabs';
import { PageLoading } from '@/components/ui/Skeleton';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { MemberCell, TotalsTable, type TotalsColumn } from '@/components/ui/TotalsTable';
import { AdminPageLayout } from '@/layouts/AdminPageLayout';
import { downloadReport, getApiError, money, readBlobError } from '@/pages/admin/shared/adminFormatters';
import { StateBlock, useLoad } from '@/pages/admin/shared/adminUi';
import { api } from '@/services/api';
import { useUiStore } from '@/store/uiStore';

type ReportFormat = 'pdf' | 'csv' | 'xlsx';
type ReportsTab = 'overview' | 'distribution' | 'aging' | 'downloads';

type FundBalance = {
  code: string;
  fund: string;
  balance: number;
  isLoanable: boolean;
  isRestricted: boolean;
};

type DistributionRow = {
  memberId: string;
  memberName: string;
  membershipNumber: string;
  shareCapital: number;
  weeklySavings: number;
  allocationPercentage: number;
  estimatedDistribution: number;
  projectedDistribution?: number;
  projectedGrossTotal?: number;
};

type AgingRow = {
  loanNumber: string;
  member: string;
  membershipNumber: string;
  dueDate: string | null;
  principalBalance: number;
  pendingInterest: number;
  pendingPenalties: number;
  outstandingBalance: number;
  daysOverdue: number;
  agingBucket: string;
};

type Overview = {
  asOf?: string;
  funds?: FundBalance[];
  memberDistribution?: DistributionRow[];
  distributionWarnings?: string[];
  distributionBasisNote?: string;
  projectionNote?: string;
  totalOutstandingPrincipal?: number;
  pendingInterest?: number;
  pendingPenalties?: number;
  totalOutstandingLoans?: number;
  loanOverpayments?: number;
  totalDistributableIncome?: number;
  projectedDistributableIncome?: number;
  interestFromClosedLoans?: number;
  ledgerInterestIncome?: number;
};

type Trial = { balanced: boolean; totalDebits: number; totalCredits: number };

type ReportFile = { key: string; title: string; note: string; formats: ReportFormat[] };

const reportGroups: { title: string; icon: IconType; reports: ReportFile[] }[] = [
  {
    title: 'Accounts',
    icon: TbReportMoney,
    reports: [
      { key: 'executive', title: 'Summary for the committee', note: 'Members, funds, loans and claims on one page', formats: ['pdf', 'csv'] },
      { key: 'fund-balances', title: 'Fund balances', note: 'Balance of each fund', formats: ['pdf', 'csv'] },
      { key: 'trial-balance', title: 'Trial balance', note: 'Debits and credits by account', formats: ['pdf', 'csv'] },
      { key: 'contributions', title: 'Contributions register', note: 'Every contribution received', formats: ['pdf', 'csv'] },
    ],
  },
  {
    title: 'Loans',
    icon: TbCashBanknote,
    reports: [
      { key: 'loan-applications', title: 'Loan applications', note: 'Requests and decisions', formats: ['pdf', 'csv'] },
      { key: 'loan-repayments', title: 'Loan repayments', note: 'Payments received on loans', formats: ['pdf', 'csv'] },
      { key: 'loan-aging', title: 'Loan aging', note: 'Open loans by how late they are', formats: ['pdf', 'csv'] },
    ],
  },
  {
    title: 'Welfare and members',
    icon: TbHeartHandshake,
    reports: [
      { key: 'welfare-accounts-overview', title: 'Welfare accounts overview', note: 'The report shared with members', formats: ['pdf', 'xlsx'] },
      { key: 'welfare-claims', title: 'Welfare claims', note: 'Claims, amounts and status', formats: ['pdf', 'csv'] },
    ],
  },
  {
    title: 'Audit and year end',
    icon: TbShieldCheck,
    reports: [
      { key: 'audit-pack', title: 'Audit book of accounts', note: 'Full records for the auditor', formats: ['pdf', 'xlsx', 'csv'] },
      { key: 'year-end-allocation', title: 'Year-end allocation', note: 'Surplus shared to each member', formats: ['pdf', 'csv'] },
    ],
  },
];

const formatNames: Record<ReportFormat, string> = { pdf: 'PDF', csv: 'CSV', xlsx: 'Excel' };

function dateLabel(value?: string | null) {
  if (!value) return 'Not set';
  return new Date(value).toLocaleDateString('en-KE', { dateStyle: 'medium' });
}

function sumOf<T>(rows: T[], pick: (row: T) => unknown) {
  return rows.reduce((sum, row) => sum + Number(pick(row) ?? 0), 0);
}

export function ReportsPage() {
  const toastSuccess = useUiStore((state) => state.toastSuccess);
  const toastError = useUiStore((state) => state.toastError);
  const { data, loading, error, reload } = useLoad(async () => {
    const [overview, aging, trial] = await Promise.all([
      api.get('/reports/welfare-accounts-overview'),
      api.get('/reports/loan-aging'),
      api.get('/reports/trial-balance'),
    ]);
    return {
      overview: (overview.data.data ?? {}) as Overview,
      aging: (aging.data.data ?? []) as AgingRow[],
      trial: (trial.data.data ?? null) as Trial | null,
    };
  }, []);

  const [tab, setTab] = useState<ReportsTab>('overview');
  const [exporting, setExporting] = useState('');
  const [sharing, setSharing] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [includeExcel, setIncludeExcel] = useState(false);
  const [search, setSearch] = useState('');

  const runExport = async (key: string, format: ReportFormat) => {
    setExporting(`${key}-${format}`);
    try {
      await downloadReport(key, format);
    } catch (exportError) {
      toastError('Report could not be downloaded', await readBlobError(exportError));
    } finally {
      setExporting('');
    }
  };

  const shareOverview = async () => {
    setSharing(true);
    try {
      const response = await api.post('/reports/welfare-accounts-overview/share', { includeExcel });
      const sent = Number(response.data.data?.sentCount ?? 0);
      if (sent <= 0) {
        toastError('No emails sent', 'No member has a valid email address.');
        return;
      }
      toastSuccess('Report shared', `Emailed to ${sent} ${sent === 1 ? 'member' : 'members'}.`);
      setShareOpen(false);
    } catch (shareError) {
      toastError('Report could not be shared', getApiError(shareError));
    } finally {
      setSharing(false);
    }
  };

  const overview = data?.overview ?? {};
  const distribution = useMemo(
    () => data?.overview?.memberDistribution ?? [],
    [data?.overview?.memberDistribution],
  );
  const aging = useMemo(() => data?.aging ?? [], [data?.aging]);

  const visibleRows = useMemo(() => {
    const term = search.trim().toLowerCase();
    const matches = (...values: string[]) =>
      !term || values.some((value) => value?.toLowerCase().includes(term));
    return {
      distribution: distribution.filter((row) => matches(row.memberName, row.membershipNumber)),
      aging: aging.filter((row) => matches(row.member, row.membershipNumber, row.loanNumber)),
    };
  }, [aging, distribution, search]);

  const searchBar = (placeholder: string) => (
    <SearchBar
      wrapperClassName="relative w-full sm:w-72"
      value={search}
      onChange={setSearch}
      placeholder={placeholder}
      aria-label={placeholder}
    />
  );
  const totalLabel = search.trim() ? 'Total shown' : 'Total';

  return (
    <AdminPageLayout className="pb-8">
      <PageHeader
        title="Reports"
        subtitle={overview.asOf ? `Figures as at ${dateLabel(overview.asOf)}` : 'Accounts, members and loans'}
        action={
          <>
            <Button
              variant="secondary"
              rounded="full"
              icon={<TbRefresh className="h-4 w-4" />}
              disabled={loading}
              onClick={() => void reload()}
            >
              Refresh
            </Button>
            <Button rounded="full" icon={<TbMail className="h-4 w-4" />} onClick={() => setShareOpen(true)}>
              Share with members
            </Button>
          </>
        }
      />

      <SegmentedTabs<ReportsTab>
        aria-label="Reports"
        className="mb-4"
        value={tab}
        onChange={(next) => {
          setTab(next);
          setSearch('');
        }}
        tabs={[
          { value: 'overview', label: 'Overview' },
          { value: 'distribution', label: 'Member distribution' },
          { value: 'aging', label: 'Loan aging' },
          { value: 'downloads', label: 'Downloads' },
        ]}
      />

      {tab === 'downloads' ? (
        <Downloads exporting={exporting} onExport={(key, format) => void runExport(key, format)} />
      ) : error ? (
        <StateBlock error={error} />
      ) : loading && !data ? (
        <PageLoading variant="table" stats={4} />
      ) : data ? (
        <>
          {tab === 'overview' ? <OverviewTab overview={overview} trial={data.trial} /> : null}

          {tab === 'distribution' ? (
            <div className="space-y-4">
              {(overview.distributionWarnings ?? []).map((warning) => (
                <p key={warning} className="rounded-xl bg-amber-50 px-4 py-3 text-sm font-medium text-amber-900">
                  {warning}
                </p>
              ))}
              <Panel bodyClassName="pt-4">
                <div className="flex flex-wrap items-center justify-between gap-3 px-4 pb-4 sm:px-5">
                  <div>
                    <h2 className="text-sm font-bold text-ink-900">What each member would receive</h2>
                    {overview.distributionBasisNote ? (
                      <p className="mt-0.5 max-w-3xl text-xs text-ink-500">{overview.distributionBasisNote}</p>
                    ) : null}
                  </div>
                  {searchBar('Search member')}
                </div>
                <TotalsTable
                  caption="Estimated member distribution"
                  columns={distributionColumns(visibleRows.distribution)}
                  rows={visibleRows.distribution}
                  getRowKey={(row) => row.memberId}
                  totalLabel={totalLabel}
                  emptyMessage={distribution.length ? 'No members match.' : 'No member savings recorded yet.'}
                />
              </Panel>
              {overview.projectionNote ? (
                <p className="px-1 text-xs text-ink-500">{overview.projectionNote}</p>
              ) : null}
            </div>
          ) : null}

          {tab === 'aging' ? (
            <div className="space-y-4">
              <Panel title="Balances by age" description="Counted from each loan's first due date">
                <BarList
                  emptyMessage="No open loans."
                  items={loanAgeBuckets
                    .map((bucket) => {
                      const loans = aging.filter((loan) => loan.agingBucket === bucket.name);
                      const balance = sumOf(loans, (loan) => loan.outstandingBalance);
                      return {
                        key: bucket.name,
                        label: bucket.label,
                        value: balance,
                        display: money(balance),
                        note: `${loans.length} ${loans.length === 1 ? 'loan' : 'loans'}`,
                        barClassName: bucket.barClassName,
                        count: loans.length,
                      };
                    })
                    .filter((row) => row.count > 0)}
                />
              </Panel>
              <Panel bodyClassName="pt-4">
                <div className="flex flex-wrap items-center justify-between gap-3 px-4 pb-4 sm:px-5">
                  <h2 className="text-sm font-bold text-ink-900">Open loans</h2>
                  {searchBar('Search member or loan')}
                </div>
                <TotalsTable
                  caption="Open loans and how late they are"
                  columns={agingColumns(visibleRows.aging)}
                  rows={visibleRows.aging}
                  getRowKey={(row) => row.loanNumber}
                  totalLabel={totalLabel}
                  emptyMessage={aging.length ? 'No loans match.' : 'No open loans.'}
                />
              </Panel>
            </div>
          ) : null}
        </>
      ) : null}

      <CenteredDialog
        open={shareOpen}
        title="Share with members"
        description="The welfare accounts overview is emailed as a PDF to every active member with an email address. It includes fund balances, open loans and each member's estimated distribution."
        confirmLabel="Send to members"
        loading={sharing}
        loadingText="Sending..."
        onClose={() => setShareOpen(false)}
        onConfirm={() => void shareOverview()}
      >
        <Checkbox
          label="Attach the Excel workbook too"
          checked={includeExcel}
          onChange={setIncludeExcel}
        />
      </CenteredDialog>
    </AdminPageLayout>
  );
}

function OverviewTab({ overview, trial }: { overview: Overview; trial: Trial | null }) {
  const funds = overview.funds ?? [];
  const closedInterest = Number(overview.interestFromClosedLoans ?? 0);
  const distributable = Number(overview.totalDistributableIncome ?? 0);
  const credits = Number(overview.loanOverpayments ?? 0);
  const difference = Number(trial?.totalDebits ?? 0) - Number(trial?.totalCredits ?? 0);

  return (
    <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
      <Panel title="Funds" description="Balances recorded in the books" bodyClassName="pt-4">
        <TotalsTable
          caption="Fund balances"
          rows={funds}
          getRowKey={(row) => row.code}
          emptyMessage="No funds recorded."
          columns={[
            { key: 'fund', header: 'Fund', strong: true, render: (row) => row.fund },
            {
              key: 'use',
              header: 'Use',
              render: (row) =>
                [row.isLoanable ? 'Can be lent' : null, row.isRestricted ? 'Restricted' : null]
                  .filter(Boolean)
                  .join(', ') || 'General',
            },
            {
              key: 'balance',
              header: 'Balance',
              align: 'right',
              strong: true,
              render: (row) => money(row.balance),
              total: money(sumOf(funds, (row) => row.balance)),
            },
          ]}
        />
      </Panel>

      <div className="grid gap-4">
        <Panel title="Loans to be repaid">
          <Statement
            lines={[
              { label: 'Principal', value: money(overview.totalOutstandingPrincipal) },
              { label: 'Interest', value: money(overview.pendingInterest) },
              { label: 'Penalties', value: money(overview.pendingPenalties) },
              { label: 'Total', value: money(overview.totalOutstandingLoans), total: true },
              ...(credits > 0
                ? [{ label: 'Overpaid by members', note: 'Owed back to them', value: money(credits) }]
                : []),
            ]}
          />
        </Panel>
        <Panel title="Income to share at the AGM">
          <Statement
            lines={[
              { label: 'Interest from completed loans', value: money(closedInterest) },
              { label: 'Fines and registration, less expenses', value: money(distributable - closedInterest) },
              { label: 'Total now', value: money(distributable), total: true },
              {
                label: 'If every open loan is repaid',
                value: money(overview.projectedDistributableIncome),
              },
            ]}
          />
          <p className="mt-3 border-t border-ink-100 pt-3 text-xs text-ink-500">
            {money(overview.ledgerInterestIncome)} interest is recorded in the ledger, including interest on open
            loans.
          </p>
        </Panel>
        {trial ? (
          <Panel
            title="Trial balance"
            action={
              <StatusBadge variant={trial.balanced ? 'success' : 'danger'}>
                {trial.balanced ? 'Balanced' : 'Needs review'}
              </StatusBadge>
            }
          >
            <Statement
              lines={[
                { label: 'Debits', value: money(trial.totalDebits) },
                { label: 'Credits', value: money(trial.totalCredits) },
                { label: 'Difference', value: money(difference), total: true },
              ]}
            />
          </Panel>
        ) : null}
      </div>
    </div>
  );
}

function distributionColumns(rows: DistributionRow[]): TotalsColumn<DistributionRow>[] {
  return [
    {
      key: 'member',
      header: 'Member',
      render: (row) => <MemberCell name={row.memberName} number={row.membershipNumber} />,
    },
    {
      key: 'shares',
      header: 'Shares',
      align: 'right',
      render: (row) => money(row.shareCapital),
      total: money(sumOf(rows, (row) => row.shareCapital)),
    },
    {
      key: 'savings',
      header: 'Weekly savings',
      align: 'right',
      render: (row) => money(row.weeklySavings),
      total: money(sumOf(rows, (row) => row.weeklySavings)),
    },
    {
      key: 'percentage',
      header: 'Part of surplus',
      align: 'right',
      render: (row) => `${Number(row.allocationPercentage).toFixed(2)}%`,
      total: `${sumOf(rows, (row) => row.allocationPercentage).toFixed(2)}%`,
    },
    {
      key: 'now',
      header: 'Surplus now',
      align: 'right',
      strong: true,
      render: (row) => money(row.estimatedDistribution),
      total: money(sumOf(rows, (row) => row.estimatedDistribution)),
    },
    {
      key: 'projected',
      header: 'If all loans are repaid',
      align: 'right',
      render: (row) => money(row.projectedDistribution),
      total: money(sumOf(rows, (row) => row.projectedDistribution)),
    },
    {
      key: 'gross',
      header: 'With shares and savings',
      align: 'right',
      strong: true,
      render: (row) => money(row.projectedGrossTotal),
      total: money(sumOf(rows, (row) => row.projectedGrossTotal)),
    },
  ];
}

function agingColumns(rows: AgingRow[]): TotalsColumn<AgingRow>[] {
  return [
    {
      key: 'member',
      header: 'Member',
      render: (row) => <MemberCell name={row.member} number={row.membershipNumber} />,
    },
    {
      key: 'loan',
      header: 'Loan',
      render: (row) => (
        <div className="whitespace-nowrap">
          <p>{row.loanNumber}</p>
          <p className="text-xs text-ink-500">Due {dateLabel(row.dueDate)}</p>
        </div>
      ),
    },
    {
      key: 'age',
      header: 'Age',
      render: (row) => (
        <StatusBadge
          variant={
            row.agingBucket === 'Current'
              ? 'success'
              : ['61-90 days', '90+ days'].includes(row.agingBucket)
                ? 'danger'
                : 'warning'
          }
        >
          {row.daysOverdue > 0
            ? `${row.daysOverdue} ${row.daysOverdue === 1 ? 'day' : 'days'} late`
            : 'Not yet due'}
        </StatusBadge>
      ),
    },
    {
      key: 'principal',
      header: 'Principal',
      align: 'right',
      render: (row) => money(row.principalBalance),
      total: money(sumOf(rows, (row) => row.principalBalance)),
    },
    {
      key: 'interest',
      header: 'Interest',
      align: 'right',
      render: (row) => money(row.pendingInterest),
      total: money(sumOf(rows, (row) => row.pendingInterest)),
    },
    {
      key: 'penalties',
      header: 'Penalties',
      align: 'right',
      render: (row) => money(row.pendingPenalties),
      total: money(sumOf(rows, (row) => row.pendingPenalties)),
    },
    {
      key: 'outstanding',
      header: 'Balance',
      align: 'right',
      strong: true,
      render: (row) => money(row.outstandingBalance),
      total: money(sumOf(rows, (row) => row.outstandingBalance)),
    },
  ];
}

function Downloads({
  exporting,
  onExport,
}: {
  exporting: string;
  onExport: (key: string, format: ReportFormat) => void;
}) {
  return (
    <div className="grid items-start gap-4 xl:grid-cols-2">
      {reportGroups.map(({ title, icon: Icon, reports }) => (
        <Panel
          key={title}
          title={
            <span className="flex items-center gap-2">
              <Icon className="h-5 w-5 text-primary-700" aria-hidden />
              {title}
            </span>
          }
        >
          <ul className="divide-y divide-ink-100">
            {reports.map((report) => (
              <li
                key={report.key}
                className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2.5 py-3 first:pt-0 last:pb-0"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-ink-900">{report.title}</p>
                  <p className="text-xs text-ink-500">{report.note}</p>
                </div>
                <div className="flex gap-2">
                  {report.formats.map((format) => (
                    <Button
                      key={format}
                      size="sm"
                      rounded="full"
                      variant="secondary"
                      icon={<TbDownload className="h-4 w-4" aria-hidden />}
                      aria-label={`Download ${report.title} as ${formatNames[format]}`}
                      disabled={Boolean(exporting) && exporting !== `${report.key}-${format}`}
                      isLoading={exporting === `${report.key}-${format}`}
                      onClick={() => onExport(report.key, format)}
                    >
                      {formatNames[format]}
                    </Button>
                  ))}
                </div>
              </li>
            ))}
          </ul>
        </Panel>
      ))}
    </div>
  );
}
