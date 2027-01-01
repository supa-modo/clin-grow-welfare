import { useId, useMemo, useState } from "react";
import clsx from "clsx";
import { Link } from "react-router-dom";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { BarList } from "@/components/ui/BarList";
import DataTable, { type Column } from "@/components/ui/DataTable";
import { Panel } from "@/components/ui/Panel";
import { formatStatusLabel, StatusBadge } from "@/components/ui/StatusBadge";
import { formatDate } from "@/components/members/memberUi";
import { money } from "@/pages/admin/shared/adminFormatters";
import type { ExecutiveCharts, FundBalanceRow, LoanAgingRow } from "@/types/reports";
import { loanAgeBuckets } from "./portalDashboardUtils";

function compact(value: number) {
  return new Intl.NumberFormat("en-KE", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(value);
}

type TrendPeriod = 6 | 9 | 12;

const TREND_PERIODS: Array<{ months: TrendPeriod; label: string }> = [
  { months: 6, label: "6M" },
  { months: 9, label: "9M" },
  { months: 12, label: "1Y" },
];

export function ContributionsChart({ charts }: { charts: ExecutiveCharts }) {
  const [period, setPeriod] = useState<TrendPeriod>(6);
  const gradientId = useId();
  const trend: Array<{ month: string; year?: number; amount: number }> =
    charts.contributionsTrend ?? charts.contributionsByMonth;
  // A server that sends only six months gets no choice of period.
  const periods = TREND_PERIODS.filter((option) => option.months <= trend.length);
  const data = trend.slice(-period).map((row, index, rows) => ({
    ...row,
    name: [row.month, row.year].filter(Boolean).join(" "),
    current: index === rows.length - 1,
  }));
  const total = data.reduce((sum, row) => sum + row.amount, 0);
  return (
    <Panel
      className="flex flex-col"
      title="Contributions"
      description={`Last ${period} months`}
      action={
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <p className="font-googleflex text-lg font-extrabold tabular-nums tracking-[0.02rem] text-ink-900">
            {money(total)}
          </p>
          {periods.length > 1 ? (
            <div
              role="group"
              aria-label="Contributions period"
              className="inline-flex rounded-full border border-ink-200 bg-white p-0.5"
            >
              {periods.map((option) => (
                <button
                  key={option.months}
                  type="button"
                  aria-label={`Last ${option.months} months`}
                  aria-pressed={option.months === period}
                  onClick={() => setPeriod(option.months)}
                  className={clsx(
                    "rounded-full px-3 py-1 text-xs font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-600",
                    option.months === period
                      ? "bg-primary-700 text-white"
                      : "text-ink-600 hover:bg-ink-50 hover:text-ink-900",
                  )}
                >
                  {option.label}
                </button>
              ))}
            </div>
          ) : null}
        </div>
      }
    >
      {total > 0 ? (
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data} margin={{ top: 8, right: 16, bottom: 0, left: -8 }}>
              <defs>
                <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--color-primary-700)" stopOpacity={0.35} />
                  <stop offset="100%" stopColor="var(--color-primary-700)" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="#e9eef5" vertical={false} />
              <XAxis
                dataKey="name"
                tickFormatter={(name) => String(name).split(" ")[0]}
                tick={{ fill: "#4d5a6e", fontSize: 13 }}
                axisLine={{ stroke: "#d5deea" }}
                tickLine={false}
                interval="preserveStartEnd"
              />
              <YAxis
                tickFormatter={(value) => compact(Number(value))}
                tick={{ fill: "#4d5a6e", fontSize: 13 }}
                axisLine={false}
                tickLine={false}
                width={56}
              />
              <Tooltip
                cursor={{ stroke: "#b4c2d5" }}
                labelFormatter={(name, payload) =>
                  payload?.[0]?.payload.current ? `${name}, so far` : name
                }
                formatter={(value) => [money(value), "Received"]}
                contentStyle={{
                  borderRadius: 12,
                  border: "1px solid #d5deea",
                  fontSize: 13,
                  color: "#121826",
                }}
                itemStyle={{ color: "#121826", fontWeight: 700 }}
              />
              {/* Monotone keeps the curve from dipping below zero between months. */}
              <Area
                isAnimationActive={false}
                type="monotone"
                dataKey="amount"
                stroke="var(--color-primary-700)"
                strokeWidth={2}
                fill={`url(#${gradientId})`}
                activeDot={{ r: 5, fill: "var(--color-primary-700)", stroke: "#fff", strokeWidth: 2 }}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <p className="py-16 text-center text-sm text-ink-500">
          No contributions in the last {period} months.
        </p>
      )}
    </Panel>
  );
}

export function FundBalances({ funds }: { funds: FundBalanceRow[] }) {
  const items = useMemo(
    () =>
      [...funds]
        .filter((fund) => fund.balance !== 0)
        .sort((a, b) => b.balance - a.balance)
        .map((fund) => ({
          key: fund.code,
          label: fund.fund,
          value: fund.balance,
          display: money(fund.balance),
        })),
    [funds],
  );
  return (
    <Panel title="Funds" description="Balances recorded in the books">
      <BarList items={items} emptyMessage="No fund has a balance yet." />
    </Panel>
  );
}

const memberStatusBar: Record<string, string> = {
  ACTIVE: "bg-primary-700",
  PENDING: "bg-amber-500",
  NON_COMPLIANT: "bg-orange-600",
  SUSPENDED: "bg-red-600",
};

export function MemberStatus({ charts }: { charts: ExecutiveCharts }) {
  const joined = charts.membersJoinedByMonth.reduce((sum, row) => sum + row.count, 0);
  const items = [...charts.memberStatusBreakdown]
    .filter((row) => row.count > 0)
    .sort((a, b) => b.count - a.count)
    .map((row) => ({
      key: row.status,
      label: formatStatusLabel(row.status),
      value: row.count,
      display: row.count.toLocaleString("en-KE"),
      barClassName: memberStatusBar[row.status] ?? "bg-slate-500",
    }));
  return (
    <Panel title="Members" description={`${joined} joined in the last 6 months`}>
      <BarList items={items} emptyMessage="No members registered yet." />
    </Panel>
  );
}

export function LoanAges({ aging }: { aging: LoanAgingRow[] }) {
  const items = loanAgeBuckets
    .map((bucket) => {
      const loans = aging.filter((loan) => loan.agingBucket === bucket.name);
      const balance = loans.reduce((sum, loan) => sum + Number(loan.outstandingBalance), 0);
      return {
        key: bucket.name,
        label: bucket.label,
        value: balance,
        display: money(balance),
        note: `${loans.length} ${loans.length === 1 ? "loan" : "loans"}`,
        barClassName: bucket.barClassName,
        count: loans.length,
      };
    })
    .filter((row) => row.count > 0);
  return (
    <Panel title="Loan balances by age" description="Counted from the first due date">
      <BarList items={items} emptyMessage="No open loans." />
    </Panel>
  );
}

const overdueColumns: Column<LoanAgingRow>[] = [
  {
    header: "Member",
    cell: (row) => (
      <div>
        <p className="font-semibold text-ink-900">{row.member}</p>
        <p className="text-xs text-ink-500">{row.membershipNumber}</p>
      </div>
    ),
  },
  { header: "Loan", cell: (row) => row.loanNumber },
  { header: "Due", cell: (row) => formatDate(row.dueDate) },
  {
    header: "Late by",
    cell: (row) => (
      <StatusBadge variant={(row.daysOverdue ?? 0) > 60 ? "danger" : "warning"}>
        {`${row.daysOverdue ?? 0} ${row.daysOverdue === 1 ? "day" : "days"}`}
      </StatusBadge>
    ),
  },
  {
    header: "Balance",
    headerClassName: "text-right",
    cellClassName: "text-right",
    cell: (row) => (
      <span className="font-semibold tabular-nums text-ink-900">
        {money(row.outstandingBalance)}
      </span>
    ),
  },
];

export function OverdueLoans({
  aging,
  loansHref,
}: {
  aging: LoanAgingRow[];
  loansHref: string;
}) {
  const rows = aging
    .filter((row) => (row.daysOverdue ?? 0) > 0)
    .sort((a, b) => (b.daysOverdue ?? 0) - (a.daysOverdue ?? 0))
    .slice(0, 8);
  if (!rows.length) return null;
  return (
    <section>
      <div className="mb-2.5 flex items-center justify-between gap-4">
        <h2 className="text-sm font-bold text-ink-900">Loans past their due date</h2>
        <Link
          to={loansHref}
          className="text-sm font-semibold text-brand-700 hover:text-brand-600"
        >
          All loans
        </Link>
      </div>
      <DataTable
        columns={overdueColumns}
        rows={rows}
        getRowKey={(row) => row.loanNumber}
        showAutoNumber
        clientPagination={false}
      />
    </section>
  );
}
