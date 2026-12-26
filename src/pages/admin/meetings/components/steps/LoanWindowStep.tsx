import { Children, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { FiCornerDownRight, FiInbox, FiLock, FiPlay, FiRefreshCw, FiUsers } from "react-icons/fi";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { CenteredDialog } from "@/components/ui/CenteredDialog";
import Checkbox from "@/components/ui/Checkbox";
import { SegmentedTabs } from "@/components/ui/SegmentedTabs";
import { Spinner } from "@/components/ui/Feedback";
import { hasPermission } from "@/components/ProtectedRoute";
import { GiveLoanModal } from "@/components/lending/GiveLoanModal";
import { RotationRegister } from "@/components/lending/RotationRegister";
import { getApiError, money } from "@/pages/admin/shared/adminFormatters";
import { lendingApi } from "@/services/lendingApi";
import { useAuthStore } from "@/store/auth";
import { useUiStore } from "@/store/uiStore";
import type { LendingBoard, LendingMember, ReserveLoanInput } from "@/types/lending";
import { isCollectionsFinalized, isMeetingClosed } from "../../utils";
import type { LoanPool, LoanReservation, MeetingRecord, MeetingRoster } from "../../types";
import { LoanInProgressCard } from "../LoanInProgressCard";

type Props = {
  meeting: MeetingRecord;
  roster: MeetingRoster | null;
  pool: LoanPool | null;
  busy: string;
  activeLoanWindow?: NonNullable<MeetingRecord["loanWindows"]>[number];
  onOpenWindow: () => void;
  onCloseWindow: (id: string, options?: { carryOverRemaining?: boolean; skipConfirm?: boolean }) => void;
  onReopenWindow?: (id: string) => void;
  onChangeAmount: (reservation: LoanReservation, amount: number, reason?: string) => Promise<boolean>;
  onReleaseReservation: (reservation: LoanReservation) => void;
  onReserve: (input: ReserveLoanInput) => Promise<boolean>;
  onRefreshPool: () => void;
  unclaimedCarryover?: number;
  unclaimedOutside?: number;
  onLoanAction: (loan: NonNullable<LoanReservation["loan"]>, label: string, runner: () => Promise<unknown>) => void;
};

type View = "register" | "loans";

function HeroButton({
  icon,
  loading,
  disabled,
  onClick,
  children,
}: {
  icon: ReactNode;
  loading?: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      disabled={disabled || loading}
      onClick={onClick}
      className="inline-flex h-8 items-center gap-1.5 rounded-full bg-white px-4 text-[0.875rem] font-bold text-ink-900 transition hover:bg-white/90 disabled:cursor-not-allowed disabled:opacity-60"
    >
      {loading ? <Spinner /> : icon}
      {children}
    </button>
  );
}

function LoansList({ children }: { children: ReactNode }) {
  return Children.count(children) ? (
    <ul className="grid gap-3 xl:grid-cols-2">{children}</ul>
  ) : (
    <p className="rounded-2xl border border-dashed border-ink-200 bg-white px-4 py-10 text-center text-sm text-ink-600">
      No loans have been given in this meeting.
    </p>
  );
}

function Notice({ children }: { children: ReactNode }) {
  return <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">{children}</p>;
}

export function LoanWindowStep({
  meeting,
  roster,
  pool,
  busy,
  activeLoanWindow,
  onOpenWindow,
  onCloseWindow,
  onReopenWindow,
  onChangeAmount,
  onReleaseReservation,
  onReserve,
  onRefreshPool,
  unclaimedCarryover = 0,
  unclaimedOutside = 0,
  onLoanAction,
}: Props) {
  const user = useAuthStore((s) => s.user);
  const toastSuccess = useUiStore((s) => s.toastSuccess);
  const toastError = useUiStore((s) => s.toastError);
  const [board, setBoard] = useState<LendingBoard | null>(null);
  const [boardError, setBoardError] = useState("");
  const [selected, setSelected] = useState<string | null>(null);
  const [showClose, setShowClose] = useState(false);
  const [carryOver, setCarryOver] = useState(false);
  const [view, setView] = useState<View>("register");
  const request = useRef(0);

  const closed = isMeetingClosed(meeting);
  const blocked = Boolean(busy) || closed;
  const lendingClosed = Boolean(roster?.lendingClosed || roster?.collectionsPaused || pool?.lendingClosed);
  const windowOpen = activeLoanWindow?.status === "OPEN";
  const windowClosed = activeLoanWindow?.status === "CLOSED";
  const collectionsFinalized = isCollectionsFinalized(meeting);
  const reservations = activeLoanWindow?.reservations ?? [];
  const live = reservations.filter((row) => row.status !== "RELEASED");
  const available = Math.max(0, pool?.remainingAmount ?? 0);

  const loadBoard = useCallback(async () => {
    const id = ++request.current;
    try {
      const next = await lendingApi.forMeeting(meeting.id);
      if (id !== request.current) return;
      setBoard(next);
      setBoardError("");
    } catch (error) {
      if (id === request.current) setBoardError(getApiError(error));
    }
  }, [meeting.id]);

  // Limits and turns change whenever a loan or the pool does.
  const changes = `${reservations.map((row) => `${row.id}:${row.status}:${row.amount}:${row.loan?.status}`).join("|")}#${pool?.remainingAmount}#${activeLoanWindow?.status}`;
  useEffect(() => {
    // The register shows today's turns, which say nothing about a closed meeting.
    if (!closed) void loadBoard();
  }, [closed, loadBoard, changes]);

  const byMember = new Map((board?.members ?? []).map((member) => [member.memberId, member]));
  const next = board?.rotation ? board.members.find((member) => member.inTurn && member.eligible && !member.reserved && member.status === "WAITING") : undefined;
  const canGive = windowOpen && !lendingClosed && !closed && available > 0;
  const giveLoan = (member: LendingMember) => setSelected(member.memberId);

  const paidOut = pool?.committedAmount ?? 0;
  const inProgress = pool?.reservedAmount ?? 0;
  const total = pool?.totalLoanablePool ?? 0;
  const share = (value: number) => (total > 0 ? `${Math.min(100, (value / total) * 100)}%` : "0%");
  const sources = [
    { label: "From this meeting", value: pool?.collectionsPosted ?? 0, icon: <FiUsers /> },
    { label: "From the previous meeting", value: pool?.carriedForwardAmount ?? 0, icon: <FiCornerDownRight /> },
    { label: "From outside meetings", value: pool?.outsideMeetingAmount ?? 0, icon: <FiInbox /> },
  ];

  const loans = (
    <LoansList>
      {[...live, ...reservations.filter((row) => row.status === "RELEASED")].map((reservation) => (
        <LoanInProgressCard
          key={reservation.id}
          reservation={reservation}
          limits={byMember.get(reservation.memberId)}
          available={available}
          busy={blocked}
          readOnly={closed}
          lendingClosed={lendingClosed}
          onChangeAmount={onChangeAmount}
          onRelease={onReleaseReservation}
          onLoanAction={onLoanAction}
        />
      ))}
    </LoansList>
  );

  return (
    <div className="space-y-4">
      <section
        className={`rounded-3xl p-5 text-white shadow-sm lg:p-6 ${
          windowOpen
            ? "bg-[linear-gradient(135deg,#1261F3,#0A4BD0)]"
            : "bg-[linear-gradient(135deg,#566279,#38435A)]"
        }`}
      >
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5">
              <h3 className="text-sm font-semibold text-white/90">
                {windowClosed || closed ? "Left in the pool" : "Available to lend"}
              </h3>
              <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-xs font-bold">
                {windowOpen ? "Open" : windowClosed ? "Closed" : closed ? "Not opened" : "Not open yet"}
              </span>
            </div>
            <p className="mt-1.5 font-google text-4xl font-extrabold tracking-tight tabular-nums">{money(available)}</p>
          </div>
          {closed ? null : (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                aria-label="Refresh"
                title="Refresh"
                disabled={Boolean(busy)}
                onClick={() => {
                  onRefreshPool();
                  void loadBoard();
                }}
                className="grid h-8 w-8 place-items-center rounded-full bg-white/15 transition hover:bg-white/25 disabled:opacity-60"
              >
                <FiRefreshCw className="h-3.5 w-3.5" />
              </button>
              {!windowOpen && !windowClosed ? (
                <HeroButton
                  icon={<FiPlay />}
                  disabled={blocked || lendingClosed || !collectionsFinalized}
                  loading={busy === "loan-window/open"}
                  onClick={onOpenWindow}
                >
                  Open loan window
                </HeroButton>
              ) : null}
              {windowClosed && onReopenWindow && hasPermission(user, "officialsPortal.meetings.adminOverride") ? (
                <HeroButton icon={<FiPlay />} disabled={blocked || lendingClosed} onClick={() => onReopenWindow(activeLoanWindow!.id)}>
                  Reopen window
                </HeroButton>
              ) : null}
              {windowOpen ? (
                <HeroButton
                  icon={<FiLock />}
                  disabled={Boolean(busy)}
                  onClick={() => {
                    setCarryOver(!lendingClosed && available > 0);
                    setShowClose(true);
                  }}
                >
                  Close window
                </HeroButton>
              ) : null}
            </div>
          )}
        </div>

        <div className="mt-5 flex h-3 overflow-hidden rounded-full bg-white/20" aria-hidden>
          <div className="bg-white transition-[width] duration-500" style={{ width: share(paidOut) }} />
          <div className="bg-white/55 transition-[width] duration-500" style={{ width: share(inProgress) }} />
        </div>
        <dl className="mt-3 flex flex-wrap gap-x-8 gap-y-2 text-sm">
          {[
            { label: "Paid out", value: paidOut, dot: "bg-white" },
            { label: "In progress", value: inProgress, dot: "bg-white/55" },
            { label: "Total pool", value: total, dot: "" },
          ].map((item) => (
            <div key={item.label} className="flex items-center gap-2">
              {item.dot ? <span className={`h-2.5 w-2.5 rounded-full ${item.dot}`} aria-hidden /> : null}
              <dt className="text-white/85">{item.label}</dt>
              <dd className="font-bold tabular-nums">{money(item.value)}</dd>
            </div>
          ))}
        </dl>
      </section>

      <div className={`grid gap-4 ${next && canGive ? "lg:grid-cols-2" : ""}`}>
        {next && canGive ? (
          <section className="flex flex-wrap items-center gap-4 rounded-2xl border border-ink-200 bg-white p-4">
            <Avatar name={next.name} />
            <div className="min-w-0 flex-1 basis-48">
              <p className="text-xs font-semibold text-green-700">Next on the register</p>
              <p className="font-bold text-ink-900">{next.name}</p>
              <p className="text-xs text-ink-600">
                {available < next.minimum
                  ? `Minimum ${money(next.minimum)}, but only ${money(available)} is available. The Group may approve a lower amount.`
                  : `Can borrow ${money(next.minimum)} to ${money(Math.min(next.maximum, available))}.`}
              </p>
            </div>
            <Button size="sm" rounded="full" disabled={blocked} onClick={() => giveLoan(next)}>
              Give loan
            </Button>
          </section>
        ) : null}
        <section className="rounded-2xl border border-ink-200 bg-white p-4" aria-label="Where the money came from">
          <dl className="grid gap-3 sm:grid-cols-3">
            {sources.map((source) => (
              <div key={source.label} className="flex items-center gap-2.5">
                <span className="text-lg text-secondary-600" aria-hidden>
                  {source.icon}
                </span>
                <div>
                  <dt className="text-xs text-ink-500">{source.label}</dt>
                  <dd className="font-bold tabular-nums text-ink-900">{money(source.value)}</dd>
                </div>
              </div>
            ))}
          </dl>
          <p className="mt-2.5 text-xs text-ink-500">Share capital, savings, repayments and fines. Welfare kitty is not included.</p>
        </section>
      </div>

      {closed ? null : (
        <>
          {!collectionsFinalized ? <Notice>Finalize collections before opening the loan window.</Notice> : null}
          {unclaimedCarryover > 0.01 && !windowOpen && !lendingClosed ? (
            <Notice>{money(unclaimedCarryover)} from the previous meeting joins the pool when the loan window opens.</Notice>
          ) : null}
          {unclaimedOutside > 0.01 && !windowOpen && !lendingClosed ? (
            <Notice>
              {money(unclaimedOutside)} recorded outside meetings joins the pool {windowClosed ? "at the next meeting" : "when the loan window opens"}.
            </Notice>
          ) : null}
          {windowOpen && !lendingClosed && available <= 0 ? <Notice>All the money in the pool has been lent or reserved.</Notice> : null}
        </>
      )}

      {closed ? (
        <section className="space-y-3">
          <h3 className="font-bold text-ink-900">Loans in this meeting ({live.length})</h3>
          {loans}
        </section>
      ) : (
        <>
          <SegmentedTabs<View>
            tabs={[
              { value: "register", label: "Rotation register" },
              { value: "loans", label: "Loans in this meeting", count: live.length },
            ]}
            value={view}
            onChange={setView}
            variant="line"
            compact
            aria-label="Loan window"
          />
          {view === "loans" ? (
            loans
          ) : board ? (
            <RotationRegister board={board} onBoard={setBoard} meetingId={meeting.id} disabled={blocked} onGiveLoan={canGive ? giveLoan : undefined} />
          ) : boardError ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
              <p>The rotation register could not be loaded. {boardError}</p>
              <Button size="sm" rounded="full" variant="secondary" onClick={() => void loadBoard()}>
                Try again
              </Button>
            </div>
          ) : (
            <div className="flex justify-center py-10">
              <Spinner />
            </div>
          )}
        </>
      )}

      <GiveLoanModal
        member={selected ? byMember.get(selected) ?? null : null}
        available={available}
        busy={Boolean(busy)}
        onClose={() => setSelected(null)}
        onExchange={async (memberId, otherMemberId) => {
          try {
            setBoard(await lendingApi.exchange({ memberId, otherMemberId, meetingId: meeting.id }));
            toastSuccess("Turns exchanged");
            return true;
          } catch (error) {
            toastError("Turns not exchanged", getApiError(error));
            return false;
          }
        }}
        onReserve={async (input) => {
          const saved = await onReserve(input);
          // The loan now needs verifying, approving and paying out.
          if (saved) setView("loans");
          return saved;
        }}
      />

      <CenteredDialog
        open={showClose}
        title="Close loan window?"
        description="No more loans can be given after closing."
        confirmLabel="Close window"
        confirmDisabled={Boolean(busy)}
        onConfirm={() => {
          setShowClose(false);
          onCloseWindow(activeLoanWindow!.id, { carryOverRemaining: carryOver, skipConfirm: true });
        }}
        onClose={() => setShowClose(false)}
      >
        <div className="flex items-center justify-between rounded-2xl bg-ink-50 px-4 py-3 text-sm">
          <span className="text-ink-600">Left in the pool</span>
          <span className="font-bold tabular-nums text-ink-900">{money(available)}</span>
        </div>
        {!lendingClosed && available > 0 ? (
          <Checkbox checked={carryOver} onChange={setCarryOver} label={`Carry ${money(available)} to the next meeting`} />
        ) : null}
      </CenteredDialog>
    </div>
  );
}
