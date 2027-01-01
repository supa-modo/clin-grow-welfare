import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { CenteredDialog } from "@/components/ui/CenteredDialog";
import Checkbox from "@/components/ui/Checkbox";
import { Spinner } from "@/components/ui/Feedback";
import Textarea from "@/components/ui/Textarea";
import { getApiError, money } from "@/pages/admin/shared/adminFormatters";
import { api } from "@/services/api";
import type { CloseLoanWindowOptions, LoanWindowClosePreview } from "../types";
import { dateLabel } from "../utils";

type Props = {
  loanWindowId: string;
  busy: boolean;
  onConfirm: (options: CloseLoanWindowOptions) => void;
  onClose: () => void;
};

function names(members: LoanWindowClosePreview["canBorrow"]) {
  const shown = members.slice(0, 3).map((member) => member.name).join(", ");
  return members.length > 3 ? `${shown} and ${members.length - 3} more` : shown;
}

/** Closes a loan window and settles what happens to the money nobody borrowed (Art. 11.3.6). */
export function CloseLoanWindowDialog({ loanWindowId, busy, onConfirm, onClose }: Props) {
  const [preview, setPreview] = useState<LoanWindowClosePreview | null>(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [carryOver, setCarryOver] = useState(true);
  const [shareInterest, setShareInterest] = useState(false);
  const [reason, setReason] = useState("");

  useEffect(() => {
    let current = true;
    api
      .get<{ preview: LoanWindowClosePreview }>(`/meetings/loan-window/${loanWindowId}/close-preview`)
      .then(({ data }) => {
        if (!current) return;
        setPreview(data.preview);
        setShareInterest(data.preview.canShareInterest && !data.preview.canBorrow.length);
      })
      .catch((cause) => current && setError(getApiError(cause)));
    return () => {
      current = false;
    };
  }, [loanWindowId, attempt]);

  const left = preview?.remaining ?? 0;
  const carrying = Boolean(preview?.canCarryOver && carryOver);
  const interestDue = Boolean(carrying && preview?.canShareInterest && preview.interest > 0);
  const needsReason = interestDue && !shareInterest && !preview?.canBorrow.length;

  return (
    <CenteredDialog
      open
      title="Close loan window?"
      description="No more loans can be given after closing."
      confirmLabel="Close window"
      confirmDisabled={busy || !preview || (needsReason && reason.trim().length < 5)}
      onConfirm={() =>
        onConfirm({
          carryOverRemaining: carrying,
          shareInterest: interestDue ? shareInterest : undefined,
          noInterestReason: needsReason ? reason.trim() : undefined,
        })
      }
      onClose={onClose}
    >
      {error ? (
        <div className="flex items-center justify-between gap-3 rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-800">
          <p>The balance could not be checked. {error}</p>
          <Button size="xs" rounded="full" variant="secondary" onClick={() => {
              setError("");
              setAttempt((value) => value + 1);
            }}>
            Try again
          </Button>
        </div>
      ) : !preview ? (
        <div className="flex justify-center py-6">
          <Spinner />
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center justify-between rounded-2xl bg-ink-50 px-4 py-3 text-sm">
            <span className="text-ink-600">Left in the pool</span>
            <span className="font-bold tabular-nums text-ink-900">{money(left)}</span>
          </div>

          {preview.canCarryOver && left > 0 ? (
            <Checkbox checked={carryOver} onChange={setCarryOver} label={`Carry ${money(left)} to the next meeting`} />
          ) : null}

          {interestDue ? (
            <div className="space-y-3 rounded-2xl border border-ink-200 p-4 text-sm">
              <p className="text-ink-600">
                {preview.canBorrow.length
                  ? `${names(preview.canBorrow)} can still borrow. Share the interest only if they have declined.`
                  : "No member can borrow this money, so the members share one month's interest on it."}
              </p>
              <Checkbox checked={shareInterest} onChange={setShareInterest} label="Share the interest among all members" />
              {shareInterest ? (
                <dl className="space-y-2 border-t border-ink-100 pt-3">
                  {[
                    [`Interest at ${preview.interestRate}% on ${money(preview.principal)}`, money(preview.interest)],
                    [`Each of ${preview.members} members pays at the next meeting`, money(preview.share)],
                  ].map(([label, value]) => (
                    <div key={label} className="flex items-center justify-between gap-3">
                      <dt className="text-ink-600">{label}</dt>
                      <dd className="whitespace-nowrap font-bold tabular-nums text-ink-900">{value}</dd>
                    </div>
                  ))}
                </dl>
              ) : needsReason ? (
                <Textarea
                  label="Reason for leaving the interest out"
                  aria-label="Reason for leaving the interest out"
                  required
                  rows={2}
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                />
              ) : null}
            </div>
          ) : null}

          {carrying && preview.waiting.length ? (
            <div className="space-y-1 text-xs text-ink-600">
              {preview.waiting.map((batch, index) => (
                <p key={`${batch.until}-${index}`}>
                  {money(batch.amount)} was charged at an earlier meeting. No new interest before {dateLabel(batch.until)}.
                </p>
              ))}
            </div>
          ) : null}
        </div>
      )}
    </CenteredDialog>
  );
}
