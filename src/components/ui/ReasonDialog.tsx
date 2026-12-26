import { useEffect, useState, type ReactNode } from "react";
import { CenteredDialog } from "@/components/ui/CenteredDialog";
import Textarea from "@/components/ui/Textarea";

/** Asks for the reason before returning, rejecting or waiving something. */
export function ReasonDialog({
  open,
  title,
  description,
  label = "Reason",
  placeholder,
  confirmLabel,
  tone = "primary",
  loading = false,
  onClose,
  onConfirm,
}: {
  open: boolean;
  title: string;
  description?: ReactNode;
  label?: string;
  placeholder?: string;
  confirmLabel: string;
  tone?: "primary" | "danger";
  loading?: boolean;
  onClose: () => void;
  onConfirm: (reason: string) => void;
}) {
  const [reason, setReason] = useState("");

  useEffect(() => {
    if (open) setReason("");
  }, [open]);

  return (
    <CenteredDialog
      open={open}
      title={title}
      description={description}
      confirmLabel={confirmLabel}
      confirmDisabled={reason.trim().length < 3}
      loading={loading}
      loadingText="Saving..."
      tone={tone}
      onClose={onClose}
      onConfirm={() => onConfirm(reason.trim())}
    >
      <Textarea
        label={label}
        aria-label={label}
        required
        rows={3}
        maxLength={500}
        placeholder={placeholder}
        value={reason}
        onChange={(event) => setReason(event.target.value)}
      />
    </CenteredDialog>
  );
}
