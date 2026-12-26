import { useState } from "react";
import { CenteredDialog } from "@/components/ui/CenteredDialog";
import Checkbox from "@/components/ui/Checkbox";
import Select from "@/components/ui/Select";
import Textarea from "@/components/ui/Textarea";

export type AdminReopenInput = {
  targetStatus: "ATTENDANCE_RECORDING" | "COLLECTIONS_OPEN" | "LOAN_WINDOW_OPEN" | "CLOSING_REVIEW";
  unfinalizeAttendance?: boolean;
  unfinalizeCollections?: boolean;
  reason: string;
};

export function ReopenMeetingModal({
  open,
  busy,
  onClose,
  onReopen,
}: {
  open: boolean;
  busy: boolean;
  onClose: () => void;
  onReopen: (input: AdminReopenInput) => void;
}) {
  const [targetStatus, setTargetStatus] = useState<AdminReopenInput["targetStatus"]>("ATTENDANCE_RECORDING");
  const [unfinalizeAttendance, setUnfinalizeAttendance] = useState(true);
  const [unfinalizeCollections, setUnfinalizeCollections] = useState(true);
  const [reason, setReason] = useState("");

  return (
    <CenteredDialog
      open={open}
      title="Reopen meeting for corrections"
      description="Correct earlier meetings before later ones. Close the meeting again afterwards to update its summary."
      confirmLabel="Reopen meeting"
      confirmDisabled={busy || reason.trim().length < 5}
      onConfirm={() => {
        onReopen({ targetStatus, unfinalizeAttendance, unfinalizeCollections, reason: reason.trim() });
        setReason("");
        onClose();
      }}
      onClose={onClose}
    >
      <Select
        label="Reopen at"
        value={targetStatus}
        onChange={(event) => setTargetStatus(event.target.value as AdminReopenInput["targetStatus"])}
        options={[
          { value: "ATTENDANCE_RECORDING", label: "Attendance" },
          { value: "COLLECTIONS_OPEN", label: "Collections" },
          { value: "LOAN_WINDOW_OPEN", label: "Loan window" },
          { value: "CLOSING_REVIEW", label: "Close" },
        ]}
      />
      <div className="flex flex-col items-start gap-2.5">
        <Checkbox
          checked={unfinalizeAttendance}
          onChange={setUnfinalizeAttendance}
          label="Unlock attendance and fines"
        />
        <Checkbox
          checked={unfinalizeCollections}
          onChange={setUnfinalizeCollections}
          label="Unlock collections and repayments"
        />
      </div>
      <Textarea
        label="Reason"
        aria-label="Reason"
        required
        rows={3}
        value={reason}
        onChange={(event) => setReason(event.target.value)}
      />
    </CenteredDialog>
  );
}
