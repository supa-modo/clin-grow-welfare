import { useEffect, useState } from "react";
import { CenteredDialog } from "@/components/ui/CenteredDialog";
import Checkbox from "@/components/ui/Checkbox";
import type { RosterMember } from "../types";

type Props = {
  members: RosterMember["member"][] | null;
  finalizing: boolean;
  saving: boolean;
  onClose: () => void;
  onAnswer: (memberIds: string[]) => void;
};

/** Asks whether members approved after attendance should join this meeting's collections. */
export function NewMembersModal({ members, finalizing, saving, onClose, onAnswer }: Props) {
  const [shown, setShown] = useState<RosterMember["member"][]>([]);
  const [chosen, setChosen] = useState<string[]>([]);

  useEffect(() => {
    if (!members) return;
    setShown(members);
    setChosen(members.map((member) => member.id));
  }, [members]);

  return (
    <CenteredDialog
      open={Boolean(members)}
      title="Newly approved members"
      description="Approved after attendance was finalized. Select who is contributing at this meeting. Members you add are recorded as present."
      confirmLabel={finalizing ? "Add to collections" : "Add and continue"}
      confirmDisabled={!chosen.length}
      loading={saving}
      loadingText="Adding..."
      onConfirm={() => onAnswer(chosen)}
      cancelLabel="Continue without them"
      onCancel={() => onAnswer([])}
      onClose={onClose}
      closeOnBackdrop={false}
    >
      <ul className="max-h-72 divide-y divide-ink-100 overflow-y-auto rounded-2xl border border-ink-200 scrollbar-kanban">
        {shown.map((member) => (
          <li key={member.id} className="flex items-center justify-between gap-3 px-3.5 py-2.5">
            <Checkbox
              checked={chosen.includes(member.id)}
              disabled={saving}
              onChange={(checked) =>
                setChosen((ids) => (checked ? [...ids, member.id] : ids.filter((id) => id !== member.id)))
              }
              label={member.name}
            />
            <span className="shrink-0 text-xs text-ink-500">{member.membershipNumber}</span>
          </li>
        ))}
      </ul>
    </CenteredDialog>
  );
}
