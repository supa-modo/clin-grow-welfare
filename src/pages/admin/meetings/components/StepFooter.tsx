import { Button } from "@/components/ui/Button";
import type {
  LoanPool,
  MeetingRecord,
  MeetingRoster,
  MeetingStep,
} from "../types";
import {
  advanceBlockReason,
  isMeetingClosed,
  nextStep,
  prevStep,
  skipsLoanStep,
} from "../utils";
import { TbArrowBack, TbArrowNarrowRight } from "react-icons/tb";

type Props = {
  step: MeetingStep;
  setStep: (step: MeetingStep) => void;
  canSetStep?: (step: MeetingStep) => boolean;
  meeting?: MeetingRecord | null;
  roster?: MeetingRoster | null;
  pool?: LoanPool | null;
  disabled?: boolean;
  collectionsReady?: boolean;
  repaymentsReady?: boolean;
};

export function StepFooter({
  step,
  setStep,
  canSetStep,
  meeting,
  roster,
  pool,
  disabled,
  collectionsReady,
  repaymentsReady,
}: Props) {
  const withoutLoans = skipsLoanStep(meeting, roster, pool);
  const back = prevStep(step, withoutLoans);
  const forward = nextStep(step, withoutLoans);
  let blockReason = forward
    ? advanceBlockReason(step, meeting, roster, pool)
    : null;
  if (forward && !isMeetingClosed(meeting)) {
    if (
      step === "collections" &&
      !collectionsReady &&
      !meeting?.collectionsFinalizedAt
    ) {
      blockReason ??=
        "Collections readiness: resolve dues or apply official override.";
    }
    if (step === "repayments" && !repaymentsReady) {
      blockReason =
        "Confirm or waive every due rollover before completing repayments.";
    }
  }
  const canNext =
    Boolean(forward) &&
    !blockReason &&
    !disabled &&
    (canSetStep ? canSetStep(forward!) : true);

  return (
    <div className="flex shrink-0 flex-col gap-2 border-t border-slate-200 bg-slate-50/70 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
      <Button
        variant="secondary"
        rounded="full"
        disabled={!back || disabled}
        size="sm"
        icon={<TbArrowBack size={14} />}
        onClick={() => back && setStep(back)}
      >
        Previous
      </Button>
      <div className="flex flex-col items-end gap-1 sm:flex-row sm:items-center sm:gap-3">
        {blockReason ? (
          <p className="max-w-md text-right text-xs font-semibold text-amber-800">
            {blockReason}
          </p>
        ) : null}
        {forward ? (
          <Button
            size="sm"
            rounded="full"
            icon={<TbArrowNarrowRight className="h-4 w-4" />}
            disabled={!canNext}
            onClick={() => {
              if (canNext && forward) setStep(forward);
            }}
          >
            Next: {forward === "loans" ? "loan window" : forward}
          </Button>
        ) : (
          <span className="text-xs font-semibold text-ink-500">Final step</span>
        )}
      </div>
    </div>
  );
}
