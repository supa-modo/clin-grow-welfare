import { useEffect, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import {
  FiCalendar,
  FiEye,
  FiPlay,
  FiRefreshCw,
  FiTrash2,
  FiXCircle,
  FiCheckCircle,
} from "react-icons/fi";
import { TbCalendarPlus } from "react-icons/tb";
import { Button } from "@/components/ui/Button";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { RefreshIconButton } from "@/components/ui/RefreshIconButton";
import { DataTable, type Column } from "@/components/ui/DataTable";
import {
  RowActionsMenu,
  type RowActionItem,
} from "@/components/ui/RowActionsMenu";
import { NotificationModal } from "@/components/ui/NotificationModal";
import { hasPermission } from "@/components/ProtectedRoute";
import { useAuthStore } from "@/store/auth";
import { useUiStore } from "@/store/uiStore";
import { api } from "@/services/api";
import { getApiError } from "@/pages/admin/shared/adminFormatters";
import { MeetingScheduleModal } from "./components/MeetingScheduleModal";
import { MeetingRescheduleModal } from "./components/MeetingRescheduleModal";
import {
  agendaText,
  cleanAgendaItems,
  DEFAULT_AGENDA_ITEMS,
} from "@/lib/meetingAgenda";
import type { MeetingRecord } from "./types";
import Select from "@/components/ui/Select";

const statuses = [
  "SCHEDULED",
  "NOTICE_SENT",
  "OPEN",
  "ATTENDANCE_RECORDING",
  "COLLECTIONS_OPEN",
  "LOAN_WINDOW_OPEN",
  "CLOSING_REVIEW",
  "CLOSED",
  "CANCELLED",
];
const humanize = (value: string) =>
  value
    .toLowerCase()
    .replace(/_/g, " ")
    .replace(/^./, (c) => c.toUpperCase());
const dateFormat = (value: string, time = false) =>
  new Date(value).toLocaleString("en-KE", {
    timeZone: "Africa/Nairobi",
    ...(time
      ? { hour: "2-digit", minute: "2-digit" }
      : { day: "numeric", month: "short", year: "numeric" }),
  });
const unstarted = (m: MeetingRecord) =>
  ["SCHEDULED", "NOTICE_SENT", "OPEN"].includes(m.status) &&
  !m.ceremonyStep &&
  !m.attendanceFinalizedAt &&
  !m.collectionsFinalizedAt &&
  !m.loanStageReachedAt;

export function MeetingsPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [params, setParams] = useSearchParams();
  const page = Math.max(1, Math.floor(Number(params.get("page")) || 1));
  const pageSize = [10, 20, 25, 50, 100, 200].includes(
    Number(params.get("size")),
  )
    ? Number(params.get("size"))
    : 50;
  const status = params.get("status") ?? "";
  const search = params.get("search") ?? "";
  const [rows, setRows] = useState<MeetingRecord[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  const [busy, setBusy] = useState(false);
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [rescheduling, setRescheduling] = useState<MeetingRecord | null>(null);
  const [pending, setPending] = useState<{
    meeting: MeetingRecord;
    action: "delete" | "cancel";
  } | null>(null);
  const [form, setForm] = useState({
    meetingType: "ORDINARY",
    meetingDate: "",
    venue: "CREATES Meeting Room",
    virtualLink: "",
    agendaItems: DEFAULT_AGENDA_ITEMS,
    notifyMembersByEmail: true,
  });
  const user = useAuthStore((s) => s.user);
  const canManage = hasPermission(user, "officialsPortal.meetings.create");
  const canStart = hasPermission(
    user,
    "officialsPortal.meetings.recordAttendance",
  );
  const canClose = hasPermission(user, "officialsPortal.meetings.publish");
  const toastSuccess = useUiStore((s) => s.toastSuccess);
  const toastError = useUiStore((s) => s.toastError);
  const changeQuery = (updates: Record<string, string>) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        Object.entries(updates).forEach(([key, value]) =>
          value ? next.set(key, value) : next.delete(key),
        );
        return next;
      },
      { replace: true },
    );
  const refresh = async () => {
    setRevision((value) => value + 1);
  };
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    const timer = window.setTimeout(
      () => {
        api
          .get("/meetings", {
            params: {
              page,
              pageSize,
              status: status || undefined,
              search: search || undefined,
              view: "summary",
            },
            signal: controller.signal,
          })
          .then((res) => {
            if (controller.signal.aborted) return;
            setRows(res.data.data ?? []);
            setTotal(res.data.meta?.total ?? 0);
            const pages = res.data.meta?.totalPages ?? 1;
            if (page > pages) changeQuery({ page: String(pages) });
          })
          .catch((err) => {
            if (!controller.signal.aborted) {
              setRows([]);
              setTotal(0);
              setError(getApiError(err));
            }
          })
          .finally(() => {
            if (!controller.signal.aborted) setLoading(false);
          });
      },
      search ? 250 : 0,
    );
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
    // Query values form the request identity; abort prevents stale responses replacing the current page.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, pageSize, status, search, revision]);
  const openMeeting = (meeting: MeetingRecord) =>
    navigate(meeting.id, { state: { meetingsSearch: location.search } });
  const create = async (documents: File[]) => {
    if (!form.meetingDate) {
      toastError("Meeting date required", "Choose the meeting date and time.");
      return;
    }
    if (form.virtualLink.trim()) {
      try {
        const url = new URL(form.virtualLink.trim());
        if (!["http:", "https:"].includes(url.protocol)) throw new Error();
      } catch {
        toastError(
          "Invalid virtual link",
          "Use a complete https:// or http:// meeting link.",
        );
        return;
      }
    }
    setBusy(true);
    try {
      const meetingDate = new Date(
        `${form.meetingDate}:00+03:00`,
      ).toISOString();
      if (documents.length) {
        const body = new FormData();
        body.append("meetingType", form.meetingType);
        body.append("meetingDate", meetingDate);
        body.append("venue", form.venue);
        body.append("virtualLink", form.virtualLink);
        body.append(
          "agendaItems",
          JSON.stringify(cleanAgendaItems(form.agendaItems)),
        );
        body.append("notifyMembersByEmail", String(form.notifyMembersByEmail));
        for (const file of documents) body.append("documents", file);
        await api.post("/meetings", body);
      } else {
        await api.post("/meetings", {
          ...form,
          agendaItems: cleanAgendaItems(form.agendaItems),
          meetingDate,
        });
      }
      setScheduleOpen(false);
      changeQuery({ page: "1", search: "", status: "" });
      await refresh();
      const attachmentNote = documents.length
        ? form.notifyMembersByEmail
          ? ` ${documents.length} document${documents.length === 1 ? "" : "s"} will be attached to the email.`
          : ` ${documents.length} document${documents.length === 1 ? "" : "s"} are saved on the meeting for members to download.`
        : "";
      toastSuccess(
        "Meeting scheduled",
        (form.notifyMembersByEmail
          ? "Members will receive the meeting notice according to their notification settings."
          : "Members have been notified in the portal.") + attachmentNote,
      );
    } catch (err) {
      toastError("Could not schedule meeting", getApiError(err));
    } finally {
      setBusy(false);
    }
  };
  const confirm = async (reason: string) => {
    if (!pending) return;
    const { meeting, action } = pending;
    setPending(null);
    setBusy(true);
    try {
      if (action === "delete") await api.delete(`/meetings/${meeting.id}`);
      else await api.post(`/meetings/${meeting.id}/cancel`, { reason });
      await refresh();
      toastSuccess(
        action === "delete" ? "Meeting deleted" : "Meeting cancelled",
        meeting.meetingNumber,
      );
    } catch (err) {
      toastError("Meeting action blocked", getApiError(err));
    } finally {
      setBusy(false);
    }
  };
  const columns: Column<MeetingRecord>[] = [
    {
      id: "meeting",
      header: "Meeting",
      render: (m) => (
        <button
          onClick={() => openMeeting(m)}
          className="text-left font-bold text-gray-700 tracking-[0.01rem] hover:text-brand-700"
        >
          <span className="block">{m.meetingNumber}</span>
          <span className="mt-0.5 block text-[0.75rem] font-normal text-slate-500">
            {humanize(m.meetingType)}
          </span>
        </button>
      ),
    },
    {
      id: "date",
      header: "Date & time",
      cellClassName: "whitespace-nowrap",
      render: (m) => (
        <>
          <span className="block text-gray-700 font-bold tracking-[0.01rem]">
            {dateFormat(m.meetingDate)}
          </span>
          <span className="text-[0.75rem] text-slate-500">
            {dateFormat(m.meetingDate, true)}
          </span>
        </>
      ),
    },
    {
      id: "venue",
      header: "Location",
      render: (m) => (
        <span className="block max-w-48 truncate" title={m.venue}>
          {m.venue || "Venue pending"}
        </span>
      ),
    },
    {
      id: "status",
      header: "Status",
      render: (m) => (
        <StatusBadge status={m.status}>{humanize(m.status)}</StatusBadge>
      ),
    },
    // {
    //   id: "progress",
    //   header: "Current step",
    //   headerClassName: "hidden lg:table-cell",
    //   cellClassName: "hidden lg:table-cell",
    //   render: (m) =>
    //     m.status === "CLOSED"
    //       ? "Completed"
    //       : m.status === "CANCELLED"
    //         ? "—"
    //         : m.ceremonyStep
    //           ? humanize(m.ceremonyStep)
    //           : "Not started",
    // },
    {
      id: "agenda",
      header: "Agenda",
      headerClassName: "hidden xl:table-cell",
      cellClassName: "hidden xl:table-cell",
      render: (m) => (
        <span
          className="block max-w-84 truncate text-slate-500"
          title={agendaText(m.agenda)}
        >
          {agendaText(m.agenda) || "No agenda recorded"}
        </span>
      ),
    },
  ];
  const actions = (meeting: MeetingRecord) => {
    const items: RowActionItem[] = [
      {
        key: "view",
        label: "View details",
        icon: <FiEye />,
        onClick: () => openMeeting(meeting),
      },
    ];
    if (unstarted(meeting) && canStart)
      items.push({
        key: "start",
        label: "Start meeting",
        icon: <FiPlay />,
        onClick: () => openMeeting(meeting),
      });
    if (unstarted(meeting) && canManage)
      items.push(
        {
          key: "reschedule",
          label: "Reschedule meeting",
          icon: <FiCalendar />,
          onClick: () => setRescheduling(meeting),
          disabled: busy,
        },
        {
          key: "cancel",
          label: "Cancel meeting",
          icon: <FiXCircle />,
          onClick: () => setPending({ meeting, action: "cancel" }),
          disabled: busy,
        },
      );
    if (
      !unstarted(meeting) &&
      !["CLOSED", "COMPLETED", "CANCELLED"].includes(meeting.status) &&
      canClose
    )
      items.push({
        key: "close",
        label: "Review & close",
        icon: <FiCheckCircle />,
        onClick: () => openMeeting(meeting),
      });
    if (canManage && !["CLOSED", "COMPLETED"].includes(meeting.status))
      items.push({
        key: "delete",
        label: "Delete meeting",
        icon: <FiTrash2 />,
        variant: "danger",
        onClick: () => setPending({ meeting, action: "delete" }),
        disabled: busy,
      });
    return (
      <RowActionsMenu
        items={items}
        ariaLabel={`Actions for ${meeting.meetingNumber}`}
      />
    );
  };
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col lg:flex-row items-center gap-3">
          <h1 className="text-lg  font-bold tracking-tight text-slate-900">
            Welfare Meetings Management
          </h1>
          <div className="hidden lg:block w-px h-4 bg-gray-300" />
          <p className="mt-0.5 text-xs lg:text-[0.875rem] text-slate-500">
            Schedule welfare meetings and open a meeting to manage its workflow.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <RefreshIconButton
            size="sm"
            loading={loading}
            onClick={() => void refresh()}
          />

          {canManage ? (
            <Button
              rounded="full"
              icon={<TbCalendarPlus className="w-4 h-4" />}
              onClick={() => setScheduleOpen(true)}
            >
              Schedule New meeting
            </Button>
          ) : null}
        </div>
      </header>
      {error ? (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
        >
          {error}
        </div>
      ) : null}
      <DataTable
        columns={columns}
        rows={rows}
        getRowKey={(m) => m.id}
        showAutoNumber
        onRowClick={openMeeting}
        actions={actions}
        tableLoading={loading}
        fillContainer
        search
        searchValue={search}
        onSearchChange={(value) => changeQuery({ search: value, page: "1" })}
        searchPlaceholder="Search meeting, location or agenda..."
        searchAriaLabel="Search meetings"
        hasSearched={Boolean(search || status)}
        totalItems={total}
        currentPage={page}
        totalPages={Math.max(1, Math.ceil(total / pageSize))}
        pageSize={pageSize}
        onPageChange={(value) => changeQuery({ page: String(value) })}
        onPageSizeChange={(value) =>
          changeQuery({ size: String(value), page: "1" })
        }
        startIndex={rows.length ? (page - 1) * pageSize + 1 : 0}
        endIndex={rows.length ? (page - 1) * pageSize + rows.length : 0}
        emptyTitle="No meetings found"
        emptyMessage="Schedule a meeting or adjust your search and status filter."
        actionsButtons={
          <Select
            dense
            aria-label="Meeting status"
            placeholder=""
            value={status}
            onChange={(event) =>
              changeQuery({ status: event.target.value, page: "1" })
            }
            wrapperClassName="min-w-40"
            options={[
              { value: "", label: "All statuses" },
              ...statuses.map((value) => ({
                value,
                label: humanize(value),
              })),
            ]}
          />
        }
      />
      <MeetingScheduleModal
        open={scheduleOpen}
        busy={busy}
        form={form}
        onChange={setForm}
        onClose={() => setScheduleOpen(false)}
        onSubmit={(documents) => void create(documents)}
      />
      {rescheduling ? (
        <MeetingRescheduleModal
          open
          meeting={rescheduling}
          onClose={() => setRescheduling(null)}
          onSaved={refresh}
        />
      ) : null}
      <NotificationModal
        isOpen={Boolean(pending)}
        onClose={() => setPending(null)}
        type={pending?.action === "delete" ? "delete" : "confirm"}
        title={
          pending?.action === "delete"
            ? "Delete this meeting?"
            : "Cancel this meeting?"
        }
        message={
          pending?.action === "delete"
            ? "Only meetings without financial or governance records can be deleted. This cannot be undone."
            : "The meeting will remain in the records as cancelled. Pending reminders will stop."
        }
        confirmText={
          pending?.action === "delete" ? "Delete meeting" : "Cancel meeting"
        }
        showInput={pending?.action === "cancel"}
        inputRequired={pending?.action === "cancel"}
        inputLabel="Cancellation reason"
        inputType="textarea"
        onConfirm={(reason) => void confirm(reason)}
      />
    </div>
  );
}
