import { useState, type ReactNode } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Link, Navigate } from "react-router-dom";
import clsx from "clsx";
import { RefreshIconButton } from "@/components/ui/RefreshIconButton";
import { useMemberDistribution } from "@/hooks/useMemberDistribution";
import { useAuthStore } from "@/store/auth";
import {
  memberDate,
  memberDistributionApi,
  memberMoney,
} from "@/services/memberDistribution";
import type { DistributionView } from "@/services/memberDistribution";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { TbClock } from "react-icons/tb";

const panel = "rounded-2xl border border-slate-200 bg-white";
const action =
  "inline-flex h-9 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-emerald-600";

function formatPct(value: number) {
  return `${value.toLocaleString("en-KE", { minimumFractionDigits: 2, maximumFractionDigits: 4 })}%`;
}

function meetingYear(endDate: string) {
  return new Intl.DateTimeFormat("en-KE", {
    year: "numeric",
    timeZone: "Africa/Nairobi",
  }).format(new Date(endDate));
}

function PageFrame({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-5xl space-y-5 pb-10 pt-2">
      {children}
    </div>
  );
}

function downloadShareout(data: DistributionView) {
  const amountType = data.status === "APPROVED" ? "Approved" : "Estimate";
  const rows = [
    ["Item", `Amount (${amountType})`],
    ["Share capital", data.member.shareCapital],
    ["Savings", data.member.savings],
    ["Total capital", data.member.capital],
    ["Group capital", data.group.capital],
    ["Net shareable pool", data.group.shareablePool],
    ["Percentage of group capital", data.allocation.percentage],
    ["Income share", data.allocation.projectedShare],
    ["Capital plus income share", data.allocation.totalWithCapital],
  ];
  const csv = rows
    .map((row) =>
      row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(","),
    )
    .join("\n");
  const url = URL.createObjectURL(
    new Blob([csv], { type: "text/csv;charset=utf-8" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = `shareout-${data.financialYear.name}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

function Header({ data }: { data: DistributionView }) {
  const approved = data.status === "APPROVED";
  return (
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="font-google text-xl font-extrabold tracking-tight text-[#102e26]">
            Your share-out for {meetingYear(data.financialYear.endDate)}
          </h1>
        </div>
        <Link
          to="/member/distribution/payouts"
          className="mt-1 inline-block text-sm font-semibold text-emerald-800 underline-offset-2 hover:underline print:hidden"
        >
          Previous financial years
        </Link>
      </div>
    </header>
  );
}

function Line({
  label,
  value,
  total,
}: {
  label: string;
  value: string;
  total?: boolean;
}) {
  return (
    <div
      className={clsx(
        "flex items-baseline justify-between gap-4 py-2",
        total && "border-t border-slate-300",
      )}
    >
      <dt
        className={clsx(
          "text-sm",
          total ? "font-bold text-[#102e26]" : "text-slate-600",
        )}
      >
        {label}
      </dt>
      <dd
        className={clsx(
          "font-google tabular-nums text-gray-800",
          total ? "text-lg font-extrabold" : "text-sm font-semibold",
        )}
      >
        {value}
      </dd>
    </div>
  );
}

/** One statement: the result, how it adds up, how it was derived, and its approval. */
function Statement({ data }: { data: DistributionView }) {
  const approved = data.status === "APPROVED";
  const { member, group, allocation } = data;
  const pct = Number.isFinite(allocation.percentage)
    ? allocation.percentage
    : 0;
  const meetingRef = data.approval?.meeting?.number;
  const facts = [
    data.approval?.approvedAt &&
      `Approved by the AGM on ${memberDate(data.approval.approvedAt)}`,
    meetingRef && `Meeting ref. ${meetingRef}`,
    data.disbursed && data.paidAt && `Paid out on ${memberDate(data.paidAt)}`,
  ].filter(Boolean) as string[];

  return (
    <section className={clsx(panel, "overflow-hidden")}>
      <div className="grid md:grid-cols-[1.1fr_1fr]">
        <div className="bg-[#0d4a39] p-6 text-white print:bg-white print:text-black">
          <h2 className="text-sm font-medium">
            {approved ? "Your income share" : "Your projected income share"}
          </h2>
          <p className="mt-2 font-google text-4xl font-extrabold tabular-nums tracking-tight">
            {memberMoney(allocation.projectedShare)}
          </p>
          <div
            aria-hidden="true"
            className="mt-6 h-2 overflow-hidden rounded-full bg-white/15 print:hidden"
          >
            <div
              className="h-full rounded-full bg-emerald-300"
              style={{ width: `${Math.min(100, Math.max(0, pct))}%` }}
            />
          </div>
          <p className="mt-3 text-sm leading-6 text-emerald-50 print:text-black">
            You hold <strong>{formatPct(pct)}</strong> of the group’s capital.
          </p>
          {!approved && (
            <p className="mt-2 text-xs leading-5 text-emerald-100/80 print:text-black">
              Based on current recorded amounts.
            </p>
          )}
        </div>
        <dl className="self-center px-6 py-2">
          <Line
            label="Share capital"
            value={memberMoney(member.shareCapital)}
          />
          <Line label="Savings" value={memberMoney(member.savings)} />
          <Line
            label="Your capital"
            value={memberMoney(member.capital)}
            total
          />
          <Line
            label="Income share"
            value={`+ ${memberMoney(allocation.projectedShare)}`}
          />
          <Line
            label="Total Receivable"
            value={memberMoney(allocation.totalWithCapital)}
            total
          />
        </dl>
      </div>

      <div className="border-t border-slate-200 px-6 py-4">
        <h3 className="text-sm font-bold text-gray-800">
          How your share is calculated
        </h3>
        <div className="pt-2 text-sm leading-6 text-slate-600">
          <p>
            Your capital ÷ group capital × net shareable pool. The welfare kitty
            is not included.
          </p>
          <dl className="mt-2 max-w-md">
            <Line
              label={`Group capital (${group.memberCount} accounts)`}
              value={memberMoney(group.capital)}
            />
            <Line
              label="Net shareable pool"
              value={memberMoney(group.shareablePool)}
            />
            {allocation.currentShare !== allocation.projectedShare && (
              <Line
                label="Share on current figures"
                value={memberMoney(allocation.currentShare)}
              />
            )}
          </dl>
          {data.assumptions.length > 0 && (
            <ul className="mt-3 list-disc space-y-1 pl-5">
              {data.assumptions.map((note) => (
                <li key={note}>{note}</li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {facts.length > 0 && (
        <ul className="flex flex-wrap gap-x-8 gap-y-1 border-t border-slate-200 bg-slate-50 px-6 py-3 text-sm text-slate-600">
          {facts.map((fact) => (
            <li key={fact}>{fact}</li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Amount({ value }: { value: number }) {
  return (
    <td
      className={clsx(
        "px-5 py-3 text-right font-google font-semibold tabular-nums",
        value < 0 ? "text-rose-700" : "text-[#102e26]",
      )}
    >
      {memberMoney(value)}
    </td>
  );
}

function Skeleton() {
  return (
    <PageFrame>
      <div role="status" className="space-y-5">
        <span className="sr-only">Loading your share-out…</span>
        <div className="h-12 w-64 animate-pulse rounded-lg bg-slate-100" />
        <div className="h-72 animate-pulse rounded-2xl bg-slate-100" />
        <div className="h-64 animate-pulse rounded-2xl bg-slate-100" />
      </div>
    </PageFrame>
  );
}

export function MemberDistributionPage() {
  const query = useMemberDistribution();
  if (query.isPending) return <Skeleton />;
  if (query.isError) {
    return (
      <PageFrame>
        <div
          role="alert"
          className={clsx(
            panel,
            "flex items-center justify-between gap-4 px-5 py-6",
          )}
        >
          <p className="text-sm text-slate-600">
            Your share-out could not be loaded.
          </p>
          <RefreshIconButton
            title="Try again"
            onClick={() => void query.refetch()}
          />
        </div>
      </PageFrame>
    );
  }
  if (!query.data?.enabled) return <Navigate to="/member" replace />;
  const data = query.data;
  if (data.status === "UNAVAILABLE") {
    return (
      <PageFrame>
        <section className="rounded-2xl border border-amber-200 bg-amber-50 px-5 py-6 text-amber-950">
          <h1 className="font-extrabold">Share-out unavailable</h1>
          <p className="mt-1 text-sm leading-6">{data.message}</p>
        </section>
      </PageFrame>
    );
  }
  return (
    <PageFrame>
      <Header data={data} />
      <PageHeader
        title="Memeber Shareout Details"
        description={`Your share-out for the financial year ending on ${meetingYear(data.financialYear.endDate)}`}
        actions={
          <div className="flex items-center gap-1">
            <TbClock className="h-4 w-4 text-blue-700" />
            <Link
              to={`/member/distribution/payouts`}
              className="text-sm font-semibold text-blue-700 underline-offset-2 hover:underline"
            >
              Previous financial years
            </Link>
          </div>
        }
      />
      <Statement data={data} />
    </PageFrame>
  );
}
