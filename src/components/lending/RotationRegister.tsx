import { useMemo, useState } from "react";
import { StatusBadge, toneToStatusVariant } from "@/components/ui/StatusBadge";
import { Button } from "@/components/ui/Button";
import { CentreModal } from "@/components/ui/CentreModal";
import { DataTable, type Column } from "@/components/ui/DataTable";
import Input from "@/components/ui/Input";
import { NotificationModal } from "@/components/ui/NotificationModal";
import { RowActionsMenu, type RowActionItem } from "@/components/ui/RowActionsMenu";
import SearchableDropdown from "@/components/ui/SearchableDropdown";
import { SegmentedTabs } from "@/components/ui/SegmentedTabs";
import { lendingApi } from "@/services/lendingApi";
import { getApiError, money } from "@/pages/admin/shared/adminFormatters";
import { useUiStore } from "@/store/uiStore";
import type { LendingBoard, LendingEvent, LendingMember } from "@/types/lending";
import { RegisterSetupModal } from "./RegisterSetupModal";

type View = "eligible" | "all";

export function turnLabel(member: LendingMember, hasRegister: boolean) {
  if (member.reserved) return { text: "Loan in progress", tone: "warning" as const };
  if (member.status === "SERVED") return { text: "Had a turn", tone: "neutral" as const };
  if (!member.eligible) return { text: "Not eligible", tone: "neutral" as const };
  if (member.status === "PASSED") return { text: "Passed", tone: "neutral" as const };
  if (!hasRegister) return { text: "Eligible", tone: "success" as const };
  if (member.inTurn) return { text: "Next", tone: "success" as const };
  return { text: `${member.ahead.length} ahead`, tone: "warning" as const };
}

function eventText(event: LendingEvent) {
  const member = event.member ?? "A member";
  switch (event.type) {
    case "STARTED":
      return "Register started";
    case "REARRANGED":
      return "Register order changed";
    case "ADDED":
      return `${member} added`;
    case "EXCHANGED":
      return `${member} and ${event.otherMember ?? "another member"} exchanged turns`;
    case "PASSED":
      return `${member} passed this turn`;
    case "RESTORED":
      return `${member} put back in line`;
    case "SERVED":
      return `${member} received a loan`;
    case "OUT_OF_TURN":
      return `${member} given a loan out of turn`;
    case "EMERGENCY":
      return `${member} given an emergency loan`;
    default:
      return event.type.replace(/_/g, " ").toLowerCase();
  }
}

export function RotationRegister({
  board,
  onBoard,
  meetingId,
  disabled = false,
  onGiveLoan,
}: {
  board: LendingBoard;
  onBoard: (board: LendingBoard) => void;
  meetingId?: string;
  disabled?: boolean;
  /** Shown only while loans can be given. */
  onGiveLoan?: (member: LendingMember) => void;
}) {
  const toastSuccess = useUiStore((s) => s.toastSuccess);
  const toastError = useUiStore((s) => s.toastError);
  const [view, setView] = useState<View>("eligible");
  const [search, setSearch] = useState("");
  const [saving, setSaving] = useState(false);
  const [showSetup, setShowSetup] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [confirmRound, setConfirmRound] = useState(false);
  const [exchangeFor, setExchangeFor] = useState<LendingMember | null>(null);
  const [exchangeWith, setExchangeWith] = useState("");
  const [passing, setPassing] = useState<LendingMember | null>(null);
  const [note, setNote] = useState("");

  const { rotation, members } = board;
  const eligible = members.filter((member) => member.eligible && member.status !== "SERVED");
  const rows = useMemo(() => {
    const query = search.trim().toLowerCase();
    return (view === "eligible" ? eligible : members).filter(
      (member) => !query || `${member.name} ${member.membershipNumber}`.toLowerCase().includes(query),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [members, search, view]);

  const save = async (work: () => Promise<LendingBoard>, message: string) => {
    setSaving(true);
    try {
      const next = await work();
      onBoard({ ...next, pool: next.pool ?? board.pool });
      toastSuccess(message);
      return true;
    } catch (error) {
      toastError("Register not updated", getApiError(error));
      return false;
    } finally {
      setSaving(false);
    }
  };

  const locked = disabled || saving;
  const exchangeOptions = members
    .filter((member) => member.entryId && member.status === "WAITING" && !member.reserved && member.memberId !== exchangeFor?.memberId)
    .map((member) => ({ value: member.memberId, label: `${member.position}. ${member.name} (${member.membershipNumber})` }));

  const rowActions = (member: LendingMember): RowActionItem[] => {
    if (!rotation || !member.entryId || member.reserved || member.status === "SERVED") return [];
    if (member.status === "PASSED") {
      return [
        {
          key: "restore",
          label: "Put back in line",
          disabled: locked,
          onClick: () => void save(() => lendingApi.setPassed({ memberId: member.memberId, passed: false, meetingId }), "Member is back in line"),
        },
      ];
    }
    return [
      {
        key: "exchange",
        label: "Exchange turn",
        disabled: locked,
        onClick: () => {
          setNote("");
          setExchangeWith("");
          setExchangeFor(member);
        },
      },
      {
        key: "pass",
        label: "Pass this turn",
        disabled: locked,
        onClick: () => {
          setNote("");
          setPassing(member);
        },
      },
    ];
  };

  const columns: Column<LendingMember>[] = [
    ...(rotation
      ? [
          {
            key: "turn",
            header: "Turn",
            render: (member: LendingMember) => (
              <div>
                <p className="font-bold text-ink-900">{member.position}</p>
                {member.position !== member.allocationNumber ? (
                  <p className="whitespace-nowrap text-xs text-ink-500">Number {member.allocationNumber}</p>
                ) : null}
              </div>
            ),
          },
        ]
      : []),
    {
      key: "member",
      header: "Member",
      render: (member) => (
        <div>
          <p className="font-semibold text-ink-900">{member.name}</p>
          <p className="text-xs text-ink-500">{member.membershipNumber}</p>
        </div>
      ),
    },
    {
      key: "minimum",
      header: "Minimum",
      render: (member) => (member.eligible ? <span className="whitespace-nowrap">{money(member.minimum)}</span> : "—"),
    },
    {
      key: "maximum",
      header: "Maximum",
      render: (member) => (member.eligible ? <span className="whitespace-nowrap font-semibold text-ink-900">{money(member.maximum)}</span> : "—"),
    },
    {
      key: "status",
      header: "Status",
      render: (member) => {
        const label = turnLabel(member, Boolean(rotation));
        const detail = !member.eligible ? member.reasons.join(". ") : member.statusReason;
        return (
          <div className="space-y-1">
            <StatusBadge variant={toneToStatusVariant(label.tone)}>{label.text}</StatusBadge>
            {detail ? <p className="max-w-56 text-xs text-ink-500">{detail}</p> : null}
          </div>
        );
      },
    },
    {
      key: "actions",
      header: "",
      render: (member) => {
        const actions = rowActions(member);
        return (
          <div className="flex items-center justify-end gap-2">
            {onGiveLoan && member.eligible && !member.reserved ? (
              <Button
                size="xs"
                rounded="full"
                variant={member.inTurn ? "primary" : "secondary"}
                disabled={locked}
                onClick={() => onGiveLoan(member)}
              >
                Give loan
              </Button>
            ) : null}
            {actions.length ? <RowActionsMenu ariaLabel={`Turn options for ${member.name}`} items={actions} /> : null}
          </div>
        );
      },
    },
  ];

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-bold text-ink-900">Lending rotation register</h3>
          <p className="text-sm text-ink-600">
            {rotation ? `Round ${rotation.roundNumber}. ${rotation.allocationMethod}.` : "Not set up yet."} Loans run from{" "}
            {board.minimumPercent}% to 100% of each member&apos;s limit.
          </p>
        </div>
        {rotation ? (
          <div className="flex flex-wrap gap-2">
            <Button size="xs" rounded="full" variant="secondary" onClick={() => setShowHistory(true)}>
              History
            </Button>
            {rotation.canRearrange ? (
              <Button size="xs" rounded="full" variant="secondary" disabled={locked} onClick={() => setShowSetup(true)}>
                Change order
              </Button>
            ) : null}
            {rotation.canStartNextRound ? (
              <Button size="xs" rounded="full" variant="secondary" disabled={locked} onClick={() => setConfirmRound(true)}>
                Start round {rotation.roundNumber + 1}
              </Button>
            ) : null}
          </div>
        ) : null}
      </div>

      {!rotation ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3">
          <p className="text-sm text-amber-900">
            Set up the register so loans follow the order approved by the General Meeting. Until then, any eligible member can be chosen.
          </p>
          <Button size="sm" rounded="full" disabled={locked} onClick={() => setShowSetup(true)}>
            Set up register
          </Button>
        </div>
      ) : null}

      <SegmentedTabs<View>
        tabs={[
          { value: "eligible", label: "Eligible", count: eligible.length },
          { value: "all", label: "All members", count: members.length },
        ]}
        value={view}
        onChange={setView}
        variant="line"
        compact
        aria-label="Register view"
      />
      <DataTable
        columns={columns}
        rows={rows}
        getRowKey={(member) => member.memberId}
        search
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search member"
        emptyTitle="No members"
        emptyMessage={view === "eligible" ? "No member can borrow right now. See All members for the reasons." : "No members match."}
        clientPagination={false}
      />

      <RegisterSetupModal
        open={showSetup}
        board={board}
        saving={saving}
        onClose={() => setShowSetup(false)}
        onSave={(input) =>
          void save(() => (rotation ? lendingApi.rearrange(input) : lendingApi.start(input)), "Rotation register saved").then(
            (done) => done && setShowSetup(false),
          )
        }
      />

      <CentreModal
        open={Boolean(exchangeFor)}
        title="Exchange turns"
        subtitle={exchangeFor ? `${exchangeFor.name}, turn ${exchangeFor.position}` : undefined}
        size="md"
        onClose={() => {
          if (!saving) setExchangeFor(null);
        }}
        footer={
          <>
            <Button size="sm" rounded="full" variant="secondary" onClick={() => setExchangeFor(null)}>
              Cancel
            </Button>
            <Button
              size="sm"
              rounded="full"
              disabled={saving || !exchangeWith}
              isLoading={saving}
              loadingText="Saving..."
              onClick={() =>
                exchangeFor &&
                void save(
                  () => lendingApi.exchange({ memberId: exchangeFor.memberId, otherMemberId: exchangeWith, note: note || undefined, meetingId }),
                  "Turns exchanged",
                ).then((done) => done && setExchangeFor(null))
              }
            >
              Exchange turns
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <SearchableDropdown
            label="Exchange with"
            options={exchangeOptions}
            value={exchangeWith}
            onChange={setExchangeWith}
            placeholder="Select member"
          />
          <Input label="Note (optional)" value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} />
          <p className="text-sm text-ink-600">Both members must agree. The exchange is kept in the register history.</p>
        </div>
      </CentreModal>

      <CentreModal
        open={Boolean(passing)}
        title="Pass this turn"
        subtitle={passing?.name}
        size="md"
        onClose={() => {
          if (!saving) setPassing(null);
        }}
        footer={
          <>
            <Button size="sm" rounded="full" variant="secondary" onClick={() => setPassing(null)}>
              Cancel
            </Button>
            <Button
              size="sm"
              rounded="full"
              disabled={saving}
              isLoading={saving}
              loadingText="Saving..."
              onClick={() =>
                passing &&
                void save(
                  () => lendingApi.setPassed({ memberId: passing.memberId, passed: true, note: note || undefined, meetingId }),
                  "Turn passed",
                ).then((done) => done && setPassing(null))
              }
            >
              Pass turn
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <p className="text-sm text-ink-600">
            Use this when the member was offered a loan and did not need one. They can be put back in line at any time in this round.
          </p>
          <Input label="Reason (optional)" value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} />
        </div>
      </CentreModal>

      <CentreModal open={showHistory} title="Register history" size="md" onClose={() => setShowHistory(false)}>
        {board.events.length ? (
          <ul className="divide-y divide-ink-100">
            {board.events.map((event) => (
              <li key={event.id} className="py-3">
                <p className="text-sm font-semibold text-ink-900">{eventText(event)}</p>
                {event.note ? <p className="text-sm text-ink-600">{event.note}</p> : null}
                <p className="mt-0.5 text-xs text-ink-500">
                  {new Date(event.createdAt).toLocaleString("en-KE", { dateStyle: "medium", timeStyle: "short" })} by {event.recordedBy}
                </p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-ink-600">Nothing recorded yet.</p>
        )}
      </CentreModal>

      <NotificationModal
        isOpen={confirmRound}
        type="confirm"
        title={`Start round ${(rotation?.roundNumber ?? 0) + 1}?`}
        message="Every eligible member has been offered a loan. The register returns to its original numbers and everyone can have a turn again."
        confirmText="Start round"
        onConfirm={() => {
          setConfirmRound(false);
          void save(lendingApi.nextRound, "New round started");
        }}
        onClose={() => setConfirmRound(false)}
      />
    </section>
  );
}
