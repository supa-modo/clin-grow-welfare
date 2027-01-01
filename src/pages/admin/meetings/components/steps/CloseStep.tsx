import { useCallback, useEffect, useState, type ReactNode } from "react";
import clsx from "clsx";
import {
  HiCheckCircle,
  HiDocumentText,
  HiEnvelope,
  HiLockClosed,
  HiMiniExclamationCircle,
  HiMiniExclamationTriangle,
} from "react-icons/hi2";
import { FiDownload, FiSend } from "react-icons/fi";
import { Button } from "@/components/ui/Button";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { downloadReport, getApiError, money } from "@/pages/admin/shared/adminFormatters";
import { api } from "@/services/api";
import { useUiStore } from "@/store/uiStore";
import type { MeetingRecord, MeetingStep } from "../../types";
import { dateLabel, isMeetingClosed, typeLabel } from "../../utils";

type LoanRow = {
  memberName?: string;
  loanNumber?: string | null;
  amount?: number;
  status?: string;
};

type MeetingReportSummary = {
  activeMembers?: number;
  present?: number;
  quorumRequired?: number;
  quorumMet?: boolean;
  attendance?: {
    total?: number;
    late?: number;
    absentWithApology?: number;
    absentWithoutApology?: number;
  };
  collectionTotals?: Record<string, number>;
  fines?: Array<{ amount?: number; status?: string }>;
  /** Money left after lending and the interest members share on it. */
  unlentMoney?: null | {
    carriedForward: number;
    charged: null | { principal: number; interestRate: number; interest: number; members: number; share: number };
    waiting: Array<{ amount: number; until: string }>;
    note?: string | null;
  };
  loanApplications?: LoanRow[] | number;
  resolutionDetails?: Array<{
    resolutionNumber?: string;
    title?: string;
    description?: string | null;
    decision?: string;
  }>;
};

type Readiness = {
  ready: boolean;
  quorumMet?: boolean;
  quorumRequired?: number;
  present?: number;
  activeMembers?: number;
  checks: Array<{ key: string; label: string; ok: boolean }>;
};

type Props = {
  meeting: MeetingRecord;
  busy: string;
  meetingReport: Record<string, unknown> | null;
  collectionTotals: Record<string, number>;
  onCloseMeeting: () => void;
  onSendSummary: () => void;
  onGoToStep: (step: MeetingStep) => void;
  canGoToStep: (step: MeetingStep) => boolean;
  canReopen: boolean;
  canClose: boolean;
  /** The any other business section, shown between the checks and the record. */
  aob: ReactNode;
};

/** What is left to do for a check that has not passed, and the step where it is done. */
const TO_DO: Record<string, { text: string; step: MeetingStep; link: string }> = {
  attendanceFinalized: { text: "Finalize attendance", step: "attendance", link: "Attendance" },
  attendanceComplete: { text: "Record attendance for every active member", step: "attendance", link: "Attendance" },
  collectionsFinalized: { text: "Finalize collections", step: "collections", link: "Collections" },
  postedCollections: { text: "Record at least one collection or repayment", step: "collections", link: "Collections" },
  loanRolloversResolved: { text: "Confirm or waive every due rollover", step: "repayments", link: "Repayments" },
  loanWindowClosed: { text: "Close the loan window", step: "loans", link: "Loan window" },
  loanWindowOpened: { text: "Open and close the loan window, even if no loan is given", step: "loans", link: "Loan window" },
};

const COLLECTION_ORDER = ["WEEKLY_SAVINGS", "SHARE_CAPITAL", "WELFARE_KITTY", "LOAN_REPAYMENT", "FINE_PAYMENT"];

const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);

function Panel({ title, aside, children }: { title: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <section className="overflow-hidden rounded-2xl border border-ink-200 bg-white">
      <header className="flex items-center justify-between gap-3 border-b border-ink-100 px-5 py-3">
        <h3 className="text-sm font-bold text-ink-900">{title}</h3>
        {aside}
      </header>
      {children}
    </section>
  );
}

function Figures({ items }: { items: Array<{ label: string; value: string; note?: string }> }) {
  return (
    <dl className="grid grid-cols-2 gap-px border-t border-ink-100 bg-ink-100 lg:grid-cols-4">
      {items.map((item) => (
        <div key={item.label} className="bg-white px-5 py-3.5">
          <dt className="text-xs text-ink-500">{item.label}</dt>
          <dd className="mt-0.5 font-googleflex text-lg font-extrabold tracking-wide tabular-nums text-gray-800">
            {item.value}
          </dd>
          {item.note ? <dd className="text-xs text-ink-500">{item.note}</dd> : null}
        </div>
      ))}
    </dl>
  );
}

function AttendancePanel({ summary }: { summary: MeetingReportSummary }) {
  const late = summary.attendance?.late ?? 0;
  const apology = summary.attendance?.absentWithApology ?? 0;
  const noApology = summary.attendance?.absentWithoutApology ?? 0;
  const present = summary.present ?? 0;
  const groups = [
    { label: "Present on time", count: Math.max(present - late, 0), color: "bg-primary-600" },
    { label: "Late", count: late, color: "bg-amber-500" },
    { label: "Absent with apology", count: apology, color: "bg-blue-500" },
    { label: "Absent without apology", count: noApology, color: "bg-red-500" },
  ];
  return (
    <Panel
      title="Attendance"
      aside={
        <StatusBadge status={summary.quorumMet ? "COMPLETED" : "PENDING"}>
          {summary.quorumMet ? "Quorum met" : "Quorum not met"}
        </StatusBadge>
      }
    >
      <div className="px-5 py-4">
        <div className="flex h-2 gap-0.5 overflow-hidden rounded-full bg-ink-100" aria-hidden>
          {groups.map((group) =>
            group.count ? (
              <span key={group.label} className={group.color} style={{ flexGrow: group.count }} />
            ) : null,
          )}
        </div>
        <dl className="mt-3 space-y-2 text-sm">
          {groups.map((group) => (
            <div key={group.label} className="flex items-center justify-between gap-3">
              <dt className="flex items-center gap-2 text-ink-600">
                <span className={clsx("h-2 w-2 rounded-full", group.color)} aria-hidden />
                {group.label}
              </dt>
              <dd className="font-bold tabular-nums text-ink-900">{group.count}</dd>
            </div>
          ))}
        </dl>
      </div>
    </Panel>
  );
}

function CollectionsPanel({ totals }: { totals: Record<string, number> }) {
  const keys = [...COLLECTION_ORDER, ...Object.keys(totals).filter((key) => !COLLECTION_ORDER.includes(key))];
  return (
    <Panel title="Money collected">
      <dl className="space-y-2 px-5 py-4 text-sm">
        {keys.map((key) => (
          <div key={key} className="flex items-center justify-between gap-3">
            <dt className="text-ink-600">{typeLabel(key)}</dt>
            <dd className="font-bold tabular-nums text-ink-900">{money(Number(totals[key] ?? 0))}</dd>
          </div>
        ))}
        <div className="flex items-center justify-between gap-3 border-t border-ink-100 pt-2">
          <dt className="font-bold text-ink-900">Total</dt>
          <dd className="font-extrabold tabular-nums text-primary-800">{money(sum(Object.values(totals).map(Number)))}</dd>
        </div>
      </dl>
    </Panel>
  );
}

function UnlentMoneyPanel({ unlent }: { unlent: NonNullable<MeetingReportSummary["unlentMoney"]> }) {
  const { charged, waiting, note } = unlent;
  const lines = [
    { label: "Carried to the next meeting", value: money(unlent.carriedForward) },
    ...(charged
      ? [
          { label: `One month's interest (${charged.interestRate}% of ${money(charged.principal)})`, value: money(charged.interest) },
          { label: `Each of ${charged.members} members pays`, value: money(charged.share) },
        ]
      : []),
    ...waiting.map((batch) => ({ label: `Charged earlier, not again before ${dateLabel(batch.until)}`, value: money(batch.amount) })),
  ];
  return (
    <Panel title="Money left after lending">
      <dl className="space-y-2 px-5 py-4 text-sm">
        {lines.map((line) => (
          <div key={line.label} className="flex items-center justify-between gap-3">
            <dt className="text-ink-600">{line.label}</dt>
            <dd className="whitespace-nowrap font-bold tabular-nums text-ink-900">{line.value}</dd>
          </div>
        ))}
        {!charged && note ? <p className="text-ink-600">Interest was not shared: {note}.</p> : null}
      </dl>
    </Panel>
  );
}

function LoansPanel({ loans }: { loans: LoanRow[] }) {
  return (
    <Panel title={`Loans (${loans.length})`}>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-ink-50 text-left text-xs text-ink-600">
            <tr>
              <th className="w-12 px-5 py-2 font-semibold">#</th>
              <th className="px-3 py-2 font-semibold">Member</th>
              <th className="px-3 py-2 text-right font-semibold">Amount</th>
              <th className="px-5 py-2 text-right font-semibold">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-ink-100">
            {loans.map((loan, index) => (
              <tr key={`${loan.loanNumber ?? loan.memberName}-${index}`}>
                <td className="px-5 py-2.5 tabular-nums text-ink-500">{index + 1}</td>
                <td className="px-3 py-2.5">
                  <p className="font-semibold text-ink-900">{loan.memberName ?? "Unknown member"}</p>
                  {loan.loanNumber ? <p className="text-xs text-ink-500">{loan.loanNumber}</p> : null}
                </td>
                <td className="whitespace-nowrap px-3 py-2.5 text-right font-bold tabular-nums text-ink-900">
                  {money(Number(loan.amount ?? 0))}
                </td>
                <td className="px-5 py-2.5 text-right">
                  <StatusBadge status={loan.status}>
                    {loan.status ? typeLabel(loan.status) : "Recorded"}
                  </StatusBadge>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}

export function CloseStep({
  meeting,
  busy,
  meetingReport,
  collectionTotals,
  onCloseMeeting,
  onSendSummary,
  onGoToStep,
  canGoToStep,
  canReopen,
  canClose,
  aob,
}: Props) {
  const toastError = useUiStore((s) => s.toastError);
  const [readiness, setReadiness] = useState<Readiness | null>(null);
  const [checkState, setCheckState] = useState<"loading" | "loaded" | "failed">("loading");
  const [downloading, setDownloading] = useState("");
  const closed = isMeetingClosed(meeting);

  const loadReadiness = useCallback(async () => {
    setCheckState("loading");
    try {
      const res = await api.get(`/meetings/${meeting.id}/close-readiness`);
      setReadiness(res.data.readiness ?? null);
      setCheckState(res.data.readiness ? "loaded" : "failed");
    } catch {
      setReadiness(null);
      setCheckState("failed");
    }
  }, [meeting.id]);

  useEffect(() => {
    if (!closed) void loadReadiness();
  }, [closed, loadReadiness, meeting.status]);

  const download = async (key: string) => {
    setDownloading(key);
    try {
      await downloadReport(key, "pdf", { meetingId: meeting.id });
    } catch (error) {
      toastError("Download failed", getApiError(error));
    } finally {
      setDownloading("");
    }
  };

  const documents = (
    <Panel title="Meeting record">
      <ul className="divide-y divide-ink-100">
        {[
          {
            key: "meeting-summary",
            title: "Meeting minutes",
            note: closed
              ? "Attendance, collections, fines, loans and resolutions."
              : "Written automatically. Final once the meeting is closed.",
          },
          { key: "meeting-collections", title: "Collections report", note: "Every payment recorded at this meeting." },
        ].map((item) => (
          <li key={item.key} className="flex items-center gap-3 px-5 py-3.5">
            <HiDocumentText className="h-6 w-6 shrink-0 text-red-600" aria-hidden />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-ink-900">{item.title}</p>
              <p className="text-xs text-ink-500">{item.note}</p>
            </div>
            <Button
              size="xs"
              rounded="full"
              variant="secondary"
              icon={<FiDownload />}
              aria-label={`Download ${item.title.toLowerCase()} PDF`}
              isLoading={downloading === item.key}
              disabled={Boolean(downloading)}
              onClick={() => void download(item.key)}
            >
              PDF
            </Button>
          </li>
        ))}
        {closed && meetingReport ? (
          <li className="flex items-center gap-3 px-5 py-3.5">
            <HiEnvelope className="h-6 w-6 shrink-0 text-blue-600" aria-hidden />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-ink-900">Email to members</p>
              <p className="text-xs text-ink-500">
                {meeting.summaryEmailedAt
                  ? `Sent ${new Date(meeting.summaryEmailedAt).toLocaleString("en-KE", { dateStyle: "medium", timeStyle: "short" })}`
                  : "The minutes have not been sent yet."}
              </p>
            </div>
            <Button
              size="xs"
              rounded="full"
              variant={meeting.summaryEmailedAt ? "secondary" : "primary"}
              icon={<FiSend />}
              disabled={Boolean(busy)}
              isLoading={busy === "send-summary"}
              onClick={onSendSummary}
            >
              {meeting.summaryEmailedAt ? "Resend" : "Send"}
            </Button>
          </li>
        ) : null}
      </ul>
    </Panel>
  );

  if (closed) {
    const summary = meetingReport as MeetingReportSummary | null;
    const totals = summary?.collectionTotals ?? collectionTotals;
    const loans = (Array.isArray(summary?.loanApplications) ? summary.loanApplications : []).filter(
      (loan) => !["RELEASED", "CANCELLED"].includes(loan.status ?? ""),
    );
    const fines = (summary?.fines ?? []).filter((fine) => fine.status !== "REVERSED");
    const resolutions = summary?.resolutionDetails ?? [];

    return (
      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-4">
          <section className="overflow-hidden rounded-2xl border border-ink-200 bg-white">
            <div className="flex items-center gap-3 px-5 py-4">
              <HiLockClosed className="h-7 w-7 shrink-0 text-primary-700" aria-hidden />
              <div>
                <h3 className="text-base font-bold text-ink-900">Meeting closed</h3>
                <p className="text-sm text-ink-600">
                  {meeting.closedAt
                    ? `Closed ${new Date(meeting.closedAt).toLocaleString("en-KE", { dateStyle: "medium", timeStyle: "short" })}. `
                    : ""}
                  {canReopen
                    ? "Reopen it to make corrections."
                    : "Only the Chairperson or Secretary can reopen it."}
                </p>
              </div>
            </div>
            {summary ? (
              <Figures
                items={[
                  {
                    label: "Members present",
                    value: `${summary.present ?? 0} of ${summary.activeMembers ?? 0}`,
                    note: `${summary.quorumRequired ?? 0} needed for quorum`,
                  },
                  { label: "Total collected", value: money(sum(Object.values(totals).map(Number))) },
                  {
                    label: "Loans",
                    value: money(sum(loans.map((loan) => Number(loan.amount ?? 0)))),
                    note: `${loans.length} ${loans.length === 1 ? "member" : "members"}`,
                  },
                  {
                    label: "Fines charged",
                    value: money(sum(fines.map((fine) => Number(fine.amount ?? 0)))),
                    note: `${fines.length} ${fines.length === 1 ? "fine" : "fines"}`,
                  },
                ]}
              />
            ) : null}
          </section>
          <div className="grid gap-4 md:grid-cols-2">
            {summary ? <AttendancePanel summary={summary} /> : null}
            <CollectionsPanel totals={totals} />
          </div>
          {loans.length ? <LoansPanel loans={loans} /> : null}
          {summary?.unlentMoney ? <UnlentMoneyPanel unlent={summary.unlentMoney} /> : null}
          {resolutions.length ? (
            <Panel title={`Resolutions (${resolutions.length})`}>
              <ul className="divide-y divide-ink-100">
                {resolutions.map((resolution, index) => (
                  <li
                    key={`${resolution.resolutionNumber ?? "resolution"}-${index}`}
                    className="flex items-start justify-between gap-4 px-5 py-3"
                  >
                    <div className="min-w-0 text-sm">
                      <p className="font-semibold text-ink-900">{resolution.title ?? "Untitled resolution"}</p>
                      {resolution.resolutionNumber ? (
                        <p className="text-xs text-ink-500">{resolution.resolutionNumber}</p>
                      ) : null}
                      {resolution.description ? <p className="mt-1 text-ink-600">{resolution.description}</p> : null}
                    </div>
                    <StatusBadge status={resolution.decision}>{typeLabel(resolution.decision ?? "RECORDED")}</StatusBadge>
                  </li>
                ))}
              </ul>
            </Panel>
          ) : null}
        </div>
        <div className="min-w-0 space-y-4">
          {documents}
          {aob}
        </div>
      </div>
    );
  }

  // Quorum does not stop a meeting from closing, so it is shown as a note instead of a check.
  const checks = (readiness?.checks ?? []).filter((check) => check.key !== "quorumMet");
  const left = checks.filter((check) => !check.ok).length;
  const ready = readiness?.ready ?? canClose;
  const reservations = (meeting.loanWindows ?? [])
    .flatMap((window) => window.reservations ?? [])
    .filter((reservation) => !["RELEASED", "CANCELLED"].includes(reservation.status));
  const resolutionCount = meeting.resolutions?.length ?? 0;

  return (
    <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
      <div className="min-w-0 space-y-4">
        <section className="overflow-hidden rounded-2xl border border-ink-200 bg-white">
          <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-4">
            <div className="flex min-w-0 items-center gap-3">
              {ready ? (
                <HiCheckCircle className="h-8 w-8 shrink-0 text-primary-700" aria-hidden />
              ) : (
                <HiMiniExclamationCircle className="h-8 w-8 shrink-0 text-amber-600" aria-hidden />
              )}
              <div>
                <h3 className="text-base font-bold text-ink-900">
                  {checkState === "loading"
                    ? "Checking the meeting"
                    : ready
                      ? "Ready to close"
                      : left
                        ? `${left} ${left === 1 ? "item" : "items"} left before closing`
                        : "This meeting cannot be closed yet"}
                </h3>
                <p className="text-sm text-ink-600">Closing locks the records and writes the minutes.</p>
              </div>
            </div>
            <Button
              size="md"
              rounded="full"
              icon={<HiLockClosed />}
              disabled={Boolean(busy) || checkState === "loading" || !ready}
              onClick={onCloseMeeting}
            >
              Close meeting
            </Button>
          </div>

          {checkState === "failed" ? (
            <div className="flex items-center justify-between gap-3 border-t border-ink-100 px-5 py-3 text-sm text-ink-700">
              The closing checks could not be loaded.
              <Button size="xs" rounded="full" variant="secondary" onClick={() => void loadReadiness()}>
                Try again
              </Button>
            </div>
          ) : null}

          {checks.length ? (
            <ul className="grid gap-x-8 gap-y-2.5 border-t border-ink-100 px-5 py-4 md:grid-cols-2">
              {checks.map((check) => {
                const todo = check.ok ? undefined : TO_DO[check.key];
                return (
                  <li key={check.key} className="flex items-center gap-2.5 text-sm">
                    {check.ok ? (
                      <HiCheckCircle className="h-5 w-5 shrink-0 text-primary-600" aria-label="Done" />
                    ) : (
                      <HiMiniExclamationCircle className="h-5 w-5 shrink-0 text-amber-600" aria-label="Not done" />
                    )}
                    <span className={check.ok ? "text-ink-700" : "font-semibold text-ink-900"}>
                      {todo?.text ?? check.label}
                    </span>
                    {todo && canGoToStep(todo.step) ? (
                      <button
                        type="button"
                        className="ml-auto shrink-0 cursor-pointer text-xs font-bold text-blue-700 hover:underline"
                        onClick={() => onGoToStep(todo.step)}
                      >
                        Go to {todo.link}
                      </button>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          ) : null}

          {readiness?.quorumMet === false ? (
            <p className="flex items-start gap-2.5 border-t border-amber-200 bg-amber-50 px-5 py-3 text-sm text-amber-900">
              <HiMiniExclamationTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden />
              Quorum was not met. You can still close the meeting, but record the reason under any other business.
            </p>
          ) : null}

          <Figures
            items={[
              {
                label: "Members present",
                value: readiness ? `${readiness.present ?? 0} of ${readiness.activeMembers ?? 0}` : "Not available",
                note: readiness ? `${readiness.quorumRequired ?? 0} needed for quorum` : undefined,
              },
              { label: "Total collected", value: money(sum(Object.values(collectionTotals).map(Number))) },
              {
                label: "Loans",
                value: money(sum(reservations.map((reservation) => Number(reservation.amount)))),
                note: `${reservations.length} ${reservations.length === 1 ? "member" : "members"}`,
              },
              { label: "Resolutions", value: String(resolutionCount) },
            ]}
          />
        </section>
        {aob}
      </div>
      {documents}
    </div>
  );
}
