import { useCallback, type ReactNode } from 'react';
import type { IconType } from 'react-icons';
import {
  TbAlertTriangle,
  TbCalendarDue,
  TbChecklist,
  TbChevronRight,
  TbHeartHandshake,
  TbRefresh,
  TbUserQuestion,
} from 'react-icons/tb';
import { Link } from 'react-router-dom';
import {
  ContributionsChart,
  FundBalances,
  LoanAges,
  MemberStatus,
  OverdueLoans,
} from '@/components/dashboard/PortalDashboardCharts';
import { firstNameFromDisplayName, getGreeting } from '@/components/dashboard/portalDashboardUtils';
import { PortalQuickLinks } from '@/components/dashboard/PortalQuickLinks';
import { Panel } from '@/components/ui/Panel';
import { isSystemAdmin } from '@/lib/workspaces';
import { money } from '@/pages/admin/shared/adminFormatters';
import { StateBlock, useLoad } from '@/pages/admin/shared/adminUi';
import { reportApi } from '@/services/reportApi';
import { useAuthStore } from '@/store/auth';

type PortalDashboardPageProps = {
  portal: 'admin' | 'officials';
};

type AttentionItem = {
  label: string;
  count: number;
  note: string;
  href: string;
  icon: IconType;
};

function plural(count: number, one: string, many: string) {
  return `${count.toLocaleString('en-KE')} ${count === 1 ? one : many}`;
}

export function PortalDashboardPage({ portal }: PortalDashboardPageProps) {
  const user = useAuthStore((state) => state.user);
  const permissions = user?.permissions ?? [];
  const systemAdmin = isSystemAdmin(user);
  const can = (permission: string) => systemAdmin || permissions.includes(permission);
  const canViewReports = permissions.includes('officialsPortal.reports.view');
  const base = portal === 'admin' ? '/dashboard' : '/officials';

  const loader = useCallback(
    () => reportApi.loadPortalDashboard({ canViewReports, canViewApprovals: false }),
    [canViewReports],
  );
  const { data, loading, error, reload } = useLoad(loader, [canViewReports]);
  const executive = data?.executive;
  const aging = data?.aging ?? [];

  const overdue = aging.filter((loan) => (loan.daysOverdue ?? 0) > 0);
  const pendingMembers =
    executive?.charts.memberStatusBreakdown.find((row) => row.status === 'PENDING')?.count ?? 0;
  const attention: AttentionItem[] = executive
    ? [
        {
          label: 'New members to approve',
          count: pendingMembers,
          note: 'Registered and waiting',
          href: `${base}/members`,
          icon: TbUserQuestion,
        },
        {
          label: 'Approvals waiting',
          count: executive.pendingApprovals,
          note: 'Requests to review',
          href: `${base}/approvals`,
          icon: TbChecklist,
        },
        {
          label: 'Welfare claims open',
          count: executive.pendingClaims,
          note: 'To approve or pay',
          href: `${base}/welfare`,
          icon: TbHeartHandshake,
        },
        {
          label: 'Loans past their due date',
          count: overdue.length,
          note: money(overdue.reduce((sum, loan) => sum + Number(loan.outstandingBalance), 0)),
          href: `${base}/loans`,
          icon: TbCalendarDue,
        },
        {
          label: 'Members suspended or non-compliant',
          count: executive.nonCompliantMembers,
          note: 'Review their standing',
          href: `${base}/members`,
          icon: TbAlertTriangle,
        },
      ].filter((item) => item.count > 0)
    : [];

  return (
    <div className="space-y-5 pb-6">
      <header className="rounded-3xl bg-primary-900 px-5 py-5 text-white sm:px-7 sm:py-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-sm text-primary-100">
              {new Date().toLocaleDateString('en-KE', {
                weekday: 'long',
                day: 'numeric',
                month: 'long',
                year: 'numeric',
              })}
            </p>
            <h1 className="mt-1 text-xl font-bold tracking-tight sm:text-2xl">
              Good {getGreeting()}, {firstNameFromDisplayName(user?.name ?? undefined)}
            </h1>
          </div>
          {canViewReports ? (
            <button
              type="button"
              onClick={() => void reload()}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/30 px-4 py-1.5 text-sm font-semibold text-white transition hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-white disabled:opacity-60"
            >
              <TbRefresh className="h-4 w-4" aria-hidden />
              Refresh
            </button>
          ) : null}
        </div>
        {executive ? (
          <dl className="mt-6 grid grid-cols-2 gap-x-6 gap-y-5 lg:grid-cols-4 lg:divide-x lg:divide-white/15">
            <HeroFigure
              label="All funds"
              value={money(executive.totalFunds)}
              note={`${money(executive.loanableFundBalance)} can be lent`}
            />
            <HeroFigure
              label="Loans to be repaid"
              value={money(executive.totalLoanOutstanding)}
              note={plural(aging.length, 'open loan', 'open loans')}
            />
            <HeroFigure
              label="Welfare kitty"
              value={money(executive.welfareFundBalance)}
              note="Kept for welfare claims and costs"
            />
            <HeroFigure
              label="Members"
              value={executive.totalMembers.toLocaleString('en-KE')}
              note={`${executive.activeMembers.toLocaleString('en-KE')} active`}
            />
          </dl>
        ) : null}
      </header>

      <PortalQuickLinks base={base} can={can} />

      {canViewReports ? (
        <>
          {!executive || error ? (
            <StateBlock
              loading={loading}
              error={error || (!loading && !executive ? 'The dashboard figures could not be loaded. Use Refresh to try again.' : '')}
              loadingVariant="dashboard"
            />
          ) : null}
          {executive ? (
            <>
              <div className="grid gap-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
                <ContributionsChart charts={executive.charts} />
                <Panel title="Needs attention" bodyClassName="px-2 pb-2 pt-2">
                  {attention.length ? (
                    <ul>
                      {attention.map((item) => (
                        <AttentionRow key={item.label} item={item} />
                      ))}
                    </ul>
                  ) : (
                    <p className="px-3 py-16 text-center text-sm text-ink-500">
                      Nothing is waiting for you.
                    </p>
                  )}
                </Panel>
              </div>
              <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
                <FundBalances funds={data?.funds ?? []} />
                <LoanAges aging={aging} />
                <MemberStatus charts={executive.charts} />
              </div>
              <OverdueLoans aging={aging} loansHref={`${base}/loans`} />
            </>
          ) : null}
        </>
      ) : null}
    </div>
  );
}

function HeroFigure({ label, value, note }: { label: string; value: string; note: ReactNode }) {
  return (
    <div className="min-w-0 lg:pl-6 lg:first:pl-0">
      <dt className="text-sm text-primary-100">{label}</dt>
      <dd className="mt-1 break-words text-lg font-bold tabular-nums sm:text-2xl">{value}</dd>
      <dd className="mt-0.5 text-xs text-primary-100">{note}</dd>
    </div>
  );
}

function AttentionRow({ item }: { item: AttentionItem }) {
  const Icon = item.icon;
  return (
    <li>
      <Link
        to={item.href}
        className="flex items-center gap-3 rounded-xl px-3 py-2.5 transition hover:bg-ink-50 focus:outline-none focus-visible:bg-ink-50"
      >
        <Icon className="h-5 w-5 shrink-0 text-amber-700" aria-hidden />
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold text-ink-900">{item.label}</span>
          <span className="block text-xs text-ink-500">{item.note}</span>
        </span>
        <span className="text-base font-bold tabular-nums text-ink-900">
          {item.count.toLocaleString('en-KE')}
        </span>
        <TbChevronRight className="h-4 w-4 shrink-0 text-ink-500" aria-hidden />
      </Link>
    </li>
  );
}
