import { useMemo, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { StatusBadge, toneToStatusVariant } from "@/components/ui/StatusBadge";
import DataTable from "@/components/ui/DataTable";
import Select from "@/components/ui/Select";
import { money, tone } from "@/pages/admin/shared/adminFormatters";
import type { MeetingRecord, MeetingRoster } from "../../types";
import {
  finePreview,
  isCorrectionMode,
  isMeetingClosed,
  resolveAttendanceStatus,
} from "../../utils";
import { FaSave } from "react-icons/fa";
import { TbEdit } from "react-icons/tb";

type AttendanceRow = {
  id: string;
  memberId: string;
  membershipNumber: string;
  name: string;
  apology: MeetingRoster["members"][0]["apology"];
  status: string;
  finePreview: number;
  isMarked: boolean;
  joinedLater: boolean;
  apologyLocked: boolean;
};

type Props = {
  meeting: MeetingRecord;
  roster: MeetingRoster | null;
  busy: string;
  attendanceDraft: Record<string, string>;
  setAttendanceDraft: React.Dispatch<
    React.SetStateAction<Record<string, string>>
  >;
  savedAttendanceIds: Record<string, boolean>;
  onSaveRow: (memberId: string) => void;
  onSaveAll: () => void;
  onReviewApology: (id: string, decision: "ACCEPTED" | "REJECTED") => void;
};

const STATUS_LABELS: Record<string, string> = {
  PRESENT_ON_TIME: "Present on time",
  PRESENT_LATE: "Present late",
  LATE: "Present late",
  LEFT_EARLY: "Left early",
  VIRTUAL_PRESENT: "Virtual present",
  ABSENT_WITH_APOLOGY: "Absent with apology",
  ABSENT_WITHOUT_APOLOGY: "Absent without apology",
  EXCUSED: "Excused",
};

function attendanceRowClass(status: string) {
  if (["PRESENT_ON_TIME", "VIRTUAL_PRESENT", "EXCUSED"].includes(status))
    return "bg-ink-50";
  if (["PRESENT_LATE", "LATE", "LEFT_EARLY"].includes(status))
    return "bg-amber-50";
  if (status === "ABSENT_WITH_APOLOGY") return "bg-sky-50";
  if (status === "ABSENT_WITHOUT_APOLOGY") return "bg-red-50";
  return "";
}

export function AttendanceStep({
  meeting,
  roster,
  busy,
  attendanceDraft,
  setAttendanceDraft,
  savedAttendanceIds,
  onSaveRow,
  onSaveAll,
  onReviewApology,
}: Props) {
  const [search, setSearch] = useState("");
  const [markFilter, setMarkFilter] = useState("all");
  const [editingIds, setEditingIds] = useState<Record<string, boolean>>({});

  const closed = isMeetingClosed(meeting);
  const finalized = Boolean(meeting.attendanceFinalizedAt);
  const needsStart = ["SCHEDULED", "NOTICE_SENT", "OPEN"].includes(
    meeting.status,
  );
  const attendanceLocked =
    ["CLOSED", "COMPLETED", "CANCELLED"].includes(meeting.status) ||
    (finalized && !isCorrectionMode(meeting));
  const blocked = !!busy || attendanceLocked;

  const rows = useMemo<AttendanceRow[]>(() => {
    return (roster?.members ?? []).map((row) => {
      const status = resolveAttendanceStatus(
        row,
        attendanceDraft[row.member.id],
      );
      const isMarked = Boolean(
        savedAttendanceIds[row.member.id] ?? row.attendance?.attendanceStatus,
      );
      const apologyLocked = row.apology?.status === "ACCEPTED";
      return {
        id: row.member.id,
        memberId: row.member.id,
        membershipNumber: row.member.membershipNumber,
        name: row.member.name,
        apology: row.apology,
        status,
        finePreview:
          (closed || row.joinedLater) && !isMarked
            ? 0
            : finePreview(status, roster?.settings),
        isMarked,
        joinedLater:
          Boolean(row.joinedLater) &&
          !isMarked &&
          !attendanceDraft[row.member.id],
        apologyLocked,
      };
    });
  }, [attendanceDraft, closed, roster, savedAttendanceIds]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows
      .filter((row) => {
        if (closed && row.joinedLater) return false;
        if (markFilter === "marked" && !row.isMarked) return false;
        if (markFilter === "unmarked" && row.isMarked) return false;
        if (!q) return true;
        return [row.membershipNumber, row.name].some((v) =>
          v.toLowerCase().includes(q),
        );
      })
      .sort((a, b) => {
        if (a.isMarked !== b.isMarked) return a.isMarked ? 1 : -1;
        return a.membershipNumber.localeCompare(b.membershipNumber);
      });
  }, [closed, markFilter, rows, search]);

  return (
    <div className="space-y-3">
      <div className="py-4 px-2 ">
        <div className="flex items-center gap-3">
          <p className="text-base font-semibold text-gray-800">
            {closed
              ? "Attendance and apologies"
              : "Confirm attendance and apologies"}
          </p>
          <div className="w-px h-4 bg-gray-400" />
          <p className="text-sm text-gray-600">
            {closed
              ? `${rows.filter((row) => row.isMarked && !row.status.startsWith("ABSENT")).length} of ${rows.filter((row) => !row.joinedLater).length} members attended.`
              : needsStart
                ? "Start the meeting before recording attendance."
                : finalized
                  ? isCorrectionMode(meeting)
                    ? "Correction mode is active. Update attendance, then re-close the meeting."
                    : "Attendance is finalized and locked for this meeting."
                  : "Mark each member, then save all and finalize before continuing to Fines. Attendance fines are generated automatically."}
          </p>
        </div>
       
          <div className="mt-3 flex flex-wrap gap-2">
          {!needsStart && !attendanceLocked ? (
            <Button
              size="sm"
              rounded="full"
              variant="secondary2"
              disabled={blocked}
              isLoading={busy === "attendance-finalize"}
              loadingText="Saving..."
              onClick={onSaveAll}
              icon={<FaSave className="w-4 h-4" />}
            >
              Save all and finalize
            </Button>
             ) : null}
            {finalized ? (
              <p className="mt-2 text-xs font-semibold text-brand-700">
                Finalized{" "}
                {new Date(meeting.attendanceFinalizedAt!).toLocaleString()}
              </p>
            ) : null} 
          </div>
       
      </div>

      <DataTable<AttendanceRow>
        columns={[
          {
            header: "Member",
            render: (row) => (
              <div>
                <p className="font-bold text-gray-700 text-sm lg:text-[0.9rem]">{row.name}</p>
                <p className="text-xs mt-1 text-gray-500">{row.membershipNumber}</p>
              </div>
            ),
          },
          {
            header: "Apology",
            render: (row) =>
              row.apology ? (
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge status={row.apology.status} variant={toneToStatusVariant(tone(row.apology.status))} />
                    {row.apology.status === "SUBMITTED" && !finalized ? (
                      <>
                        <Button
                          size="xxs"
                          variant="secondary"
                          disabled={blocked}
                          onClick={() =>
                            onReviewApology(row.apology!.id, "ACCEPTED")
                          }
                        >
                          Accept
                        </Button>
                        <Button
                          size="xxs"
                          variant="danger"
                          disabled={blocked}
                          onClick={() =>
                            onReviewApology(row.apology!.id, "REJECTED")
                          }
                        >
                          Reject
                        </Button>
                      </>
                    ) : null}
                  </div>
                  <p className="max-w-xs text-xs text-ink-500">
                    {row.apology.reason}
                  </p>
                </div>
              ) : (
                <span className="text-ink-500">None</span>
              ),
          },
          {
            header: "Status",
            render: (row) =>
              row.joinedLater && attendanceLocked ? (
                <Badge size="xs">Joined after attendance</Badge>
              ) : closed ? (
                <span className="font-medium text-ink-900">
                  {row.isMarked
                    ? (STATUS_LABELS[row.status] ?? row.status)
                    : "Not recorded"}
                </span>
              ) : (
                <>
                  <Select
                  dense
                    value={row.status}
                    aria-label={`Attendance status for ${row.name}`}
                    disabled={
                      blocked ||
                      needsStart ||
                      row.apologyLocked ||
                      (row.isMarked && !editingIds[row.memberId])
                    }
                    onChange={(e) =>
                      setAttendanceDraft((s) => ({
                        ...s,
                        [row.memberId]: e.target.value,
                      }))
                    }
                    className="rounded-lg border border-ink-200 px-3 py-2 text-sm"
                  >
                    <option value="PRESENT_ON_TIME">Present on time</option>
                    <option value="PRESENT_LATE">Present late</option>
                    <option value="VIRTUAL_PRESENT">Virtual present</option>
                    <option value="ABSENT_WITH_APOLOGY">
                      Absent with apology
                    </option>
                    <option value="ABSENT_WITHOUT_APOLOGY">
                      Absent without apology
                    </option>
                    <option value="EXCUSED">Excused</option>
                  </Select>
                </>
              ),
          },
          {
            header: closed ? "Fine" : "Fine preview",
            render: (row) => (
              <span className="font-semibold">{money(row.finePreview)}</span>
            ),
          },
        ]}
        rows={filtered}
        getRowKey={(row) => row.id}
        getRowClassName={(row) =>
          row.joinedLater || (closed && !row.isMarked)
            ? ""
            : attendanceRowClass(row.status)
        }
        showAutoNumber
        showCheckboxes={!closed}
        isRowSelected={(row) => row.isMarked}
        isRowSelectable={() => !blocked && !needsStart}
        search
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search member name or number"
        actionsButtons={
          <Select
            value={markFilter}
            onChange={(e) => setMarkFilter(e.target.value)}
            className="min-w-32"
          >
            <option value="all">All rows</option>
            <option value="marked">Marked only</option>
            <option value="unmarked">Unmarked only</option>
          </Select>
        }
        actions={
          closed
            ? undefined
            : (row) => {
                const editing = editingIds[row.memberId] || !row.isMarked;
                return (
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={blocked || needsStart || row.apologyLocked}
                    title={
                      attendanceLocked
                        ? "Attendance is locked for this meeting"
                        : needsStart
                          ? "Start the meeting to record attendance"
                          : row.apologyLocked
                            ? "Accepted apologies are locked"
                            : undefined
                    }
                    icon={editing ? <FaSave /> : <TbEdit />}
                    isLoading={busy === `attendance-${row.memberId}`}
                    loadingText="Saving..."
                    onClick={() => {
                      if (editing) {
                        void onSaveRow(row.memberId);
                        setEditingIds((s) => ({ ...s, [row.memberId]: false }));
                      } else {
                        setEditingIds((s) => ({ ...s, [row.memberId]: true }));
                      }
                    }}
                  >
                    {attendanceLocked ? "Locked" : editing ? "Save" : "Change"}
                  </Button>
                );
              }
        }
        emptyTitle="No members"
        emptyMessage="Active members will appear here once the roster loads."
        clientPagination={false}
      />
    </div>
  );
}
