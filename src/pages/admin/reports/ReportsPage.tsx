import { useMemo, useState } from "react";
import type { IconType } from "react-icons";
import {
  TbCashBanknote,
  TbDownload,
  TbHeartHandshake,
  TbMail,
  TbRefresh,
  TbReportMoney,
  TbShieldCheck,
} from "react-icons/tb";
import { loanAgeBuckets } from "@/components/dashboard/portalDashboardUtils";
import { BarList } from "@/components/ui/BarList";
import { Button } from "@/components/ui/Button";
import { CenteredDialog } from "@/components/ui/CenteredDialog";
import Checkbox from "@/components/ui/Checkbox";
import { PageHeader } from "@/components/ui/PageHeader";
import { FigureStrip, Panel } from "@/components/ui/Panel";
import { SearchBar } from "@/components/ui/SearchBar";
import { SegmentedTabs } from "@/components/ui/SegmentedTabs";
import { PageLoading } from "@/components/ui/Skeleton";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { MemberCell } from "@/components/ui/TotalsTable";
import { AdminPageLayout } from "@/layouts/AdminPageLayout";
import {
  downloadReport,
  getApiError,
  money,
  readBlobError,
} from "@/pages/admin/shared/adminFormatters";
import { StateBlock, useLoad } from "@/pages/admin/shared/adminUi";
import { api } from "@/services/api";
import { useUiStore } from "@/store/uiStore";
import type { ExecutiveReport } from "@/types/reports";
import { ReportsOverview } from "./ReportsOverview";
import {
  isLate,
  sumOf,
  type AgingRow,
  type DistributionRow,
  type Overview,
  type Trial,
} from "./reportsData";
import { RefreshIconButton } from "@/components/ui/RefreshIconButton";

type ReportFormat = "pdf" | "csv" | "xlsx";
type ReportsTab = "overview" | "distribution" | "aging" | "downloads";

type ReportFile = {
  key: string;
  title: string;
  note: string;
  formats: ReportFormat[];
};

const reportGroups: {
  title: string;
  icon: IconType;
  tile: string;
  reports: ReportFile[];
}[] = [
  {
    title: "Accounts",
    icon: TbReportMoney,
    tile: "bg-primary-700",
    reports: [
      {
        key: "executive",
        title: "Summary for the committee",
        note: "Members, funds, loans and claims on one page",
        formats: ["pdf", "csv"],
      },
      {
        key: "fund-balances",
        title: "Fund balances",
        note: "Balance of each fund",
        formats: ["pdf", "csv"],
      },
      {
        key: "trial-balance",
        title: "Trial balance",
        note: "Debits and credits by account",
        formats: ["pdf", "csv"],
      },
      {
        key: "contributions",
        title: "Contributions register",
        note: "Every contribution received",
        formats: ["pdf", "csv"],
      },
    ],
  },
  {
    title: "Loans",
    icon: TbCashBanknote,
    tile: "bg-amber-600",
    reports: [
      {
        key: "loan-applications",
        title: "Loan applications",
        note: "Requests and decisions",
        formats: ["pdf", "csv"],
      },
      {
        key: "loan-repayments",
        title: "Loan repayments",
        note: "Payments received on loans",
        formats: ["pdf", "csv"],
      },
      {
        key: "loan-aging",
        title: "Loan aging",
        note: "Open loans by how late they are",
        formats: ["pdf", "csv"],
      },
    ],
  },
  {
    title: "Welfare and members",
    icon: TbHeartHandshake,
    tile: "bg-pink-600",
    reports: [
      {
        key: "welfare-accounts-overview",
        title: "Welfare accounts overview",
        note: "The report shared with members",
        formats: ["pdf", "xlsx"],
      },
      {
        key: "welfare-claims",
        title: "Welfare claims",
        note: "Claims, amounts and status",
        formats: ["pdf", "csv"],
      },
    ],
  },
  {
    title: "Audit and year end",
    icon: TbShieldCheck,
    tile: "bg-blue-600",
    reports: [
      {
        key: "audit-pack",
        title: "Audit book of accounts",
        note: "Full records for the auditor",
        formats: ["pdf", "xlsx", "csv"],
      },
      {
        key: "year-end-allocation",
        title: "Year-end allocation",
        note: "Surplus shared to each member",
        formats: ["pdf", "csv"],
      },
    ],
  },
];

const formatNames: Record<ReportFormat, string> = {
  pdf: "PDF",
  csv: "CSV",
  xlsx: "Excel",
};

function dateLabel(value?: string | null) {
  if (!value) return "Not set";
  return new Date(value).toLocaleDateString("en-KE", { dateStyle: "medium" });
}

export function ReportsPage() {
  const toastSuccess = useUiStore((state) => state.toastSuccess);
  const toastError = useUiStore((state) => state.toastError);
  const { data, loading, error, reload } = useLoad(async () => {
    const [overview, aging, trial, executive] = await Promise.all([
      api.get("/reports/welfare-accounts-overview"),
      api.get("/reports/loan-aging"),
      api.get("/reports/trial-balance"),
      // Only adds charts, so the other figures still show when it fails.
      api.get("/reports/executive").catch(() => null),
    ]);
    return {
      overview: (overview.data.data ?? {}) as Overview,
      aging: (aging.data.data ?? []) as AgingRow[],
      trial: (trial.data.data ?? null) as Trial | null,
      executive: (executive?.data.data ?? null) as ExecutiveReport | null,
    };
  }, []);

  const [tab, setTab] = useState<ReportsTab>("overview");
  const [exporting, setExporting] = useState("");
  const [sharing, setSharing] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [includeExcel, setIncludeExcel] = useState(false);
  const [search, setSearch] = useState("");

  const runExport = async (key: string, format: ReportFormat) => {
    setExporting(`${key}-${format}`);
    try {
      await downloadReport(key, format);
    } catch (exportError) {
      toastError(
        "Report could not be downloaded",
        await readBlobError(exportError),
      );
    } finally {
      setExporting("");
    }
  };

  const shareOverview = async () => {
    setSharing(true);
    try {
      const response = await api.post(
        "/reports/welfare-accounts-overview/share",
        { includeExcel },
      );
      const sent = Number(response.data.data?.sentCount ?? 0);
      if (sent <= 0) {
        toastError("No emails sent", "No member has a valid email address.");
        return;
      }
      toastSuccess(
        "Report shared",
        `Emailed to ${sent} ${sent === 1 ? "member" : "members"}.`,
      );
      setShareOpen(false);
    } catch (shareError) {
      toastError("Report could not be shared", getApiError(shareError));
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

  const lateLoans = aging.filter(isLate);
  const agingTotal = sumOf(aging, (loan) => loan.outstandingBalance);
  const lateTotal = sumOf(lateLoans, (loan) => loan.outstandingBalance);

  const visibleRows = useMemo(() => {
    const term = search.trim().toLowerCase();
    const matches = (...values: string[]) =>
      !term || values.some((value) => value?.toLowerCase().includes(term));
    return {
      distribution: distribution.filter((row) =>
        matches(row.memberName, row.membershipNumber),
      ),
      aging: aging.filter((row) =>
        matches(row.member, row.membershipNumber, row.loanNumber),
      ),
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
  const totalLabel = search.trim() ? "Total shown" : "Total";

  return (
    <AdminPageLayout className="pb-8">
      <PageHeader
        title="Welfare Reports"
        subtitle={
          overview.asOf
            ? `Figures as at ${dateLabel(overview.asOf)}`
            : "Accounts, members and loans"
        }
        action={
          <>
            <RefreshIconButton
              size="sm"
              loading={loading}
              disabled={loading}
              onClick={() => void reload()}
            />
            <Button
              rounded="full"
              icon={<TbMail className="h-4 w-4" />}
              onClick={() => setShareOpen(true)}
            >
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
          setSearch("");
        }}
        tabs={[
          { value: "overview", label: "Overview" },
          { value: "distribution", label: "Member distribution" },
          { value: "aging", label: "Loan aging" },
          { value: "downloads", label: "Downloads" },
        ]}
      />

      {tab === "downloads" ? (
        <Downloads
          exporting={exporting}
          onExport={(key, format) => void runExport(key, format)}
        />
      ) : error ? (
        <StateBlock error={error} />
      ) : loading && !data ? (
        <PageLoading variant="table" stats={4} />
      ) : data ? (
        <>
          {tab === "overview" ? (
            <ReportsOverview
              overview={overview}
              executive={data.executive}
              aging={aging}
              trial={data.trial}
              onOpenLoans={() => setTab("aging")}
              onOpenDistribution={() => setTab("distribution")}
            />
          ) : null}

          {tab === "distribution" ? (
            <div className="space-y-4">
              {(overview.distributionWarnings ?? []).map((warning) => (
                <p
                  key={warning}
                  className="rounded-xl bg-amber-50 px-4 py-3 text-sm font-medium text-amber-900"
                >
                  {warning}
                </p>
              ))}
              <FigureStrip
                figures={[
                  {
                    label: "Members sharing",
                    value: distribution.length.toLocaleString("en-KE"),
                  },
                  {
                    label: "Shares and savings",
                    value: money(
                      sumOf(
                        distribution,
                        (row) => row.shareCapital + row.weeklySavings,
                      ),
                    ),
                  },
                  {
                    label: "Surplus now",
                    value: money(
                      sumOf(distribution, (row) => row.estimatedDistribution),
                    ),
                    tone: "positive",
                  },
                  {
                    label: "If all loans are repaid",
                    value: money(
                      sumOf(distribution, (row) => row.projectedDistribution),
                    ),
                  },
                ]}
              />
              <Panel bodyClassName="pt-4">
                <div className="flex flex-wrap items-center justify-between gap-3 px-4 pb-4 sm:px-5">
                  <div>
                    <h2 className="text-sm font-bold text-ink-900">
                      What each member would receive
                    </h2>
                    {overview.distributionBasisNote ? (
                      <p className="mt-0.5 max-w-3xl text-xs text-ink-500">
                        {overview.distributionBasisNote}
                      </p>
                    ) : null}
                  </div>
                  {searchBar("Search member")}
                </div>
                <DataTable
                  columns={distributionColumns(visibleRows.distribution)}
                  rows={visibleRows.distribution}
                  getRowKey={(row) => row.memberId}
                  showAutoNumber
                  totalLabel={totalLabel}
                  hasSearched={Boolean(search.trim())}
                  emptyTitle={
                    distribution.length
                      ? "No members match"
                      : "No member savings"
                  }
                  emptyMessage={
                    distribution.length
                      ? "Try another member name or membership number."
                      : "No member savings recorded yet."
                  }
                  containerClassName="rounded-none border-x-0 border-b-0"
                />
              </Panel>
              {overview.projectionNote ? (
                <p className="px-1 text-xs text-ink-500">
                  {overview.projectionNote}
                </p>
              ) : null}
            </div>
          ) : null}

          {tab === "aging" ? (
            <div className="space-y-4">
              <FigureStrip
                figures={[
                  {
                    label: "Open loans",
                    value: aging.length.toLocaleString("en-KE"),
                  },
                  { label: "Total balance", value: money(agingTotal) },
                  {
                    label: "Past the due date",
                    value: money(lateTotal),
                    note: `${lateLoans.length} ${lateLoans.length === 1 ? "loan" : "loans"}`,
                    tone: lateLoans.length ? "danger" : "default",
                  },
                  {
                    label: "Part of the balance that is late",
                    value: `${agingTotal > 0 ? Math.round((lateTotal / agingTotal) * 100) : 0}%`,
                  },
                ]}
              />
              <Panel
                title="Balances by age"
                description="Counted from each loan's first due date"
              >
                <BarList
                  emptyMessage="No open loans."
                  items={loanAgeBuckets
                    .map((bucket) => {
                      const loans = aging.filter(
                        (loan) => loan.agingBucket === bucket.name,
                      );
                      const balance = sumOf(
                        loans,
                        (loan) => loan.outstandingBalance,
                      );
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
                    .filter((row) => row.count > 0)}
                />
              </Panel>
              <Panel bodyClassName="pt-4">
                <div className="flex flex-wrap items-center justify-between gap-3 px-4 pb-4 sm:px-5">
                  <h2 className="text-sm font-bold text-ink-900">Open loans</h2>
                  {searchBar("Search member or loan")}
                </div>
                <DataTable
                  columns={agingColumns(visibleRows.aging)}
                  rows={visibleRows.aging}
                  getRowKey={(row) => row.loanNumber}
                  showAutoNumber
                  totalLabel={totalLabel}
                  hasSearched={Boolean(search.trim())}
                  emptyTitle={
                    aging.length ? "No loans match" : "No open loans"
                  }
                  emptyMessage={
                    aging.length
                      ? "Try another member or loan number."
                      : "Open loans appear here with how late they are."
                  }
                  containerClassName="rounded-none border-x-0 border-b-0"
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

const amountCellClassName =
  "text-right tabular-nums font-bold font-googleflex tracking-[0.02rem]";
const amountHeaderClassName = "text-right [&>button]:ml-auto";

function distributionColumns(
  rows: DistributionRow[],
): Column<DistributionRow>[] {
  const largest = Math.max(
    0,
    ...rows.map((row) => Number(row.allocationPercentage)),
  );
  return [
    {
      id: "member",
      header: "Member",
      sortable: true,
      sortValue: (row) => row.membershipNumber,
      cell: (row) => (
        <MemberCell name={row.memberName} number={row.membershipNumber} />
      ),
    },
    {
      id: "shares",
      header: "Shares",
      sortable: true,
      sortType: "number",
      sortValue: (row) => row.shareCapital,
      headerClassName: amountHeaderClassName,
      cellClassName: amountCellClassName,
      cell: (row) => money(row.shareCapital),
      total: money(sumOf(rows, (row) => row.shareCapital)),
    },
    {
      id: "savings",
      header: "Weekly savings",
      sortable: true,
      sortType: "number",
      sortValue: (row) => row.weeklySavings,
      headerClassName: amountHeaderClassName,
      cellClassName: amountCellClassName,
      cell: (row) => money(row.weeklySavings),
      total: money(sumOf(rows, (row) => row.weeklySavings)),
    },
    {
      id: "percentage",
      header: "Part of surplus",
      sortable: true,
      sortType: "number",
      sortValue: (row) => row.allocationPercentage,
      headerClassName: amountHeaderClassName,
      cellClassName: "text-right",
      cell: (row) => (
        <div className="ml-auto w-28">
          <p>{Number(row.allocationPercentage).toFixed(2)}%</p>
          <div
            className="mt-1 h-1.5 overflow-hidden rounded-full bg-ink-100"
            aria-hidden
          >
            <div
              className="h-full rounded-r-[4px] bg-primary-700"
              style={{
                width: `${largest > 0 ? (row.allocationPercentage / largest) * 100 : 0}%`,
              }}
            />
          </div>
        </div>
      ),
      total: `${sumOf(rows, (row) => row.allocationPercentage).toFixed(2)}%`,
    },
    {
      id: "now",
      header: "Surplus now",
      sortable: true,
      sortType: "number",
      sortValue: (row) => row.estimatedDistribution,
      headerClassName: amountHeaderClassName,
      cellClassName: amountCellClassName,
      cell: (row) => money(row.estimatedDistribution),
      total: money(sumOf(rows, (row) => row.estimatedDistribution)),
    },
    {
      id: "projected",
      header: "If all loans are repaid",
      sortable: true,
      sortType: "number",
      sortValue: (row) => row.projectedDistribution,
      headerClassName: amountHeaderClassName,
      cellClassName: amountCellClassName,
      cell: (row) => money(row.projectedDistribution),
      total: money(sumOf(rows, (row) => row.projectedDistribution)),
    },
    {
      id: "gross",
      header: "With shares and savings",
      sortable: true,
      sortType: "number",
      sortValue: (row) => row.projectedGrossTotal,
      headerClassName: amountHeaderClassName,
      cellClassName: amountCellClassName,
      cell: (row) => money(row.projectedGrossTotal),
      total: money(sumOf(rows, (row) => row.projectedGrossTotal)),
    },
  ];
}

function agingColumns(rows: AgingRow[]): Column<AgingRow>[] {
  return [
    {
      id: "member",
      header: "Member",
      sortable: true,
      sortValue: (row) => row.membershipNumber,
      cell: (row) => (
        <MemberCell name={row.member} number={row.membershipNumber} />
      ),
    },
    {
      id: "loan",
      header: "Loan",
      sortable: true,
      sortValue: (row) => row.loanNumber,
      cell: (row) => (
        <div className="whitespace-nowrap">
          <p>{row.loanNumber}</p>
          <p className="text-xs text-ink-500">Due {dateLabel(row.dueDate)}</p>
        </div>
      ),
    },
    {
      id: "age",
      header: "Age",
      sortable: true,
      sortType: "number",
      sortValue: (row) => row.daysOverdue,
      cell: (row) => (
        <StatusBadge
          variant={
            row.agingBucket === "Current"
              ? "success"
              : ["61-90 days", "90+ days"].includes(row.agingBucket)
                ? "danger"
                : "warning"
          }
        >
          {row.daysOverdue > 0
            ? `${row.daysOverdue} ${row.daysOverdue === 1 ? "day" : "days"} late`
            : "Not yet due"}
        </StatusBadge>
      ),
    },
    {
      id: "principal",
      header: "Principal",
      sortable: true,
      sortType: "number",
      sortValue: (row) => row.principalBalance,
      headerClassName: amountHeaderClassName,
      cellClassName: amountCellClassName,
      cell: (row) => money(row.principalBalance),
      total: money(sumOf(rows, (row) => row.principalBalance)),
    },
    {
      id: "interest",
      header: "Interest",
      sortable: true,
      sortType: "number",
      sortValue: (row) => row.pendingInterest,
      headerClassName: amountHeaderClassName,
      cellClassName: amountCellClassName,
      cell: (row) => money(row.pendingInterest),
      total: money(sumOf(rows, (row) => row.pendingInterest)),
    },
    {
      id: "penalties",
      header: "Penalties",
      sortable: true,
      sortType: "number",
      sortValue: (row) => row.pendingPenalties,
      headerClassName: amountHeaderClassName,
      cellClassName: amountCellClassName,
      cell: (row) => money(row.pendingPenalties),
      total: money(sumOf(rows, (row) => row.pendingPenalties)),
    },
    {
      id: "outstanding",
      header: "Balance",
      sortable: true,
      sortType: "number",
      sortValue: (row) => row.outstandingBalance,
      headerClassName: amountHeaderClassName,
      cellClassName: amountCellClassName,
      cell: (row) => money(row.outstandingBalance),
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
      {reportGroups.map(({ title, icon: Icon, tile, reports }) => (
        <Panel
          key={title}
          title={
            <span className="flex items-center gap-3">
              <span
                className={`grid h-9 w-9 place-items-center rounded-xl text-white ${tile}`}
              >
                <Icon className="h-5 w-5" aria-hidden />
              </span>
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
                  <p className="text-sm font-semibold text-ink-900">
                    {report.title}
                  </p>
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
                      disabled={
                        Boolean(exporting) &&
                        exporting !== `${report.key}-${format}`
                      }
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
