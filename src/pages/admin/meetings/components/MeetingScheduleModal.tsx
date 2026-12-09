import { useEffect, useState } from "react";
import { FiCalendar, FiMapPin, FiPaperclip } from "react-icons/fi";
import { Button } from "@/components/ui/Button";
import { CentreModal } from "@/components/ui/CentreModal";
import Input from "@/components/ui/Input";
import { MultiFileUpload, type FileUploadItem } from "@/components/ui/MultiFileUpload";
import { RichTextEditor } from "@/components/ui/RichTextEditor";
import Select from "@/components/ui/Select";
import ToggleSwitch from "@/components/ui/ToggleSwitch";

const MAX_DOCUMENTS = 6;
const MAX_DOCUMENT_BYTES = 8 * 1024 * 1024;
const MAX_TOTAL_BYTES = 15 * 1024 * 1024;
const ACCEPTED_DOCUMENTS = ".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.png,.jpg,.jpeg,.webp";

export type ScheduleForm = {
  meetingType: string;
  meetingDate: string;
  venue: string;
  virtualLink: string;
  agenda: string;
  notifyMembersByEmail: boolean;
};
type Props = {
  open: boolean;
  busy: boolean;
  form: ScheduleForm;
  onChange: (form: ScheduleForm) => void;
  onClose: () => void;
  onSubmit: (documents: File[]) => void;
};

function fileItems(files: File[], busy: boolean): FileUploadItem[] {
  return files.map((file, index) => ({
    id: String(index),
    name: file.name,
    size: file.size,
    status: busy ? "uploading" : "queued",
    progress: busy ? 45 : 0,
    removable: !busy,
  }));
}

export function MeetingScheduleModal({
  open,
  busy,
  form,
  onChange,
  onClose,
  onSubmit,
}: Props) {
  const [files, setFiles] = useState<File[]>([]);
  const [uploadError, setUploadError] = useState("");
  const [editorReady, setEditorReady] = useState(false);

  useEffect(() => {
    if (!open) {
      setFiles([]);
      setUploadError("");
      setEditorReady(false);
      return;
    }
    const frame = requestAnimationFrame(() => setEditorReady(true));
    return () => cancelAnimationFrame(frame);
  }, [open]);

  function submit() {
    const total = files.reduce((sum, file) => sum + file.size, 0);
    if (total > MAX_TOTAL_BYTES) {
      setUploadError("These documents together are larger than 15 MB. Remove one before scheduling.");
      return;
    }
    setUploadError("");
    onSubmit(files);
  }

  const documentCount = files.length;

  return (
    <CentreModal
      open={open}
      title="Schedule meeting"
      subtitle="Set the arrangements and attach anything members should read."
      size="xl"
      onClose={() => {
        if (!busy) onClose();
      }}
      footer={
        <div className="flex w-full flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <span className="text-xs text-slate-500">
            All meeting times use East Africa Time (EAT).
            {documentCount
              ? ` ${documentCount} document${documentCount === 1 ? "" : "s"} will be saved with this meeting.`
              : ""}
          </span>
          <div className="flex justify-end gap-2">
            <Button
              size="sm"
              variant="secondary"
              disabled={busy}
              onClick={onClose}
            >
              Cancel
            </Button>
            <Button
              size="sm"
              icon={<FiCalendar />}
              disabled={!form.meetingDate}
              isLoading={busy}
              loadingText="Scheduling..."
              onClick={submit}
            >
              {form.notifyMembersByEmail ? "Schedule and notify" : "Schedule meeting"}
            </Button>
          </div>
        </div>
      }
    >
      <div className="space-y-5">
        <section className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4">
          <div className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
            <FiCalendar className="text-secondary-600" /> Meeting arrangements
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Select
              label="Meeting type"
              aria-label="Meeting type"
              disabled={busy}
              options={[
                { label: "Ordinary", value: "ORDINARY" },
                { label: "AGM", value: "AGM" },
                { label: "Special general", value: "SPECIAL_GENERAL" },
                { label: "Management committee", value: "MANAGEMENT_COMMITTEE" },
              ]}
              value={form.meetingType}
              onChange={(e) => onChange({ ...form, meetingType: e.target.value })}
            />
            <Input
              label="Date and time (Nairobi)"
              aria-label="Date and time (Nairobi)"
              type="datetime-local"
              disabled={busy}
              value={form.meetingDate}
              onChange={(e) => onChange({ ...form, meetingDate: e.target.value })}
            />
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 p-4">
          <div className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
            <FiMapPin className="text-secondary-600" /> Location and online access
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              label="Venue"
              aria-label="Venue"
              disabled={busy}
              value={form.venue}
              placeholder="Meeting location"
              onChange={(e) => onChange({ ...form, venue: e.target.value })}
            />
            <Input
              label="Virtual meeting link (optional)"
              aria-label="Virtual meeting link (optional)"
              type="url"
              disabled={busy}
              value={form.virtualLink ?? ""}
              placeholder="https://meet.google.com/..."
              onChange={(e) => onChange({ ...form, virtualLink: e.target.value })}
            />
          </div>
          <p className="mt-2 text-xs leading-5 text-slate-500">
            The venue and online link are included in the notice sent to members.
          </p>
        </section>

        <section className="rounded-2xl border border-slate-200 p-4">
          {editorReady ? (
            <RichTextEditor
              label="Agenda"
              value={form.agenda}
              disabled={busy}
              onChange={(agenda) => onChange({ ...form, agenda })}
            />
          ) : (
            <div className="min-h-48 rounded-lg border border-slate-200 p-4 text-sm text-slate-500">
              Loading agenda editor...
            </div>
          )}
        </section>

        <section className="rounded-2xl border border-slate-200 p-4">
          <div className="mb-1 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
            <FiPaperclip className="text-secondary-600" /> Supporting documents
          </div>
          <p className="mb-4 text-xs leading-5 text-slate-500">
            Optional. Add an agenda pack, budget, or any other file members should refer to.
            {form.notifyMembersByEmail
              ? " Each file is attached to the meeting email."
              : " Turn on the email notice to attach these files to member emails."}
          </p>
          <MultiFileUpload
            items={fileItems(files, busy)}
            accept={ACCEPTED_DOCUMENTS}
            acceptedTypesLabel="PDF, Word, Excel, PowerPoint, text, or images. Up to 6 files, 8 MB each."
            multiple
            maxFiles={MAX_DOCUMENTS}
            maxBytes={MAX_DOCUMENT_BYTES}
            disabled={busy}
            error={uploadError}
            onSelect={(selected) => {
              setUploadError("");
              setFiles((current) => [...current, ...selected].slice(0, MAX_DOCUMENTS));
            }}
            onRemove={(id) => {
              setUploadError("");
              setFiles((current) => current.filter((_, index) => String(index) !== id));
            }}
          />
        </section>

        <div className="flex items-center justify-between gap-4 rounded-2xl border border-emerald-200 bg-emerald-50/70 px-4 py-3">
          <div>
            <p className="text-sm font-semibold text-slate-800">Email the meeting notice</p>
            <p className="mt-1 text-xs leading-5 text-slate-600">
              Members receive the date, venue, online link, agenda
              {documentCount ? `, and ${documentCount} attached document${documentCount === 1 ? "" : "s"}` : ""}.
            </p>
          </div>
          <ToggleSwitch
            checked={form.notifyMembersByEmail}
            onChange={(checked) => onChange({ ...form, notifyMembersByEmail: checked })}
            variant="success"
            title="Email members"
          />
        </div>
      </div>
    </CentreModal>
  );
}
