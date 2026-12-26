import { useCallback, useEffect, useMemo, useState } from "react";
import clsx from "clsx";
import {
  TbArrowBackUp,
  TbCheck,
  TbFileText,
  TbPaperclip,
  TbPencil,
  TbPlus,
} from "react-icons/tb";
import {
  apiErrorMessage,
  formatDate,
  openDependantDocument,
} from "@/components/members/memberUi";
import { Button } from "@/components/ui/Button";
import { CenteredDialog } from "@/components/ui/CenteredDialog";
import DateInput from "@/components/ui/DateInput";
import { EmptyState } from "@/components/ui/Feedback";
import Input from "@/components/ui/Input";
import { MultiFileUpload } from "@/components/ui/MultiFileUpload";
import { ReasonDialog } from "@/components/ui/ReasonDialog";
import { CardListSkeleton } from "@/components/ui/Skeleton";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { memberApi, memberPortalApi } from "@/services/memberApi";
import { useUiStore } from "@/store/uiStore";
import type { MemberDependant, MemberDependantFormValues } from "@/types/member";

const ACCEPTED_DOCUMENTS = ".pdf,.jpg,.jpeg,.png,.webp";

type DependantsPanelProps = {
  memberId?: string;
  scope: "member" | "admin";
  canVerify?: boolean;
  /** When true, omits outer card chrome for use inside another panel. */
  embedded?: boolean;
};

const emptyForm: MemberDependantFormValues = {
  fullName: "",
  relationship: "",
  dateOfBirth: "",
  idNumber: "",
  phone: "",
  notes: "",
};

function toForm(dependant: MemberDependant): MemberDependantFormValues {
  return {
    fullName: dependant.fullName,
    relationship: dependant.relationship,
    dateOfBirth: dependant.dateOfBirth?.slice(0, 10) ?? "",
    idNumber: dependant.idNumber ?? "",
    phone: dependant.phone ?? "",
    notes: dependant.notes ?? "",
  };
}

export function DependantsPanel({
  memberId,
  scope,
  canVerify = false,
  embedded = false,
}: DependantsPanelProps) {
  const toastSuccess = useUiStore((s) => s.toastSuccess);
  const [dependants, setDependants] = useState<MemberDependant[]>([]);
  const [form, setForm] = useState<MemberDependantFormValues>(emptyForm);
  const [editing, setEditing] = useState<MemberDependant | null>(null);
  const [returning, setReturning] = useState<MemberDependant | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [uploadFor, setUploadFor] = useState<string | null>(null);
  const [uploadingFile, setUploadingFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [formError, setFormError] = useState("");

  const adminMemberId = scope === "admin" ? memberId : undefined;

  const load = useCallback(async () => {
    setError("");
    try {
      setDependants(
        adminMemberId
          ? await memberApi.dependants(adminMemberId)
          : await memberPortalApi.dependants(),
      );
    } catch (err) {
      setError(apiErrorMessage(err, "Dependants could not be loaded."));
    } finally {
      setLoading(false);
    }
  }, [adminMemberId]);

  useEffect(() => {
    setLoading(true);
    void load();
  }, [load]);

  const isValid = useMemo(
    () =>
      form.fullName.trim().length >= 2 && form.relationship.trim().length >= 2,
    [form],
  );

  const run = async (key: string, action: () => Promise<unknown>) => {
    setBusy(key);
    setError("");
    try {
      await action();
      await load();
      return true;
    } catch (err) {
      setError(apiErrorMessage(err));
      return false;
    } finally {
      setBusy("");
    }
  };

  const openForm = (dependant: MemberDependant | null) => {
    setEditing(dependant);
    setForm(dependant ? toForm(dependant) : emptyForm);
    setFormError("");
    setFormOpen(true);
  };

  const save = async () => {
    if (!isValid) return;
    setBusy("save");
    setFormError("");
    try {
      if (editing) {
        await (adminMemberId
          ? memberApi.updateDependant(adminMemberId, editing.id, form)
          : memberPortalApi.updateDependant(editing.id, form));
      } else {
        await (adminMemberId
          ? memberApi.createDependant(adminMemberId, form)
          : memberPortalApi.createDependant(form));
      }
      setFormOpen(false);
      toastSuccess(
        editing ? "Dependant updated" : "Dependant added",
        "An official will check the details and documents.",
      );
      await load();
    } catch (err) {
      setFormError(apiErrorMessage(err));
    } finally {
      setBusy("");
    }
  };

  const upload = async (dependant: MemberDependant, files: File[]) => {
    const file = files[0];
    if (!file) return;
    setUploadingFile(file);
    const done = await run(`upload:${dependant.id}`, () =>
      adminMemberId
        ? memberApi.uploadDependantDocument(adminMemberId, dependant.id, file)
        : memberPortalApi.uploadDependantDocument(dependant.id, file),
    );
    setUploadingFile(null);
    if (done) {
      setUploadFor(null);
      toastSuccess("Document added", file.name);
    }
  };

  const openDocument = async (dependant: MemberDependant, documentId: string) => {
    setError("");
    try {
      await openDependantDocument(
        adminMemberId
          ? memberApi.dependantDocumentUrl(adminMemberId, dependant.id, documentId)
          : memberPortalApi.dependantDocumentUrl(dependant.id, documentId),
      );
    } catch {
      setError("The document could not be opened.");
    }
  };

  const verify = async (dependant: MemberDependant) => {
    if (!adminMemberId) return;
    if (
      await run(`verify:${dependant.id}`, () =>
        memberApi.verifyDependant(adminMemberId, dependant.id),
      )
    )
      toastSuccess("Dependant verified", dependant.fullName);
  };

  const sendBack = async (reason: string) => {
    if (!adminMemberId || !returning) return;
    const name = returning.fullName;
    const done = await run(`return:${returning.id}`, () =>
      memberApi.returnDependant(adminMemberId, returning.id, reason),
    );
    setReturning(null);
    if (done) toastSuccess("Returned to the member", name);
  };

  const setField = (key: keyof MemberDependantFormValues, value: string) =>
    setForm((current) => ({ ...current, [key]: value }));

  return (
    <section
      className={clsx(
        !embedded && "rounded-2xl border border-ink-200/80 bg-white p-4 sm:px-5",
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-sm font-bold text-ink-900">Dependants</h3>
        <Button
          type="button"
          size="sm"
          rounded="full"
          variant="secondary"
          icon={<TbPlus className="h-4 w-4" />}
          onClick={() => openForm(null)}
        >
          Add dependant
        </Button>
      </div>

      {error ? (
        <p
          role="alert"
          className="mt-3 rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700"
        >
          {error}
        </p>
      ) : null}

      <div className="mt-3">
        {loading ? (
          <CardListSkeleton count={2} />
        ) : dependants.length ? (
          <ul className="divide-y divide-ink-100">
            {dependants.map((dependant) => {
              const documents = dependant.documents ?? [];
              const returned = Boolean(dependant.returnedAt) && !dependant.verifiedAt;
              const uploading = busy === `upload:${dependant.id}`;
              return (
                <li key={dependant.id} className="py-4 first:pt-1 last:pb-0">
                  <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h4 className="break-words text-sm font-semibold text-ink-900">
                          {dependant.fullName}
                        </h4>
                        <StatusBadge
                          variant={
                            dependant.verifiedAt
                              ? "success"
                              : returned
                                ? "danger"
                                : "warning"
                          }
                        >
                          {dependant.verifiedAt
                            ? "Verified"
                            : returned
                              ? "Changes needed"
                              : "Awaiting check"}
                        </StatusBadge>
                      </div>
                      <p className="mt-1 text-xs text-ink-500">
                        {[
                          dependant.relationship,
                          dependant.dateOfBirth
                            ? `Born ${formatDate(dependant.dateOfBirth)}`
                            : null,
                          dependant.idNumber ? `ID ${dependant.idNumber}` : null,
                          dependant.phone,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                      {dependant.notes ? (
                        <p className="mt-1.5 break-words text-sm text-ink-600">
                          {dependant.notes}
                        </p>
                      ) : null}
                      {dependant.verifiedAt ? (
                        <p className="mt-1 text-xs text-ink-500">
                          Verified {formatDate(dependant.verifiedAt)} by{" "}
                          {dependant.verifiedByName ??
                            dependant.verifiedByUser?.name ??
                            "an official"}
                        </p>
                      ) : null}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        type="button"
                        size="sm"
                        rounded="full"
                        variant="secondary"
                        icon={<TbPencil className="h-4 w-4" />}
                        onClick={() => openForm(dependant)}
                      >
                        Edit
                      </Button>
                      {canVerify && adminMemberId && !dependant.verifiedAt ? (
                        <>
                          {!returned ? (
                            <Button
                              type="button"
                              size="sm"
                              rounded="full"
                              variant="secondary"
                              icon={<TbArrowBackUp className="h-4 w-4" />}
                              disabled={Boolean(busy)}
                              onClick={() => setReturning(dependant)}
                            >
                              Return
                            </Button>
                          ) : null}
                          <Button
                            type="button"
                            size="sm"
                            rounded="full"
                            icon={<TbCheck className="h-4 w-4" />}
                            isLoading={busy === `verify:${dependant.id}`}
                            disabled={Boolean(busy) || !documents.length}
                            title={documents.length ? undefined : "Add a document first"}
                            onClick={() => void verify(dependant)}
                          >
                            Verify
                          </Button>
                        </>
                      ) : null}
                    </div>
                  </div>

                  {returned ? (
                    <p className="mt-3 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">
                      <span className="font-semibold">
                        Returned {formatDate(dependant.returnedAt)}:
                      </span>{" "}
                      {dependant.returnReason}
                    </p>
                  ) : null}

                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    {documents.map((document) => (
                      <button
                        key={document.id}
                        type="button"
                        onClick={() => void openDocument(dependant, document.id)}
                        className="inline-flex max-w-full items-center gap-1.5 rounded-full bg-ink-100 px-3 py-1.5 text-xs font-medium text-ink-800 transition hover:bg-ink-200"
                      >
                        <TbFileText className="h-4 w-4 shrink-0 text-primary-700" />
                        <span className="truncate">{document.fileName}</span>
                      </button>
                    ))}
                    {uploadFor !== dependant.id ? (
                      <button
                        type="button"
                        onClick={() => setUploadFor(dependant.id)}
                        className="inline-flex items-center gap-1.5 rounded-full px-2 py-1.5 text-xs font-semibold text-brand-700 transition hover:text-brand-600"
                      >
                        <TbPaperclip className="h-4 w-4" />
                        {documents.length ? "Add another document" : "Add a document"}
                      </button>
                    ) : null}
                  </div>
                  {uploadFor === dependant.id ? (
                    <MultiFileUpload
                      className="mt-3"
                      compact
                      multiple={false}
                      accept={ACCEPTED_DOCUMENTS}
                      acceptedTypesLabel="Birth certificate, ID or passport. PDF, JPG, PNG or WebP."
                      items={
                        uploading && uploadingFile
                          ? [
                              {
                                id: "current",
                                name: uploadingFile.name,
                                size: uploadingFile.size,
                                status: "uploading",
                              },
                            ]
                          : []
                      }
                      disabled={Boolean(busy)}
                      onSelect={(files) => void upload(dependant, files)}
                    />
                  ) : null}
                </li>
              );
            })}
          </ul>
        ) : (
          <EmptyState
            title="No dependants"
            message="Add a dependant and attach their birth certificate or ID."
          />
        )}
      </div>

      <CenteredDialog
        open={formOpen}
        title={editing ? "Edit dependant" : "Add dependant"}
        confirmLabel="Save"
        confirmDisabled={!isValid}
        loading={busy === "save"}
        loadingText="Saving..."
        closeOnBackdrop={false}
        onClose={() => setFormOpen(false)}
        onConfirm={() => void save()}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Full name"
            value={form.fullName}
            onChange={(event) => setField("fullName", event.target.value)}
            required
          />
          <Input
            label="Relationship"
            value={form.relationship}
            onChange={(event) => setField("relationship", event.target.value)}
            required
          />
          <DateInput
            label="Date of birth"
            value={form.dateOfBirth}
            onChange={(event) => setField("dateOfBirth", event.target.value)}
          />
          <Input
            label="ID or birth certificate number"
            value={form.idNumber}
            onChange={(event) => setField("idNumber", event.target.value)}
          />
          <Input
            label="Phone number"
            type="tel"
            value={form.phone}
            onChange={(event) => setField("phone", event.target.value)}
          />
          <Input
            label="Notes"
            value={form.notes}
            onChange={(event) => setField("notes", event.target.value)}
          />
        </div>
        {formError ? (
          <p role="alert" className="text-sm font-medium text-red-700">
            {formError}
          </p>
        ) : null}
      </CenteredDialog>

      <ReasonDialog
        open={Boolean(returning)}
        title="Return for changes"
        description={
          returning ? (
            <>
              The member is told what to correct for{" "}
              <strong>{returning.fullName}</strong>.
            </>
          ) : null
        }
        label="What needs to change"
        placeholder="For example, the birth certificate is not readable"
        confirmLabel="Return"
        loading={busy.startsWith("return:")}
        onClose={() => setReturning(null)}
        onConfirm={(reason) => void sendBack(reason)}
      />
    </section>
  );
}
