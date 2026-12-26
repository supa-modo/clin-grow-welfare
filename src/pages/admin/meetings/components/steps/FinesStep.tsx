import { useMemo, useState } from "react";
import { FiCheck, FiClock, FiMail, FiPlus, FiXCircle } from "react-icons/fi";
import { Button } from "@/components/ui/Button";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Modal } from "@/components/ui/Modal";
import SearchableDropdown from "@/components/ui/SearchableDropdown";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { SegmentedTabs } from "@/components/ui/SegmentedTabs";
import { RowActionsMenu } from "@/components/ui/RowActionsMenu";
import { money } from "@/pages/admin/shared/adminFormatters";
import type { MeetingRecord, MeetingRoster } from "../../types";
import { isMeetingClosed } from "../../utils";

type FineRow = {
  id: string;
  memberId: string;
  memberName: string;
  membershipNumber: string;
  fineType: string;
  amount: number;
  status: string;
  carriedForward?: boolean;
  deferredThisMeeting?: boolean;
};

type Props = {
  meeting: MeetingRecord;
  roster: MeetingRoster | null;
  busy: string;
  onCollectFine: (
    memberId: string,
    fine: { id: string; amount: number },
  ) => void;
  onNotify: (fineId: string) => void;
  onDefer: (fineId: string) => void;
  onWaive: (fineId: string, reason: string) => Promise<void>;
  onCreateManualFine?: (input: {
    memberId: string;
    amount: number;
    reason: string;
    fineType?: string;
  }) => void;
  mattersArisingDraft: string;
  onMattersArisingChange: (value: string) => void;
  onSaveMattersArising: () => void;
};

function isPayableFine(row: FineRow) {
  return (
    !row.deferredThisMeeting &&
    (row.status === "PENDING" ||
      (row.carriedForward && row.status === "DEFERRED"))
  );
}

export function FinesStep({
  meeting,
  roster,
  busy,
  onCollectFine,
  onNotify,
  onDefer,
  onWaive,
  onCreateManualFine,
  mattersArisingDraft,
  onMattersArisingChange,
  onSaveMattersArising,
}: Props) {
  const [search, setSearch] = useState("");
  const [fineTab, setFineTab] = useState<"deferred" | "today">("today");
  const [waiverFine, setWaiverFine] = useState<FineRow | null>(null);
  const [waiverReason, setWaiverReason] = useState("");
  const [showManualModal, setShowManualModal] = useState(false);
  const [manualMemberId, setManualMemberId] = useState("");
  const [manualAmount, setManualAmount] = useState("");
  const [manualReason, setManualReason] = useState("");
  const [manualFineType, setManualFineType] = useState("");
  const blocked =
    !!busy || ["CLOSED", "COMPLETED", "CANCELLED"].includes(meeting.status);
  const closed = isMeetingClosed(meeting);
  const finesLocked = Boolean(meeting.finesGeneratedAt);

  const memberOptions = useMemo(
    () =>
      (roster?.members ?? []).map((row) => ({
        value: row.member.id,
        label: `${row.member.membershipNumber} — ${row.member.name}`,
      })),
    [roster],
  );

  const rows = useMemo<FineRow[]>(() => {
    return (roster?.members ?? []).flatMap((row) =>
      row.expectations.fines.rows.map((fine) => ({
        id: fine.id,
        memberId: row.member.id,
        memberName: row.member.name,
        membershipNumber: row.member.membershipNumber,
        fineType: fine.fineType,
        amount: Number(fine.amount),
        status: fine.status,
        carriedForward: fine.carriedForward,
        deferredThisMeeting: fine.deferredThisMeeting,
      })),
    );
  }, [roster]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((r) =>
      [r.memberName, r.membershipNumber, r.fineType].some((v) =>
        v.toLowerCase().includes(q),
      ),
    );
  }, [rows, search]);

  const submitManualFine = () => {
    if (
      !onCreateManualFine ||
      !manualMemberId ||
      Number(manualAmount) <= 0 ||
      manualReason.trim().length < 3
    )
      return;
    onCreateManualFine({
      memberId: manualMemberId,
      amount: Number(manualAmount),
      reason: manualReason.trim(),
      fineType: manualFineType.trim() || undefined,
    });
    setShowManualModal(false);
    setManualMemberId("");
    setManualAmount("");
    setManualReason("");
    setManualFineType("");
  };

  const columns: Column<FineRow>[] = [
    {
      key: "member",
      header: "Member",
      render: (r) => (
        <div>
          <p className="font-bold text-gray-700 text-sm lg:text-[0.9rem]">{r.memberName}</p>
          <p className="text-xs mt-1 text-gray-500">{r.membershipNumber}</p>
        </div>
      ),
    },
    {
      key: "type",
      header: "Fine",
      render: (r) => (
        <div className="flex flex-wrap items-center gap-2">
          <span>{r.fineType.replace(/_/g, " ")}</span>
          {r.carriedForward ? (
            <StatusBadge variant="warning">Carried forward</StatusBadge>
          ) : null}
        </div>
      ),
    },
    {
      key: "amount",
      header: "Amount",
      sortable: true,
      sortType: "number",
      sortValue: (r) => r.amount,
      render: (r) => <span className="font-semibold">{money(r.amount)}</span>,
    },
    {
      key: "status",
      header: "Status",
      render: (r) => {
        if (r.deferredThisMeeting)
          return (
            <StatusBadge variant="default">
              Deferred to next meeting
            </StatusBadge>
          );
        if (r.status === "PAID")
          return <StatusBadge status="PAID">Paid</StatusBadge>;
        if (r.status === "PENDING")
          return <StatusBadge status="PENDING">Pending</StatusBadge>;
        if (r.carriedForward && r.status === "DEFERRED")
          return <StatusBadge status="DEFERRED">Deferred (due)</StatusBadge>;
        return <StatusBadge status={r.status} />;
      },
    },
    ...(closed
      ? []
      : [
          {
            key: "actions",
            header: "",
            render: (r: FineRow) => {
              if (!["PENDING", "DEFERRED"].includes(r.status))
                return <span className="text-xs text-ink-500">—</span>;
              const paying = busy === `collect-fine-${r.id}`;
              return (
                <div className="flex items-center justify-end gap-2">
                  {isPayableFine(r) ? (
                    <Button
                      size="xs"
                      rounded="full"
                      icon={<FiCheck className="w-3.5 h-3.5" />}
                      disabled={blocked && !paying}
                      isLoading={paying}
                      onClick={() =>
                        onCollectFine(r.memberId, {
                          id: r.id,
                          amount: r.amount,
                        })
                      }
                    >
                      Mark paid
                    </Button>
                  ) : null}
                  <RowActionsMenu
                    ariaLabel={`Fine actions for ${r.memberName}`}
                    items={[
                      {
                        key: "notify",
                        label: "Email all pending fines",
                        icon: <FiMail size={14} />,
                        disabled: blocked,
                        onClick: () => onNotify(r.id),
                      },
                      {
                        key: "defer",
                        label: "Defer to next meeting",
                        icon: <FiClock size={14} />,
                        disabled: blocked || r.deferredThisMeeting,
                        onClick: () => onDefer(r.id),
                      },
                      {
                        key: "waive",
                        label: "Waive fine",
                        icon: <FiXCircle size={14} />,
                        disabled: blocked,
                        onClick: () => {
                          setWaiverFine(r);
                          setWaiverReason("");
                        },
                      },
                    ]}
                  />
                </div>
              );
            },
          },
        ]),
  ];

  return (
    <div className="space-y-1">
      <div className="flex flex-wrap items-center justify-between gap-3 py-4 px-4">
        <div className="flex items-center gap-3">
          <p className="text-base font-bold font-c text-gray-800">
            {closed ? "Fines" : "Review and collect fines"}
          </p>
          <div className="w-px h-4 bg-gray-400" />
          <p className="text-sm text-ink-600">
            Attendance fines: late {money(roster?.settings?.lateFine ?? 100)},
            apology {money(roster?.settings?.absentWithApologyFine ?? 150)},
            absent {money(roster?.settings?.absentWithoutApologyFine ?? 200)}.
          </p>
          {/* {finesLocked ? (
            <p className="mt-1 text-xs font-semibold text-brand-700">
              Attendance fines generated{" "}
              {new Date(meeting.finesGeneratedAt!).toLocaleString()}
            </p>
          ) : null} */}
        </div>
        <div className="flex flex-wrap gap-2">
          {onCreateManualFine && !closed ? (
            <Button
              variant="secondary2"
              rounded="full"
              size="sm"
              icon={<FiPlus />}
              disabled={blocked}
              onClick={() => setShowManualModal(true)}
            >
              Add manual fine
            </Button>
          ) : null}
        </div>
      </div>

      <div className="space-y-3 px-3">
        <SegmentedTabs
          variant="line"
          aria-label="Fine lists"
          value={fineTab}
          onChange={(next) => setFineTab(next as "deferred" | "today")}
          tabs={[
            {
              value: "deferred",
              label: "Deferred / carried-forward",
              count: rows.filter((row) => row.carriedForward).length,
            },
            {
              value: "today",
              label: "Today's fines",
              count: rows.filter((row) => !row.carriedForward).length,
            },
          ]}
        />
        <DataTable
          columns={columns}
          showAutoNumber
          rows={filtered.filter((row) =>
            fineTab === "deferred"
              ? Boolean(row.carriedForward)
              : !row.carriedForward,
          )}
          getRowKey={(row) => row.id}
          search
          searchValue={search}
          onSearchChange={setSearch}
          searchPlaceholder="Search fines by member or type"
          emptyTitle={
            search
              ? "No matching fines"
              : fineTab === "deferred"
                ? "No carried-forward fines."
                : "No fines for this meeting."
          }
          emptyMessage={search ? "Try a different search." : undefined}
        />
      </div>

      <Modal
        open={!!waiverFine}
        title="Waive fine"
        subtitle={
          waiverFine
            ? `${waiverFine.memberName} · ${money(waiverFine.amount)}`
            : ""
        }
        onClose={() => {
          if (!busy) setWaiverFine(null);
        }}
        footer={
          <div className="flex justify-end gap-2">
            <Button
              variant="secondary"
              disabled={!!busy}
              onClick={() => setWaiverFine(null)}
            >
              Cancel
            </Button>
            <Button
              disabled={blocked || waiverReason.trim().length < 3}
              isLoading={busy === `fine-waive-${waiverFine?.id}`}
              onClick={async () => {
                if (!waiverFine) return;
                try {
                  await onWaive(waiverFine.id, waiverReason.trim());
                  setWaiverFine(null);
                } catch {
                  /* Keep the reason available for retry. */
                }
              }}
            >
              Confirm waiver
            </Button>
          </div>
        }
      >
        <label className="text-sm font-medium text-ink-700">
          Reason for agreed waiver
          <textarea
            className="mt-2 min-h-24 w-full rounded-lg border border-ink-200 px-3 py-2"
            value={waiverReason}
            maxLength={1000}
            disabled={!!busy}
            onChange={(event) => setWaiverReason(event.target.value)}
          />
        </label>
        <p className="mt-2 text-xs text-ink-500">
          The fine and waiver decision remain in the audit history.
        </p>
      </Modal>

      <div className="border-t border-ink-200 bg-white px-4 py-3 mx-4 mt-6">
        <div className="flex items-center gap-3">
          <h3 className="text-sm lg:text-[0.95rem] font-bold text-secondary-700">
            Matters arising
          </h3>

          <div className="w-px h-4 bg-gray-300" />
          <p className="mt-1 text-sm text-ink-600">
            Record any matters arising before proceeding to collections.
          </p>
        </div>
        {closed ? (
          <p className="mt-2 whitespace-pre-wrap text-sm text-ink-700">
            {meeting.mattersArising?.trim() || "Nothing recorded."}
          </p>
        ) : (
          <>
            <textarea
              className="mt-3 min-h-30 w-full rounded-lg border border-ink-200 px-3 py-2 text-sm text-ink-800"
              value={mattersArisingDraft}
              onChange={(e) => onMattersArisingChange(e.target.value)}
              placeholder="Type matters arising from this sitting..."
              disabled={blocked}
            />
            <div className="mt-3 flex justify-end">
              <Button
                size="sm"
                rounded="full"
                variant="secondary2"
                disabled={blocked}
                isLoading={busy === "matters-arising"}
                onClick={onSaveMattersArising}
              >
                Save matters arising
              </Button>
            </div>
          </>
        )}
      </div>

      <Modal
        open={showManualModal}
        title="Add manual fine"
        subtitle="Record a fine introduced during the meeting (not from attendance)."
        onClose={() => setShowManualModal(false)}
        footer={
          <div className="flex justify-end gap-2">
            <Button
              variant="secondary"
              onClick={() => setShowManualModal(false)}
            >
              Cancel
            </Button>
            <Button
              variant="secondary2"
              disabled={
                blocked ||
                !manualMemberId ||
                Number(manualAmount) <= 0 ||
                manualReason.trim().length < 3
              }
              isLoading={busy === "manual-fine"}
              onClick={submitManualFine}
            >
              Add fine
            </Button>
          </div>
        }
      >
        <div className="space-y-3">
          <SearchableDropdown
            label="Member"
            options={memberOptions}
            value={manualMemberId}
            onChange={setManualMemberId}
            placeholder="Search member"
          />
          <label className="text-xs font-semibold text-ink-600">
            Amount (KES)
            <input
              type="number"
              min={0}
              step="0.01"
              className="mt-1 w-full rounded-lg border border-ink-200 px-3 py-2 text-sm"
              value={manualAmount}
              onChange={(e) => setManualAmount(e.target.value)}
            />
          </label>
          <label className="text-xs font-semibold text-ink-600">
            Fine type (optional)
            <input
              className="mt-1 w-full rounded-lg border border-ink-200 px-3 py-2 text-sm"
              value={manualFineType}
              onChange={(e) => setManualFineType(e.target.value)}
            />
          </label>
          <label className="text-xs font-semibold text-ink-600">
            Reason (required)
            <textarea
              className="mt-1 min-h-22 w-full rounded-lg border border-ink-200 px-3 py-2 text-sm"
              value={manualReason}
              onChange={(e) => setManualReason(e.target.value)}
              placeholder="Describe why this fine was imposed"
            />
          </label>
        </div>
      </Modal>
    </div>
  );
}
