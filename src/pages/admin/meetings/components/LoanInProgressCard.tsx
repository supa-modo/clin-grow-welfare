import { useState } from "react";
import clsx from "clsx";
import { FiCheck } from "react-icons/fi";
import { Avatar } from "@/components/ui/Avatar";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Button } from "@/components/ui/Button";
import { CentreModal } from "@/components/ui/CentreModal";
import Input from "@/components/ui/Input";
import { hasPermission } from "@/components/ProtectedRoute";
import { money } from "@/pages/admin/shared/adminFormatters";
import { loanApi } from "@/services/loanApi";
import { useAuthStore } from "@/store/auth";
import type { LendingMember } from "@/types/lending";
import type { LoanReservation } from "../types";

const STEPS = ["Reserved", "Verified", "Approved", "Paid out"];

function stepsDone(status?: string) {
  if (status === "SUBMITTED") return 1;
  if (["PENDING_MEETING_APPROVAL", "UNDER_REVIEW", "AGREEMENT_PENDING"].includes(status ?? "")) return 2;
  if (status === "READY_FOR_DISBURSEMENT") return 3;
  return 4;
}

export function LoanInProgressCard({
  reservation,
  limits,
  available,
  busy,
  readOnly = false,
  lendingClosed,
  onChangeAmount,
  onRelease,
  onLoanAction,
}: {
  reservation: LoanReservation;
  limits?: LendingMember;
  /** Money left in the pool, not counting this loan. */
  available: number;
  busy: boolean;
  /** Shows the loan without any actions. */
  readOnly?: boolean;
  lendingClosed: boolean;
  onChangeAmount: (reservation: LoanReservation, amount: number, reason?: string) => Promise<boolean>;
  onRelease: (reservation: LoanReservation) => void;
  onLoanAction: (loan: NonNullable<LoanReservation["loan"]>, label: string, runner: () => Promise<unknown>) => void;
}) {
  const user = useAuthStore((s) => s.user);
  const [editing, setEditing] = useState(false);
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const loan = reservation.loan;
  const released = reservation.status === "RELEASED" || loan?.status === "REJECTED";
  const open = reservation.status === "RESERVED" && !released;
  const done = released ? 0 : stepsDone(loan?.status);
  const canApprove = hasPermission(user, "officialsPortal.loans.approve");
  const minimum = limits?.minimum ?? Number(reservation.minimumAmount ?? 0);
  const maximum = limits?.maximum;
  const value = Number(amount);
  const limit = available + Number(reservation.amount);
  const error = !amount.trim()
    ? undefined
    : !(value > 0)
      ? "Enter a valid amount."
      : maximum !== undefined && value > maximum
        ? `The maximum is ${money(maximum)}.`
        : value > limit
          ? `Only ${money(limit)} is available.`
          : undefined;
  const belowMinimum = value > 0 && value < minimum;

  const waitingFor = !loan || !open || lendingClosed
    ? null
    : loan.status === "SUBMITTED" && !hasPermission(user, "officialsPortal.loans.verify")
      ? "Waiting for the Treasurer to verify."
      : ["PENDING_MEETING_APPROVAL", "UNDER_REVIEW"].includes(loan.status) && !canApprove
        ? "Waiting for the Chairperson or Secretary to approve."
        : loan.status === "READY_FOR_DISBURSEMENT" && !hasPermission(user, "officialsPortal.loans.disburse")
          ? "Waiting for the Treasurer to pay out."
          : null;

  return (
    <li className={clsx("flex flex-col rounded-2xl border border-ink-200 bg-white p-4", released && "opacity-70")}>
      <div className="flex items-start gap-3">
        <span className="shrink-0">
          <Avatar name={reservation.member?.name ?? "Member"} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-bold text-ink-900">{reservation.member?.name ?? "Member"}</p>
          {loan?.loanNumber ? <p className="text-xs text-ink-500">{loan.loanNumber}</p> : null}
        </div>
        <div className="text-right">
          <p className="font-google text-lg font-extrabold tabular-nums text-ink-900">{money(reservation.amount)}</p>
          {released ? <StatusBadge variant="success">Released</StatusBadge> : null}
        </div>
      </div>
      {reservation.minimumOverrideReason ? (
        <p className="mt-2 text-xs text-ink-500">Below the minimum: {reservation.minimumOverrideReason}</p>
      ) : null}
      {reservation.turnReason ? (
        <p className="mt-1 text-xs text-ink-500">
          {reservation.turnType === "EMERGENCY" ? "Emergency" : "Out of turn"}: {reservation.turnReason}
        </p>
      ) : null}
      {released ? null : (
        <ol className="isolate mt-4 grid grid-cols-4" aria-label="Loan progress">
          {STEPS.map((label, index) => {
            const complete = index < done;
            return (
              <li key={label} className="relative flex flex-col items-center gap-1.5">
                {index > 0 ? (
                  <span
                    aria-hidden
                    className={clsx("absolute right-1/2 top-[0.6rem] h-0.5 w-full", complete ? "bg-primary-600" : "bg-ink-200")}
                  />
                ) : null}
                <span
                  className={clsx(
                    "relative z-10 grid h-5 w-5 place-items-center rounded-full text-[0.75rem] font-bold",
                    complete ? "bg-primary-600 text-white" : "border-2 border-ink-200 bg-white text-ink-500",
                  )}
                >
                  {complete ? <FiCheck className="h-3 w-3" aria-hidden /> : index + 1}
                </span>
                <span className={clsx("text-xs", complete ? "font-semibold text-ink-900" : "text-ink-500")}>
                  {label}
                  <span className="sr-only">{complete ? " (done)" : " (to do)"}</span>
                </span>
              </li>
            );
          })}
        </ol>
      )}
      {loan && open && !readOnly ? (
        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-ink-100 pt-3">
          {!lendingClosed && loan.status === "SUBMITTED" && hasPermission(user, "officialsPortal.loans.verify") ? (
            <Button size="xs" rounded="full" disabled={busy} onClick={() => onLoanAction(loan, "verification", () => loanApi.verify(loan.id))}>
              Verify
            </Button>
          ) : null}
          {!lendingClosed && ["PENDING_MEETING_APPROVAL", "UNDER_REVIEW"].includes(loan.status) && canApprove ? (
            <Button size="xs" rounded="full" disabled={busy} onClick={() => onLoanAction(loan, "approval", () => loanApi.approve(loan.id, Number(reservation.amount)))}>
              Approve
            </Button>
          ) : null}
          {/* Loans started before agreements moved to signing on paper. */}
          {!lendingClosed && loan.status === "AGREEMENT_PENDING" && !loan.chairpersonAuthorizedAt && canApprove ? (
            <Button size="xs" rounded="full" disabled={busy} onClick={() => onLoanAction(loan, "chair authorization", () => loanApi.authorizeAgreement(loan.id))}>
              Authorize
            </Button>
          ) : null}
          {!lendingClosed && loan.status === "READY_FOR_DISBURSEMENT" && hasPermission(user, "officialsPortal.loans.disburse") ? (
            <Button size="xs" rounded="full" disabled={busy} onClick={() => onLoanAction(loan, "disbursement", () => loanApi.disburse(loan.id))}>
              Pay out
            </Button>
          ) : null}
          {["READY_FOR_DISBURSEMENT", "AGREEMENT_PENDING"].includes(loan.status) ? (
            <Button
              size="xs"
              rounded="full"
              variant="secondary"
              disabled={busy}
              onClick={() => void loanApi.downloadAgreement(loan.id, `agreement-${loan.loanNumber}.pdf`)}
            >
              Agreement
            </Button>
          ) : null}
          {!lendingClosed && ["SUBMITTED", "PENDING_MEETING_APPROVAL", "UNDER_REVIEW"].includes(loan.status) ? (
            <Button
              size="xs"
              rounded="full"
              variant="secondary"
              disabled={busy}
              onClick={() => {
                setAmount(String(reservation.amount));
                setReason(reservation.minimumOverrideReason ?? "");
                setEditing(true);
              }}
            >
              Change amount
            </Button>
          ) : null}
          <Button size="xs" rounded="full" variant="secondary" disabled={busy} onClick={() => onRelease(reservation)}>
            Release
          </Button>
          {waitingFor ? <p className="text-xs font-semibold text-amber-800">{waitingFor}</p> : null}
        </div>
      ) : null}

      <CentreModal
        open={editing}
        title="Change amount"
        subtitle={reservation.member?.name}
        size="md"
        onClose={() => {
          if (!busy) setEditing(false);
        }}
        footer={
          <>
            <Button size="sm" variant="secondary" onClick={() => setEditing(false)}>
              Cancel
            </Button>
            <Button
              size="sm"
              disabled={busy || !(value > 0) || Boolean(error) || (belowMinimum && reason.trim().length < 3)}
              onClick={() =>
                void onChangeAmount(reservation, value, belowMinimum ? reason.trim() : undefined).then((saved) => saved && setEditing(false))
              }
            >
              Save amount
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <p className="text-sm text-ink-600">
            Minimum {money(minimum)}
            {maximum !== undefined ? `, maximum ${money(maximum)}` : ""}.
          </p>
          <Input label="Amount (KES)" inputMode="decimal" value={amount} error={error} onChange={(e) => setAmount(e.target.value)} />
          {belowMinimum && !error ? (
            <Input label={`Reason for lending below ${money(minimum)}`} value={reason} maxLength={500} onChange={(e) => setReason(e.target.value)} />
          ) : null}
        </div>
      </CentreModal>
    </li>
  );
}
