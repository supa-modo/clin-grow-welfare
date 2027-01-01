import type { ReactNode } from "react";
import type { IconType } from "react-icons";
import clsx from "clsx";
import {
  TbCashBanknote,
  TbChartPie,
  TbChevronRight,
  TbHeartHandshake,
  TbPigMoney,
  TbUsersGroup,
  TbWallet,
} from "react-icons/tb";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import {
  ContributionsChart,
  MemberStatus,
} from "@/components/dashboard/PortalDashboardCharts";
import { Panel, Statement } from "@/components/ui/Panel";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { money } from "@/pages/admin/shared/adminFormatters";
import type { ExecutiveReport, FundBalanceRow } from "@/types/reports";
import {
  isLate,
  sumOf,
  type AgingRow,
  type Overview,
  type Trial,
} from "./reportsData";
import { PiUsersThreeDuotone } from "react-icons/pi";

/** Checked for colour-blind separation in this order. Funds past the fifth are grouped. */
const FUND_COLOURS = ["#15803d", "#2563eb", "#d97706", "#7c3aed", "#db2777"];
const OTHER_COLOUR = "#64748b";

function percent(part: number, whole: number) {
  return whole > 0 ? Math.round((part / whole) * 100) : 0;
}

export function ReportsOverview({
  overview,
  executive,
  aging,
  trial,
  onOpenLoans,
  onOpenDistribution,
}: {
  overview: Overview;
  executive: ExecutiveReport | null;
  aging: AgingRow[];
  trial: Trial | null;
  onOpenLoans: () => void;
  onOpenDistribution: () => void;
}) {
  const funds = overview.funds ?? [];
  const totalFunds = sumOf(funds, (fund) => fund.balance);
  const loanable = sumOf(
    funds.filter((fund) => fund.isLoanable),
    (fund) => fund.balance,
  );
  const lateLoans = aging.filter(isLate).length;
  const activeMembers = executive?.activeMembers ?? overview.activeMembers;

  return (
    <div className="space-y-4">
      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <KeyFigure
          icon={TbWallet}
          tile="bg-primary-700"
          label="All funds"
          value={money(totalFunds)}
          note={`${money(loanable)} can be lent`}
        />
        <KeyFigure
          icon={TbPigMoney}
          tile="bg-blue-600"
          label="Members' shares and savings"
          value={money(overview.totalMemberSavings)}
          note={`${money(overview.totalShareCapital)} shares, ${money(overview.totalWeeklySavings)} savings`}
        />
        <KeyFigure
          icon={TbCashBanknote}
          tile="bg-amber-600"
          label="Loans to be repaid"
          value={money(overview.totalOutstandingLoans)}
          note={`${aging.length} open, ${lateLoans} past the due date`}
        />
        <KeyFigure
          icon={TbHeartHandshake}
          tile="bg-pink-600"
          label="Welfare kitty"
          value={money(overview.welfareKittyBalance)}
          note={
            executive
              ? `${executive.pendingClaims} ${executive.pendingClaims === 1 ? "claim" : "claims"} open`
              : "Kept for welfare claims and costs"
          }
        />
        <KeyFigure
          icon={TbChartPie}
          tile="bg-violet-600"
          label="Income to share at the AGM"
          value={money(overview.totalDistributableIncome)}
          note={`${money(overview.projectedDistributableIncome)} if every loan is repaid`}
        />
        <KeyFigure
          icon={PiUsersThreeDuotone}
          tile="bg-teal-700"
          label="Active members"
          value={Number(activeMembers ?? 0).toLocaleString("en-KE")}
          note={
            executive
              ? `${executive.totalMembers.toLocaleString("en-KE")} registered`
              : undefined
          }
        />
      </dl>

      <div className="grid gap-4 xl:grid-cols-2">
        <FundsChart funds={funds} total={totalFunds} />
        {executive ? <ContributionsChart charts={executive.charts} /> : null}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <LoanBook overview={overview} aging={aging} onOpen={onOpenLoans} />
        <AgmIncome overview={overview} onOpen={onOpenDistribution} />
        {executive ? <MemberStatus charts={executive.charts} /> : null}
        {trial ? <TrialBalance trial={trial} /> : null}
      </div>
    </div>
  );
}

function KeyFigure({
  icon: Icon,
  tile,
  label,
  value,
  note,
}: {
  icon: IconType;
  tile: string;
  label: string;
  value: string;
  note?: string;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-3 rounded-2xl border border-ink-200 bg-white p-3 md:flex-row md:items-start md:gap-4 ">
      <span
        className={clsx(
          "grid h-10 w-10 shrink-0 place-items-center rounded-xl text-white sm:h-12 sm:w-12",
          tile,
        )}
      >
        <Icon className="h-5 w-5 sm:h-6 sm:w-6" aria-hidden />
      </span>
      <div className="min-w-0">
        <dt className="text-xs text-gray-600 font-medium">{label}</dt>
        <dd className="mt-0.5 wrap-break-word text-base font-extrabold font-googleflex tracking-[0.02rem] md:text-xl text-gray-700">
          {value}
        </dd>
        {note ? (
          <dd className="mt-0.5 text-[0.8rem] text-amber-700 font-medium">
            {note}
          </dd>
        ) : null}
      </div>
    </div>
  );
}

function FundsChart({
  funds,
  total,
}: {
  funds: FundBalanceRow[];
  total: number;
}) {
  const sorted = [...funds]
    .filter((fund) => fund.balance !== 0)
    .sort((a, b) => b.balance - a.balance);
  const shown = sorted.slice(0, FUND_COLOURS.length).map((fund, index) => ({
    name: fund.fund,
    use: fund.isLoanable
      ? "Can be lent"
      : fund.isRestricted
        ? "Restricted"
        : "General",
    balance: fund.balance,
    colour: FUND_COLOURS[index],
  }));
  const rest = sorted.slice(FUND_COLOURS.length);
  if (rest.length)
    shown.push({
      name: "Other funds",
      use: rest.map((fund) => fund.fund).join(", "),
      balance: sumOf(rest, (fund) => fund.balance),
      colour: OTHER_COLOUR,
    });
  // A fund below zero cannot be a slice of the whole, so shares are left out when there is one.
  const wholeIsPositive = shown.every((fund) => fund.balance > 0);
  const slices = shown.filter((fund) => fund.balance > 0);

  return (
    <Panel
      title="Where the money is"
      description="Balance of each fund in the books"
    >
      {shown.length ? (
        <div className="flex flex-col items-center gap-5 sm:flex-row sm:gap-6">
          <div className="relative h-52 w-52 shrink-0">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={slices}
                  dataKey="balance"
                  nameKey="name"
                  innerRadius={55}
                  outerRadius={100}
                  startAngle={90}
                  endAngle={-270}
                  stroke="#ffffff"
                  strokeWidth={1}
                  cornerRadius={6}
                  isAnimationActive={false}
                >
                  {slices.map((fund) => (
                    <Cell key={fund.name} fill={fund.colour} />
                  ))}
                </Pie>
                <Tooltip
                  wrapperStyle={{ zIndex: 1 }}
                  formatter={(value) => money(value)}
                  contentStyle={{
                    borderRadius: 12,
                    padding: 5,
                    border: "1px solid #d5deea",
                    fontSize: 11,
                    color: "#121826",
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 grid place-content-center text-center">
              <p className="text-xs text-gray-600">Total</p>
              <p className="text-sm font-extrabold font-googleflex tracking-[0.02rem]  text-gray-700">
                {money(total)}
              </p>
            </div>
          </div>
          <ul className="w-full min-w-0 flex-1 divide-y divide-ink-100">
            {shown.map((fund) => (
              <li
                key={fund.name}
                className="flex items-center gap-3 py-2 first:pt-0 last:pb-0"
              >
                <span
                  className="h-6 w-3 shrink-0 rounded-full"
                  style={{ backgroundColor: fund.colour }}
                  aria-hidden
                />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-gray-500">
                    {fund.name}
                  </p>
                  {/* <p className="text-xs text-ink-500">{fund.use}</p> */}
                </div>
                <div className="shrink-0 text-right tabular-nums">
                  <p
                    className={clsx(
                      "text-xs font-bold font-googleflex tracking-[0.02rem]",
                      fund.balance < 0 ? "text-red-700" : "text-gray-700",
                    )}
                  >
                    {money(fund.balance)}
                  </p>
                  {wholeIsPositive ? (
                    <p className="text-xs text-ink-500">
                      {((fund.balance / total) * 100).toFixed(1)}%
                    </p>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <p className="py-16 text-center text-sm text-ink-500">
          No fund has a balance yet.
        </p>
      )}
    </Panel>
  );
}

function PanelLink({
  children,
  onClick,
}: {
  children: ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex items-center gap-1 rounded-full text-sm font-semibold text-primary-700 hover:text-primary-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-600"
    >
      {children}
      <TbChevronRight className="h-4 w-4" aria-hidden />
    </button>
  );
}

function Meter({
  value,
  label,
  barClassName,
}: {
  value: number;
  label: string;
  barClassName: string;
}) {
  const width = Math.min(100, Math.max(0, value));
  return (
    <div
      className="h-2.5 overflow-hidden rounded-full bg-ink-100"
      role="img"
      aria-label={label}
    >
      <div
        className={clsx("h-full rounded-r-[4px]", barClassName)}
        style={{ width: `${width}%` }}
      />
    </div>
  );
}

function LoanBook({
  overview,
  aging,
  onOpen,
}: {
  overview: Overview;
  aging: AgingRow[];
  onOpen: () => void;
}) {
  const total = sumOf(aging, (loan) => loan.outstandingBalance);
  const late = sumOf(aging.filter(isLate), (loan) => loan.outstandingBalance);
  const lateShare = percent(late, total);
  const credits = Number(overview.loanOverpayments ?? 0);
  return (
    <Panel
      title="Loans to be repaid"
      action={<PanelLink onClick={onOpen}>Loan aging</PanelLink>}
    >
      <div className="mb-5">
        <div className="mb-2 flex items-baseline justify-between gap-4 text-sm">
          <span className="text-ink-700">Past the due date</span>
          <span className="font-semibold tabular-nums text-ink-900">
            {money(late)} ({lateShare}%)
          </span>
        </div>
        <Meter
          value={lateShare}
          label={`${lateShare}% of loan balances are past the due date`}
          barClassName="bg-orange-600"
        />
      </div>
      <Statement
        lines={[
          {
            label: "Principal",
            value: money(overview.totalOutstandingPrincipal),
          },
          { label: "Interest", value: money(overview.pendingInterest) },
          { label: "Penalties", value: money(overview.pendingPenalties) },
          {
            label: "Total",
            value: money(overview.totalOutstandingLoans),
            total: true,
          },
          ...(credits > 0
            ? [
                {
                  label: "Overpaid by members",
                  note: "Owed back to them",
                  value: money(credits),
                },
              ]
            : []),
        ]}
      />
    </Panel>
  );
}

function AgmIncome({
  overview,
  onOpen,
}: {
  overview: Overview;
  onOpen: () => void;
}) {
  const now = Number(overview.totalDistributableIncome ?? 0);
  const projected = Number(overview.projectedDistributableIncome ?? 0);
  const interest = Number(overview.interestFromClosedLoans ?? 0);
  const fines = Number(overview.finesCollected ?? 0);
  const unlent = Number(overview.unlentInterestIncome ?? 0);
  const registration =
    Number(overview.registrationIncome ?? 0) +
    Number(overview.suspenseFundBalance ?? 0);
  const expenses = Number(overview.recordedExpenses ?? 0);
  const other =
    Math.round((now - interest - unlent - fines - registration + expenses) * 100) / 100;
  const reached = percent(now, projected);
  return (
    <Panel
      title="Income to share at the AGM"
      action={<PanelLink onClick={onOpen}>Member distribution</PanelLink>}
    >
      <div className="mb-5">
        <div className="mb-2 flex items-baseline justify-between gap-4 text-sm">
          <span className="text-ink-700">Earned so far</span>
          <span className="font-semibold tabular-nums text-ink-900">
            {projected > 0 ? `${reached}% of ${money(projected)}` : money(now)}
          </span>
        </div>
        <Meter
          value={reached}
          label={`${reached}% of the income expected if every open loan is repaid`}
          barClassName="bg-violet-600"
        />
      </div>
      <Statement
        lines={[
          { label: "Interest from completed loans", value: money(interest) },
          ...(unlent
            ? [{ label: "Interest on unlent money", value: money(unlent) }]
            : []),
          { label: "Fines", value: money(fines) },
          { label: "Registration fees", value: money(registration) },
          ...(expenses ? [{ label: "Expenses", value: money(-expenses) }] : []),
          ...(other
            ? [{ label: "Other adjustments", value: money(other) }]
            : []),
          { label: "Total now", value: money(now), total: true },
        ]}
      />
    </Panel>
  );
}

function TrialBalance({ trial }: { trial: Trial }) {
  return (
    <Panel
      title="Trial balance"
      description="Every account in the books"
      action={
        <StatusBadge variant={trial.balanced ? "success" : "danger"}>
          {trial.balanced ? "Balanced" : "Needs review"}
        </StatusBadge>
      }
    >
      <Statement
        lines={[
          { label: "Debits", value: money(trial.totalDebits) },
          { label: "Credits", value: money(trial.totalCredits) },
          {
            label: "Difference",
            value: money(trial.totalDebits - trial.totalCredits),
            total: true,
          },
        ]}
      />
    </Panel>
  );
}
