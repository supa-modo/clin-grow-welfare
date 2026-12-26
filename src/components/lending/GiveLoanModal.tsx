import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { CentreModal } from "@/components/ui/CentreModal";
import Input from "@/components/ui/Input";
import { money } from "@/pages/admin/shared/adminFormatters";
import type { LendingMember, ReserveLoanInput, TurnOverrideType } from "@/types/lending";

type TurnChoice = "EXCHANGE" | TurnOverrideType;

/** The reason officials most often need, filled in for them when the pool cannot cover the minimum. */
export function shortPoolReason(available: number, minimum: number) {
  return available < minimum ? `Only ${money(available)} is available to lend` : "";
}

export function GiveLoanModal({
  member,
  available,
  busy,
  onClose,
  onExchange,
  onReserve,
}: {
  member: LendingMember | null;
  available: number;
  busy: boolean;
  onClose: () => void;
  /** Swaps turns with the next member in line. Returns false when it failed. */
  onExchange: (memberId: string, otherMemberId: string) => Promise<boolean>;
  onReserve: (input: ReserveLoanInput) => Promise<boolean>;
}) {
  const [amount, setAmount] = useState("");
  const [purpose, setPurpose] = useState("");
  const [minimumReason, setMinimumReason] = useState("");
  const [choice, setChoice] = useState<TurnChoice>("EXCHANGE");
  const [turnReason, setTurnReason] = useState("");

  const memberId = member?.memberId;
  useEffect(() => {
    if (!member) return;
    setAmount(String(Math.max(0, Math.min(member.maximum, available))));
    setPurpose("");
    setMinimumReason(shortPoolReason(available, member.minimum));
    setChoice(member.status === "WAITING" ? "EXCHANGE" : "OUT_OF_TURN");
    setTurnReason("");
    // Refill only for a different member, not each time the pool refreshes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [memberId]);

  if (!member) return null;

  const value = Number(amount);
  const next = member.ahead[0];
  const outOfTurn = Boolean(member.entryId) && !member.inTurn;
  const canExchange = member.status === "WAITING" && Boolean(next);
  const amountError = !amount.trim()
    ? undefined
    : !Number.isFinite(value) || value <= 0
      ? "Enter a valid amount."
      : value > member.maximum
        ? `The most ${member.name} can borrow is ${money(member.maximum)}.`
        : value > available
          ? `Only ${money(available)} is available.`
          : undefined;
  const belowMinimum = value > 0 && value < member.minimum;
  const needsTurnReason = outOfTurn && choice !== "EXCHANGE";
  const ready =
    value > 0 &&
    !amountError &&
    (!belowMinimum || minimumReason.trim().length >= 3) &&
    (!needsTurnReason || turnReason.trim().length >= 3);

  const submit = async () => {
    if (outOfTurn && choice === "EXCHANGE" && next && !(await onExchange(member.memberId, next.memberId))) return;
    const done = await onReserve({
      memberId: member.memberId,
      requestedAmount: value,
      purpose: purpose.trim() || undefined,
      minimumOverrideReason: belowMinimum ? minimumReason.trim() : undefined,
      turnOverride: needsTurnReason ? { type: choice as TurnOverrideType, reason: turnReason.trim() } : undefined,
    });
    if (done) onClose();
  };

  const choices: Array<{ value: TurnChoice; label: string; detail: string }> = [
    ...(canExchange
      ? [{ value: "EXCHANGE" as const, label: `Exchange turns with ${next.name}`, detail: "Both members agree. They swap places on the register." }]
      : []),
    { value: "OUT_OF_TURN", label: "Give the loan out of turn", detail: "This uses the member's turn. Those ahead keep their places." },
    { value: "EMERGENCY", label: "Emergency priority", detail: "The member keeps their turn on the register." },
  ];

  return (
    <CentreModal
      open
      size="md"
      title="Give a loan"
      subtitle={`${member.name} (${member.membershipNumber})`}
      onClose={() => {
        if (!busy) onClose();
      }}
      footer={
        <>
          <Button size="sm" variant="secondary" disabled={busy} onClick={onClose}>
            Cancel
          </Button>
          <Button size="sm" disabled={busy || !ready} isLoading={busy} loadingText="Reserving..." onClick={() => void submit()}>
            Reserve loan
          </Button>
        </>
      }
    >
      <div className="space-y-5">
        <dl className="grid grid-cols-3 gap-3 rounded-xl border border-ink-100 bg-ink-50 p-3 text-sm">
          <div>
            <dt className="text-xs text-ink-500">Minimum</dt>
            <dd className="font-bold text-ink-900">{money(member.minimum)}</dd>
          </div>
          <div>
            <dt className="text-xs text-ink-500">Maximum</dt>
            <dd className="font-bold text-ink-900">{money(member.maximum)}</dd>
          </div>
          <div>
            <dt className="text-xs text-ink-500">Available</dt>
            <dd className="font-bold text-ink-900">{money(available)}</dd>
          </div>
        </dl>

        {outOfTurn ? (
          <fieldset className="space-y-2">
            <legend className="text-sm font-semibold text-ink-900">
              {member.status === "SERVED"
                ? "This member already had a turn in this round"
                : `Not their turn yet. Ahead: ${member.ahead.slice(0, 3).map((item) => item.name).join(", ")}${member.ahead.length > 3 ? ` and ${member.ahead.length - 3} more` : ""}`}
            </legend>
            {choices.map((option) => (
              <label key={option.value} className="flex cursor-pointer items-start gap-3 rounded-xl border border-ink-100 p-3 text-sm">
                <input type="radio" name="turn-choice" className="mt-1" checked={choice === option.value} onChange={() => setChoice(option.value)} />
                <span>
                  <span className="font-semibold text-ink-900">{option.label}</span>
                  <span className="block text-ink-500">{option.detail}</span>
                </span>
              </label>
            ))}
            {needsTurnReason ? (
              <Input label="Reason" placeholder="Why the members agreed" value={turnReason} maxLength={500} onChange={(e) => setTurnReason(e.target.value)} />
            ) : null}
          </fieldset>
        ) : null}

        <Input label="Amount (KES)" inputMode="decimal" value={amount} error={amountError} onChange={(e) => setAmount(e.target.value)} />
        {belowMinimum && !amountError ? (
          <Input
            label={`Reason for lending below ${money(member.minimum)}`}
            placeholder="For example, the money available is not enough"
            value={minimumReason}
            maxLength={500}
            onChange={(e) => setMinimumReason(e.target.value)}
          />
        ) : null}
        <Input label="Purpose (optional)" value={purpose} onChange={(e) => setPurpose(e.target.value)} />
      </div>
    </CentreModal>
  );
}
