import { useCallback, useEffect, useRef, useState } from "react";
import { FiPlay, FiRefreshCw, FiXCircle } from "react-icons/fi";
import { Button } from "@/components/ui/Button";
import { CentreModal } from "@/components/ui/CentreModal";
import { Spinner } from "@/components/ui/Feedback";
import { hasPermission } from "@/components/ProtectedRoute";
import { GiveLoanModal } from "@/components/lending/GiveLoanModal";
import { RotationRegister } from "@/components/lending/RotationRegister";
import { getApiError, money } from "@/pages/admin/shared/adminFormatters";
import { lendingApi } from "@/services/lendingApi";
import { useAuthStore } from "@/store/auth";
import { useUiStore } from "@/store/uiStore";
import type { LendingBoard, LendingMember, ReserveLoanInput } from "@/types/lending";
import { isCollectionsFinalized } from "../../utils";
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

function Notice({ children }: { children: React.ReactNode }) {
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
  const request = useRef(0);

  const blocked = Boolean(busy) || meeting.status === "CLOSED";
  const lendingClosed = Boolean(roster?.lendingClosed || roster?.collectionsPaused || pool?.lendingClosed);
  const windowOpen = activeLoanWindow?.status === "OPEN";
  const windowClosed = activeLoanWindow?.status === "CLOSED";
  const collectionsFinalized = isCollectionsFinalized(meeting);
  const reservations = activeLoanWindow?.reservations ?? [];
  const live = reservations.filter((row) => row.status !== "RELEASED");
  const released = reservations.length - live.length;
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
    void loadBoard();
  }, [loadBoard, changes]);

  const byMember = new Map((board?.members ?? []).map((member) => [member.memberId, member]));
  const next = board?.rotation ? board.members.find((member) => member.inTurn && member.eligible && !member.reserved && member.status === "WAITING") : undefined;
  const canGive = windowOpen && !lendingClosed && meeting.status !== "CLOSED" && available > 0;
  const giveLoan = (member: LendingMember) => setSelected(member.memberId);

  const stats = [
    { label: windowClosed ? "Left over" : "Available to lend", value: available, strong: true },
    { label: "In progress", value: pool?.reservedAmount ?? 0 },
    { label: "Paid out", value: pool?.committedAmount ?? 0 },
    { label: "Total pool", value: pool?.totalLoanablePool ?? 0 },
  ];
  const extras = [
    (pool?.carriedForwardAmount ?? 0) > 0 ? `${money(pool?.carriedForwardAmount)} from the previous meeting` : null,
    (pool?.outsideMeetingAmount ?? 0) > 0 ? `${money(pool?.outsideMeetingAmount)} recorded outside meetings` : null,
  ].filter(Boolean);

  return (
    <div className="space-y-5">
      <section className="rounded-xl border border-ink-100 bg-white p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="font-bold text-ink-900">
              {windowOpen ? "Loan window open" : windowClosed ? "Loan window closed" : "Loan window not open"}
            </h3>
            <p className="text-sm text-ink-600">
              Share capital, savings, repayments and fines from this meeting. Welfare kitty is not included.
              {extras.length ? ` Includes ${extras.join(" and ")}.` : ""}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="secondary"
              icon={<FiRefreshCw />}
              disabled={Boolean(busy)}
              onClick={() => {
                onRefreshPool();
                void loadBoard();
              }}
            >
              Refresh
            </Button>
            {!windowOpen && !windowClosed ? (
              <Button
                size="sm"
                icon={<FiPlay />}
                disabled={blocked || lendingClosed || !collectionsFinalized}
                isLoading={busy === "loan-window/open"}
                loadingText="Opening..."
                onClick={onOpenWindow}
              >
                Open loan window
              </Button>
            ) : null}
            {windowClosed && onReopenWindow && hasPermission(user, "officialsPortal.meetings.adminOverride") ? (
              <Button size="sm" variant="secondary" icon={<FiPlay />} disabled={blocked || lendingClosed} onClick={() => onReopenWindow(activeLoanWindow!.id)}>
                Reopen
              </Button>
            ) : null}
            {windowOpen ? (
              <Button
                size="sm"
                variant="secondary"
                icon={<FiXCircle />}
                disabled={Boolean(busy)}
                onClick={() => {
                  setCarryOver(!lendingClosed && available > 0);
                  setShowClose(true);
                }}
              >
                Close window
              </Button>
            ) : null}
          </div>
        </div>
        <dl className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4">
          {stats.map((stat) => (
            <div key={stat.label} className={`rounded-lg p-3 ${stat.strong ? "bg-ink-900 text-white" : "bg-ink-50 text-ink-900"}`}>
              <dt className={`text-xs ${stat.strong ? "text-white/70" : "text-ink-500"}`}>{stat.label}</dt>
              <dd className="mt-0.5 font-bold">{money(stat.value)}</dd>
            </div>
          ))}
        </dl>
      </section>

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

      {next && canGive ? (
        <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-green-600/30 bg-green-50 p-4">
          <div>
            <p className="text-xs font-semibold text-green-700">Next on the register</p>
            <p className="font-bold text-ink-900">{next.name}</p>
            <p className="text-sm text-ink-600">
              {available < next.minimum
                ? `Minimum ${money(next.minimum)}, but only ${money(available)} is available. The Group may approve a lower amount.`
                : `Can borrow ${money(next.minimum)} to ${money(Math.min(next.maximum, available))}.`}
            </p>
          </div>
          <Button size="sm" disabled={blocked} onClick={() => giveLoan(next)}>
            Give loan
          </Button>
        </section>
      ) : null}

      {live.length || released ? (
        <section className="space-y-3">
          <h3 className="font-bold text-ink-900">Loans in this meeting</h3>
          <ul className="space-y-3">
            {[...live, ...reservations.filter((row) => row.status === "RELEASED")].map((reservation) => (
              <LoanInProgressCard
                key={reservation.id}
                reservation={reservation}
                limits={byMember.get(reservation.memberId)}
                available={available}
                busy={blocked}
                lendingClosed={lendingClosed}
                onChangeAmount={onChangeAmount}
                onRelease={onReleaseReservation}
                onLoanAction={onLoanAction}
              />
            ))}
          </ul>
        </section>
      ) : null}

      {board ? (
        <RotationRegister board={board} onBoard={setBoard} meetingId={meeting.id} disabled={blocked} onGiveLoan={canGive ? giveLoan : undefined} />
      ) : boardError ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          <p>The rotation register could not be loaded. {boardError}</p>
          <Button size="sm" variant="secondary" onClick={() => void loadBoard()}>
            Try again
          </Button>
        </div>
      ) : (
        <div className="flex justify-center py-10">
          <Spinner />
        </div>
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
        onReserve={onReserve}
      />

      <CentreModal
        open={showClose}
        title="Close loan window?"
        subtitle="No more loans can be given after closing."
        size="md"
        onClose={() => setShowClose(false)}
        footer={
          <>
            <Button size="sm" variant="secondary" onClick={() => setShowClose(false)}>
              Cancel
            </Button>
            <Button
              size="sm"
              variant="secondary2"
              disabled={Boolean(busy)}
              onClick={() => {
                setShowClose(false);
                onCloseWindow(activeLoanWindow!.id, { carryOverRemaining: carryOver, skipConfirm: true });
              }}
            >
              Close window
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <p className="text-sm text-ink-600">
            Left in the pool: <span className="font-bold text-ink-900">{money(available)}</span>
          </p>
          {!lendingClosed && available > 0 ? (
            <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-ink-100 bg-ink-50 p-3 text-sm">
              <input type="checkbox" className="mt-0.5" checked={carryOver} onChange={(e) => setCarryOver(e.target.checked)} />
              <span className="font-semibold text-ink-900">Carry {money(available)} to the next meeting</span>
            </label>
          ) : null}
        </div>
      </CentreModal>
    </div>
  );
}
