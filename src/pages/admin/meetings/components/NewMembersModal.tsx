import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { CentreModal } from "@/components/ui/CentreModal";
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
    <CentreModal
      open={Boolean(members)}
      title="Newly approved members"
      size="sm"
      onClose={() => !saving && onClose()}
      closeOnBackdrop={false}
      footer={
        <>
          <Button size="sm" variant="secondary" disabled={saving} onClick={() => onAnswer([])}>
            Continue without them
          </Button>
          <Button size="sm" disabled={!chosen.length} isLoading={saving} loadingText="Adding..." onClick={() => onAnswer(chosen)}>
            {finalizing ? "Add to collections" : "Add and continue"}
          </Button>
        </>
      }
    >
      <p className="text-sm text-ink-600">
        Approved after attendance was finalized. Select who is contributing at this meeting. Members
        you add are recorded as present.
      </p>
      <ul className="mt-3 divide-y divide-ink-100 rounded-xl border border-ink-100">
        {shown.map((member) => (
          <li key={member.id} className="px-3 py-2.5">
            <Checkbox
              checked={chosen.includes(member.id)}
              disabled={saving}
              onChange={(checked) =>
                setChosen((ids) =>
                  checked ? [...ids, member.id] : ids.filter((id) => id !== member.id),
                )
              }
              label={`${member.name} (${member.membershipNumber})`}
            />
          </li>
        ))}
      </ul>
    </CentreModal>
  );
}
