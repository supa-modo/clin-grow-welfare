import { useEffect, useState } from "react";
import {
  TbAlertTriangle,
  TbKey,
  TbPencil,
  TbUserCheck,
  TbUserOff,
  TbUserX,
} from "react-icons/tb";
import { LoanDetailModal } from "@/components/loans/LoanDetailModal";
import { DependantsPanel } from "@/components/members/DependantsPanel";
import { apiErrorMessage, formatDate, statusLabel } from "@/components/members/memberUi";
import { Button } from "@/components/ui/Button";
import { CentreModal } from "@/components/ui/CentreModal";
import DataTable from "@/components/ui/DataTable";
import { FactList, FigureStrip, Initials, Panel } from "@/components/ui/Panel";
import { RowActionsMenu, type RowActionItem } from "@/components/ui/RowActionsMenu";
import { SegmentedTabs } from "@/components/ui/SegmentedTabs";
import { Skeleton } from "@/components/ui/Skeleton";
import { formatStatusLabel, StatusBadge } from "@/components/ui/StatusBadge";
import { api } from "@/services/api";
import { loanApi } from "@/services/loanApi";
import { memberApi } from "@/services/memberApi";
import type { LoanEligibility } from "@/types/loan";
import type { Member } from "@/types/member";

type DetailTab = "details" | "family" | "welfare" | "loans";

type WelfareSummary = {
  balances: {
    shareCapital: number;
    weeklySavings: number;
    welfareKitty: number;
    activeLoanBalance: number;
    finesBalance: number;
  };
  welfarePaidThisMonth: number;
};

const OPEN_LOANS = ["ACTIVE", "PARTIALLY_PAID", "IN_ROLLOVER", "OVERDUE", "DEFAULTED", "RECOVERY"];
const CONTRIBUTION_PAGE_SIZE = 25;

function money(value: unknown) {
  return `KES ${Number(value ?? 0).toLocaleString("en-KE", { maximumFractionDigits: 2 })}`;
}

type ContributionRow = {
  id: string;
  contributionType: string;
  amount: number;
  periodDate: string;
  receiptNo?: string | null;
  receiptNumber?: string | null;
};

type LoanRow = {
  id: string;
  loanNumber?: string | null;
  status: string;
  requestedAmount: number;
  outstandingPrincipal?: number | null;
  totalOutstanding?: number | null;
  createdAt: string;
};

export type MemberDetailModalProps = {
  open: boolean;
  member: Member | null;
  busy?: boolean;
  canUpdate?: boolean;
  canApprove?: boolean;
  onClose: () => void;
  onEdit: (member: Member) => void;
  onApprove: (member: Member) => void;
  onSuspend: (member: Member) => void;
  onActivate: (member: Member) => void;
  onExpel: (member: Member) => void;
  onToggleRegistration: (member: Member, paid: boolean) => void;
  onResetPassword?: (member: Member) => void;
};

export function MemberDetailModal({
  open,
  member,
  busy,
  canUpdate,
  canApprove,
  onClose,
  onEdit,
  onApprove,
  onSuspend,
  onActivate,
  onExpel,
  onToggleRegistration,
  onResetPassword,
}: MemberDetailModalProps) {
  const memberId = member?.id;
  const [activeTab, setActiveTab] = useState<DetailTab>("details");
  const [detailMember, setDetailMember] = useState<Member | null>(null);
  const [summary, setSummary] = useState<WelfareSummary | null>(null);
  const [loans, setLoans] = useState<LoanRow[] | null>(null);
  const [eligibility, setEligibility] = useState<LoanEligibility | null>(null);
  const [error, setError] = useState("");
  const [contributions, setContributions] = useState<ContributionRow[]>([]);
  const [contributionTotal, setContributionTotal] = useState(0);
  const [contributionPage, setContributionPage] = useState(1);
  const [contributionSearch, setContributionSearch] = useState("");
  const [loadingContributions, setLoadingContributions] = useState(false);
  const [openLoanId, setOpenLoanId] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !memberId) return;
    let cancelled = false;
    setActiveTab("details");
    setDetailMember(null);
    setSummary(null);
    setLoans(null);
    setEligibility(null);
    setError("");
    setContributions([]);
    setContributionTotal(0);
    setContributionPage(1);
    setContributionSearch("");
    void Promise.allSettled([
      memberApi.get(memberId),
      api.get(`/members/${memberId}/welfare-summary`),
      api.get(`/members/${memberId}/loans`),
      loanApi.getEligibility(memberId),
    ]).then(([full, summaryResult, loansResult, eligibilityResult]) => {
      if (cancelled) return;
      if (full.status === "fulfilled") setDetailMember(full.value);
      if (summaryResult.status === "fulfilled")
        setSummary(summaryResult.value.data.summary ?? null);
      setLoans(loansResult.status === "fulfilled" ? (loansResult.value.data.loans ?? []) : []);
      if (eligibilityResult.status === "fulfilled") setEligibility(eligibilityResult.value);
      const failed = [full, summaryResult, loansResult].find(
        (result) => result.status === "rejected",
      );
      if (failed?.status === "rejected")
        setError(apiErrorMessage(failed.reason, "Some of this record could not be loaded."));
    });
    return () => {
      cancelled = true;
    };
  }, [open, memberId]);

  useEffect(() => {
    if (!open || !memberId || activeTab !== "welfare") return;
    let cancelled = false;
    setLoadingContributions(true);
    const timer = window.setTimeout(
      () => {
        api
          .get(`/members/${memberId}/contributions`, {
            params: {
              page: contributionPage,
              pageSize: CONTRIBUTION_PAGE_SIZE,
              search: contributionSearch.trim() || undefined,
            },
          })
          .then(({ data }) => {
            if (cancelled) return;
            const rows = (data.data ?? []) as ContributionRow[];
            setContributions(rows);
            setContributionTotal(Number(data.meta?.total ?? rows.length));
          })
          .catch((reason) => {
            if (!cancelled) setError(apiErrorMessage(reason, "Contributions could not be loaded."));
          })
          .finally(() => {
            if (!cancelled) setLoadingContributions(false);
          });
      },
      contributionSearch ? 300 : 0,
    );
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [activeTab, contributionPage, contributionSearch, memberId, open]);

  if (!member) return null;

  const current = detailMember?.id === member.id ? detailMember : member;
  const beneficiaries = current.beneficiaries?.length
    ? current.beneficiaries
    : current.beneficiaryName
      ? [
          {
            id: "primary-inline",
            memberId: current.id,
            name: current.beneficiaryName,
            phone: current.beneficiaryPhone,
            relationship: current.beneficiaryRelationship,
            allocationPercentage: 100,
            isPrimary: true,
            isActive: true,
          },
        ]
      : [];
  const terminal = ["WITHDRAWN", "EXPELLED", "DECEASED"].includes(member.status);
  const balances = summary?.balances;
  const loanBalance = (loans ?? [])
    .filter((loan) => OPEN_LOANS.includes(loan.status))
    .reduce((sum, loan) => sum + Number(loan.totalOutstanding ?? loan.outstandingPrincipal ?? 0), 0);
  const pending = <Skeleton className="h-5 w-24" />;
  const approverName = current.approvedByName ?? current.approver?.name;

  const moreActions: RowActionItem[] = [];
  if (canUpdate && onResetPassword)
    moreActions.push({
      key: "reset",
      label: "Reset password",
      icon: <TbKey className="h-4 w-4" />,
      disabled: busy,
      onClick: () => onResetPassword(member),
    });
  if (canUpdate && member.status === "ACTIVE")
    moreActions.push({
      key: "suspend",
      label: "Suspend",
      icon: <TbUserOff className="h-4 w-4" />,
      disabled: busy,
      onClick: () => onSuspend(member),
    });
  if (canUpdate && !terminal && member.status !== "PENDING")
    moreActions.push({
      key: "expel",
      label: "Expel",
      icon: <TbUserX className="h-4 w-4" />,
      variant: "danger",
      disabled: busy,
      onClick: () => onExpel(member),
    });

  return (
    <>
      <CentreModal
        open={open}
        onClose={onClose}
        variant="soft"
        size="xl"
        title="Member details"
        footerClassName="justify-between"
        footer={
          <>
            <div>
              {moreActions.length ? (
                <RowActionsMenu
                  items={moreActions}
                  size="lg"
                  ariaLabel={`More actions for ${member.name}`}
                  triggerClassName="rounded-full border"
                />
              ) : null}
            </div>
            <div className="flex flex-wrap justify-end gap-2.5">
              {canUpdate && !terminal ? (
                <Button
                  variant="secondary"
                  rounded="full"
                  icon={<TbPencil className="h-4 w-4" />}
                  onClick={() => onEdit(member)}
                >
                  Edit
                </Button>
              ) : null}
              {member.status === "PENDING" && canApprove ? (
                <Button
                  rounded="full"
                  icon={<TbUserCheck className="h-4 w-4" />}
                  disabled={busy}
                  onClick={() => onApprove(member)}
                >
                  Approve member
                </Button>
              ) : null}
              {canUpdate && member.status === "SUSPENDED" ? (
                <Button
                  rounded="full"
                  icon={<TbUserCheck className="h-4 w-4" />}
                  disabled={busy}
                  onClick={() => onActivate(member)}
                >
                  Activate
                </Button>
              ) : null}
            </div>
          </>
        }
      >
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
            <Initials name={member.name} size="lg" />
            <div className="min-w-0 flex-1 basis-48">
              <h3 className="break-words text-lg font-bold leading-tight text-ink-900">
                {member.name}
              </h3>
              <p className="mt-1 text-sm text-ink-500">
                {member.membershipNumber} · Joined {formatDate(member.dateJoined)}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <StatusBadge status={member.status}>{statusLabel(member.status)}</StatusBadge>
              <StatusBadge status={member.registrationFeePaid ? "PAID" : "PENDING"}>
                {member.registrationFeePaid ? "Registration paid" : "Registration not paid"}
              </StatusBadge>
            </div>
          </div>

          {error ? (
            <p role="alert" className="flex items-center gap-2 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
              <TbAlertTriangle className="h-4 w-4 shrink-0" />
              {error}
            </p>
          ) : null}

          <FigureStrip
            figures={[
              { label: "Share capital", value: balances ? money(balances.shareCapital) : error ? "—" : pending },
              { label: "Weekly savings", value: balances ? money(balances.weeklySavings) : error ? "—" : pending },
              {
                label: "Loan balance",
                value: loans ? money(loanBalance) : pending,
                tone: loanBalance > 0 ? "warning" : "default",
              },
              {
                label: "Unpaid fines",
                value: balances ? money(balances.finesBalance) : error ? "—" : pending,
                tone: Number(balances?.finesBalance ?? 0) > 0 ? "danger" : "default",
              },
            ]}
          />

          <SegmentedTabs<DetailTab>
            aria-label="Member record"
            value={activeTab}
            onChange={setActiveTab}
            tabs={[
              { value: "details", label: "Details" },
              { value: "family", label: "Beneficiaries & dependants" },
              { value: "welfare", label: "Welfare account" },
              { value: "loans", label: "Loans", count: loans?.length },
            ]}
          />

          {activeTab === "details" ? (
            <div className="grid gap-4 lg:grid-cols-2">
              <Panel title="Personal and contact">
                <FactList
                  facts={[
                    { label: "Phone", value: current.phone },
                    { label: "Email", value: current.email },
                    { label: "National ID or passport", value: current.idNumber },
                    { label: "Date of birth", value: current.dateOfBirth ? formatDate(current.dateOfBirth) : null },
                  ]}
                />
              </Panel>
              <Panel title="Membership">
                <FactList
                  facts={[
                    { label: "Introduced by", value: current.introducedBy?.name },
                    {
                      label: "Approved",
                      value: current.approvedAt
                        ? `${formatDate(current.approvedAt)}${approverName ? ` by ${approverName}` : ""}`
                        : "Not yet",
                    },
                    {
                      label: "Constitution",
                      value: current.constitutionAcceptedAt
                        ? `Accepted ${formatDate(current.constitutionAcceptedAt)}`
                        : "Not accepted",
                    },
                    {
                      label: "Registration fee",
                      value: member.registrationFeePaid ? (
                        "Paid"
                      ) : (
                        <span className="flex flex-wrap items-center gap-2.5">
                          Not paid
                          {canUpdate ? (
                            <Button
                              size="xs"
                              rounded="full"
                              variant="secondary"
                              disabled={busy}
                              onClick={() => onToggleRegistration(member, true)}
                            >
                              Mark as paid
                            </Button>
                          ) : null}
                        </span>
                      ),
                    },
                  ]}
                />
              </Panel>
            </div>
          ) : null}

          {activeTab === "family" ? (
            <div className="space-y-4">
              <Panel title="Beneficiaries">
                {beneficiaries.length ? (
                  <ul className="divide-y divide-ink-100">
                    {beneficiaries.map((row) => (
                      <li
                        key={row.id}
                        className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 py-3 first:pt-0 last:pb-0"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-ink-900">{row.name}</p>
                          <p className="text-xs text-ink-500">
                            {[row.relationship, row.phone].filter(Boolean).join(" · ")}
                          </p>
                        </div>
                        <p className="text-sm font-semibold tabular-nums text-ink-900">
                          {Number(row.allocationPercentage)}%
                          {row.isPrimary ? (
                            <span className="ml-2 text-xs font-medium text-ink-500">Primary</span>
                          ) : null}
                        </p>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-ink-500">No beneficiary on record.</p>
                )}
              </Panel>
              <DependantsPanel memberId={member.id} scope="admin" canVerify={canUpdate} />
            </div>
          ) : null}

          {activeTab === "welfare" ? (
            <div className="space-y-3">
              {summary ? (
                <p className="text-sm text-ink-600">
                  Paid to the welfare kitty this month:{" "}
                  <span className="font-semibold text-ink-900">{money(summary.welfarePaidThisMonth)}</span>. This is not refundable, so it is not part of the member's balance.
                </p>
              ) : null}
              <DataTable<ContributionRow>
                tableLoading={loadingContributions}
                search
                searchValue={contributionSearch}
                onSearchChange={(value) => {
                  setContributionSearch(value);
                  setContributionPage(1);
                }}
                searchPlaceholder="Search contributions"
                hasSearched={Boolean(contributionSearch)}
                columns={[
                  { header: "Contribution", render: (row) => <span className="font-semibold text-ink-900">{formatStatusLabel(row.contributionType)}</span> },
                  { header: "Period", cellClassName: "whitespace-nowrap", render: (row) => formatDate(row.periodDate) },
                  { header: "Receipt", cellClassName: "whitespace-nowrap", render: (row) => row.receiptNo ?? row.receiptNumber ?? "—" },
                  { header: "Amount", headerClassName: "text-right", cellClassName: "whitespace-nowrap text-right", render: (row) => <span className="font-semibold tabular-nums text-ink-900">{money(row.amount)}</span> },
                ]}
                rows={contributions}
                getRowKey={(row) => row.id}
                showAutoNumber
                currentPage={contributionPage}
                totalPages={Math.max(1, Math.ceil(contributionTotal / CONTRIBUTION_PAGE_SIZE))}
                onPageChange={setContributionPage}
                pageSize={CONTRIBUTION_PAGE_SIZE}
                totalItems={contributionTotal}
                startIndex={contributionTotal ? (contributionPage - 1) * CONTRIBUTION_PAGE_SIZE + 1 : 0}
                endIndex={Math.min(contributionPage * CONTRIBUTION_PAGE_SIZE, contributionTotal)}
                emptyTitle="No contributions"
                emptyMessage="Contributions recorded for this member will be listed here."
              />
            </div>
          ) : null}

          {activeTab === "loans" ? (
            <div className="space-y-4">
              {eligibility ? (
                <Panel title="Borrowing">
                  <FactList
                    columns={3}
                    facts={[
                      { label: "Most they can borrow", value: money(eligibility.maxEligible) },
                      {
                        label: "Smallest loan",
                        value: eligibility.minEligible != null ? money(eligibility.minEligible) : null,
                      },
                      {
                        label: "Turn to borrow",
                        value: !eligibility.turn
                          ? "No register in use"
                          : eligibility.turn.status === "SERVED"
                            ? `Already served in round ${eligibility.turn.roundNumber}`
                            : eligibility.turn.inTurn
                              ? "Their turn now"
                              : `${eligibility.turn.membersAhead} ahead`,
                      },
                      ...(eligibility.note ? [{ label: "Note", value: <span className="font-normal text-ink-700">{eligibility.note}</span>, wide: true }] : []),
                    ]}
                  />
                </Panel>
              ) : null}
              <DataTable<LoanRow>
                tableLoading={!loans}
                onRowClick={(row) => setOpenLoanId(row.id)}
                columns={[
                  {
                    header: "Loan",
                    render: (row) => (
                      <div>
                        <p className="whitespace-nowrap font-semibold text-ink-900">{row.loanNumber ?? row.id.slice(0, 8)}</p>
                        <p className="whitespace-nowrap text-xs text-ink-500">{formatDate(row.createdAt)}</p>
                      </div>
                    ),
                  },
                  { header: "Status", render: (row) => <StatusBadge status={row.status} /> },
                  { header: "Requested", headerClassName: "text-right", cellClassName: "whitespace-nowrap text-right", render: (row) => <span className="tabular-nums">{money(row.requestedAmount)}</span> },
                  {
                    header: "Balance",
                    headerClassName: "text-right",
                    cellClassName: "whitespace-nowrap text-right",
                    render: (row) => (
                      <span className="font-semibold tabular-nums text-ink-900">
                        {money(row.totalOutstanding ?? row.outstandingPrincipal)}
                      </span>
                    ),
                  },
                ]}
                rows={loans ?? []}
                getRowKey={(row) => row.id}
                showAutoNumber
                emptyTitle="No loans"
                emptyMessage="This member has not taken a loan."
              />
            </div>
          ) : null}
        </div>
      </CentreModal>
      <LoanDetailModal
        loanId={openLoanId}
        open={open && Boolean(openLoanId)}
        onClose={() => setOpenLoanId(null)}
        layer={210}
      />
    </>
  );
}

export default MemberDetailModal;
