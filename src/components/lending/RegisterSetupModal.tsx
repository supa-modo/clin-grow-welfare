import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { CentreModal } from "@/components/ui/CentreModal";
import Input from "@/components/ui/Input";
import type { LendingBoard } from "@/types/lending";
import type { RegisterInput } from "@/services/lendingApi";

type Row = { memberId: string; name: string; membershipNumber: string; served: boolean };

function shuffled(rows: Row[]) {
  const next = [...rows];
  for (let i = next.length - 1; i > 0; i -= 1) {
    const [random] = crypto.getRandomValues(new Uint32Array(1));
    const j = random % (i + 1);
    [next[i], next[j]] = [next[j], next[i]];
  }
  return next;
}

export function RegisterSetupModal({
  open,
  board,
  saving,
  onClose,
  onSave,
}: {
  open: boolean;
  board: LendingBoard;
  saving: boolean;
  onClose: () => void;
  onSave: (input: RegisterInput) => void;
}) {
  const [rows, setRows] = useState<Row[]>([]);
  const [method, setMethod] = useState("");

  useEffect(() => {
    if (!open) return;
    setMethod(board.rotation?.allocationMethod ?? "");
    setRows(
      board.members
        .filter((member) => !member.reasons.includes("Not an active member"))
        .map((member) => ({
          memberId: member.memberId,
          name: member.name,
          membershipNumber: member.membershipNumber,
          served: member.status === "SERVED",
        })),
    );
    // Only refill when the panel opens, so a refresh does not undo the order being typed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const move = (from: number, value: string) => {
    const to = Math.min(rows.length, Math.max(1, Math.round(Number(value)))) - 1;
    if (!Number.isFinite(to) || to === from) return;
    setRows((current) => {
      const next = [...current];
      const [row] = next.splice(from, 1);
      next.splice(to, 0, row);
      return next;
    });
  };

  return (
    <CentreModal
      open={open}
      title={board.rotation ? "Change the register order" : "Set up the rotation register"}
      subtitle="Number every member in the order approved by the General Meeting."
      onClose={() => {
        if (!saving) onClose();
      }}
      closeOnBackdrop={false}
      size="lg"
      footer={
        <>
          <Button size="sm" variant="secondary" disabled={saving} onClick={onClose}>
            Cancel
          </Button>
          <Button
            size="sm"
            isLoading={saving}
            loadingText="Saving..."
            disabled={saving || method.trim().length < 3 || !rows.length}
            onClick={() =>
              onSave({
                allocationMethod: method.trim(),
                entries: rows.map((row) => ({ memberId: row.memberId, served: row.served })),
              })
            }
          >
            Save register
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Input
          label="How the numbers were given"
          placeholder="For example, random draw on 7 January 2027"
          value={method}
          maxLength={300}
          onChange={(e) => setMethod(e.target.value)}
        />
        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="xs"
            variant="secondary"
            onClick={() => {
              setRows((current) => [...current].sort((a, b) => a.membershipNumber.localeCompare(b.membershipNumber, undefined, { numeric: true })));
              setMethod("Order of membership number");
            }}
          >
            Order by membership number
          </Button>
          <Button
            size="xs"
            variant="secondary"
            onClick={() => {
              setRows(shuffled);
              setMethod(`Random draw on ${new Date().toLocaleDateString("en-KE", { day: "numeric", month: "long", year: "numeric" })}`);
            }}
          >
            Random draw
          </Button>
          <p className="text-xs text-ink-500">Type a number to move a member.</p>
        </div>
        <ol className="divide-y divide-ink-100 rounded-xl border border-ink-100">
          {rows.map((row, index) => (
            <li key={row.memberId} className="flex items-center gap-3 px-3 py-2">
              <input
                key={`${row.memberId}-${index}`}
                aria-label={`Number for ${row.name}`}
                className="w-14 rounded-lg border border-ink-200 px-2 py-1.5 text-center text-sm font-semibold"
                inputMode="numeric"
                defaultValue={index + 1}
                onBlur={(e) => move(index, e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") e.currentTarget.blur();
                }}
              />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-ink-900">{row.name}</p>
                <p className="text-xs text-ink-500">{row.membershipNumber}</p>
              </div>
              <label className="flex shrink-0 cursor-pointer items-center gap-2 text-xs text-ink-600">
                <input
                  type="checkbox"
                  checked={row.served}
                  onChange={(e) =>
                    setRows((current) => current.map((item) => (item.memberId === row.memberId ? { ...item, served: e.target.checked } : item)))
                  }
                />
                Already had a turn
              </label>
            </li>
          ))}
        </ol>
      </div>
    </CentreModal>
  );
}
