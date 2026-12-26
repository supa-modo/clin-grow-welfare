import { useCallback, useEffect, useState, type ReactNode } from "react";
import { FiArrowRight, FiChevronDown, FiFileText } from "react-icons/fi";
import { TbArrowBackUp, TbCheck } from "react-icons/tb";
import clsx from "clsx";
import { Button } from "@/components/ui/Button";
import { Initials, Panel } from "@/components/ui/Panel";
import { ReasonDialog } from "@/components/ui/ReasonDialog";
import { SegmentedTabs } from "@/components/ui/SegmentedTabs";
import {
  apiErrorMessage,
  formatDate,
  openDependantDocument,
} from "@/components/members/memberUi";
import { memberApi, type BeneficiaryChangeRequest } from "@/services/memberApi";
import { useUiStore } from "@/store/uiStore";
import type { Member, MemberDependant } from "@/types/member";

type PendingDependant = MemberDependant & {
  member: { id: string; name: string; membershipNumber: string };
};

type QueueTab = "members" | "beneficiaries" | "dependants";

type ReturnTarget =
  | { kind: "beneficiary"; request: BeneficiaryChangeRequest }
  | { kind: "dependant"; dependant: PendingDependant };

type Props = {
  canReview: boolean;
  canApproveMembers: boolean;
  /** Changes whenever the page's own actions may have changed what is waiting. */
  refreshKey: unknown;
  onOpenMember: (memberId: string) => void;
  onApproveMember: (member: Member) => void;
  /** Called after an approval changes a member's record. */
  onReviewed: () => void;
};

function ReviewRow({
  name,
  meta,
  children,
  actions,
}: {
  name: string;
  meta: ReactNode;
  children?: ReactNode;
  actions: ReactNode;
}) {
  return (
    <li className="flex flex-col gap-3 py-3.5 first:pt-0 last:pb-0 xl:flex-row xl:items-center xl:gap-6">
      <div className="flex min-w-0 items-center gap-3 xl:w-72 xl:shrink-0">
        <Initials name={name} />
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-ink-900">{name}</p>
          <p className="text-xs text-ink-500">{meta}</p>
        </div>
      </div>
      <div className="min-w-0 flex-1 text-sm text-ink-700">{children}</div>
      <div className="flex shrink-0 flex-wrap items-center gap-2 xl:justify-end">
        {actions}
      </div>
    </li>
  );
}

function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <p className="text-xs text-ink-500">{label}</p>
      <div className="break-words text-sm font-medium text-ink-900">{children}</div>
    </div>
  );
}

function join(...parts: Array<string | null | undefined>) {
  return parts.filter(Boolean).join(" · ") || "—";
}

export function MemberReviewQueue({
  canReview,
  canApproveMembers,
  refreshKey,
  onOpenMember,
  onApproveMember,
  onReviewed,
}: Props) {
  const toastSuccess = useUiStore((s) => s.toastSuccess);
  const toastError = useUiStore((s) => s.toastError);
  const [members, setMembers] = useState<Member[]>([]);
  const [dependants, setDependants] = useState<PendingDependant[]>([]);
  const [requests, setRequests] = useState<BeneficiaryChangeRequest[]>([]);
  const [failed, setFailed] = useState(false);
  const [chosenTab, setChosenTab] = useState<QueueTab | null>(null);
  const [expanded, setExpanded] = useState(true);
  const [busy, setBusy] = useState("");
  const [returning, setReturning] = useState<ReturnTarget | null>(null);
  const visible = canReview || canApproveMembers;

  const load = useCallback(async () => {
    if (!visible) return;
    const [pendingMembers, deps, changes] = await Promise.allSettled([
      memberApi.list({ status: "PENDING", pageSize: 100 }),
      memberApi.pendingDependants(),
      memberApi.beneficiaryChangeRequests("PENDING"),
    ]);
    if (pendingMembers.status === "fulfilled")
      setMembers(pendingMembers.value.data ?? pendingMembers.value.members ?? []);
    if (deps.status === "fulfilled") setDependants(deps.value ?? []);
    if (changes.status === "fulfilled") setRequests(changes.value ?? []);
    setFailed(
      [pendingMembers, deps, changes].some((result) => result.status === "rejected"),
    );
  }, [visible]);

  useEffect(() => {
    void load();
  }, [load, refreshKey]);

  const run = async (
    key: string,
    work: () => Promise<unknown>,
    done: [string, string],
  ) => {
    setBusy(key);
    try {
      await work();
      toastSuccess(...done);
      setReturning(null);
      await load();
      onReviewed();
    } catch (error) {
      toastError("Action failed", apiErrorMessage(error));
    } finally {
      setBusy("");
    }
  };

  const total = members.length + requests.length + dependants.length;
  if (!visible || (!total && !failed)) return null;

  const counts: Record<QueueTab, number> = {
    members: members.length,
    beneficiaries: requests.length,
    dependants: dependants.length,
  };
  const order: QueueTab[] = ["members", "beneficiaries", "dependants"];
  // Stay on the chosen tab while it has items, otherwise show the first that does.
  const tab =
    chosenTab && counts[chosenTab]
      ? chosenTab
      : (order.find((key) => counts[key]) ?? "members");

  const openButton = (memberId: string, label = "Open member") => (
    <Button
      size="sm"
      rounded="full"
      variant="ghost"
      onClick={() => onOpenMember(memberId)}
    >
      {label}
      <FiArrowRight className="h-3.5 w-3.5" />
    </Button>
  );

  return (
    <>
      <Panel
        className="mb-3 shrink-0"
        title={
          <span className="flex items-center gap-2">
            Waiting for review
            {total ? (
              <span className="rounded-full bg-amber-600 px-2 py-0.5 text-xs font-bold tabular-nums text-white">
                {total}
              </span>
            ) : null}
          </span>
        }
        action={
          <button
            type="button"
            aria-expanded={expanded}
            onClick={() => setExpanded((open) => !open)}
            className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-semibold text-ink-600 transition hover:bg-ink-100"
          >
            {expanded ? "Hide" : "Show"}
            <FiChevronDown
              className={clsx("h-4 w-4 transition-transform", expanded && "rotate-180")}
            />
          </button>
        }
        bodyClassName={expanded ? "px-4 pb-4 pt-3 sm:px-5" : "pb-4"}
      >
        {expanded ? (
          <>
            {failed ? (
              <p role="alert" className="mb-3 text-sm text-red-700">
                Some items could not be loaded.{" "}
                <button
                  type="button"
                  className="font-semibold underline underline-offset-4"
                  onClick={() => void load()}
                >
                  Try again
                </button>
              </p>
            ) : null}
            {total ? (
              <>
                <SegmentedTabs<QueueTab>
                  aria-label="Items waiting for review"
                  className="mb-4 max-w-2xl"
                  value={tab}
                  onChange={setChosenTab}
                  tabs={[
                    { value: "members", label: "New members", count: counts.members, disabled: !counts.members },
                    { value: "beneficiaries", label: "Beneficiaries", count: counts.beneficiaries, disabled: !counts.beneficiaries },
                    { value: "dependants", label: "Dependants", count: counts.dependants, disabled: !counts.dependants },
                  ]}
                />
                <ul className="max-h-[21rem] divide-y divide-ink-100 overflow-y-auto pr-1 scrollbar-thin">
                  {tab === "members"
                    ? members.map((member) => (
                        <ReviewRow
                          key={member.id}
                          name={member.name}
                          meta={`Applied ${formatDate(member.createdAt)}`}
                          actions={
                            <>
                              {openButton(member.id, "Review details")}
                              {canApproveMembers ? (
                                <Button
                                  size="sm"
                                  rounded="full"
                                  icon={<TbCheck className="h-4 w-4" />}
                                  onClick={() => onApproveMember(member)}
                                >
                                  Approve
                                </Button>
                              ) : null}
                            </>
                          }
                        >
                          <div className="grid gap-x-6 gap-y-2 sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1.2fr)_minmax(0,0.8fr)]">
                            <Detail label="Contact">
                              <span className="block">{member.phone}</span>
                              <span className="block truncate" title={member.email ?? undefined}>
                                {member.email}
                              </span>
                            </Detail>
                            <Detail label="Beneficiary">
                              {join(member.beneficiaryName, member.beneficiaryRelationship)}
                            </Detail>
                            <Detail label="Registration fee">
                              <span
                                className={
                                  member.registrationFeePaid
                                    ? "text-primary-700"
                                    : "text-amber-700"
                                }
                              >
                                {member.registrationFeePaid ? "Paid" : "Not paid"}
                              </span>
                            </Detail>
                          </div>
                        </ReviewRow>
                      ))
                    : null}

                  {tab === "beneficiaries"
                    ? requests.map((request) => (
                        <ReviewRow
                          key={request.id}
                          name={request.member?.name ?? "Unknown member"}
                          meta={request.member?.membershipNumber}
                          actions={
                            <>
                              {openButton(request.memberId)}
                              {canReview ? (
                                <>
                                  <Button
                                    size="sm"
                                    rounded="full"
                                    variant="secondary"
                                    icon={<TbArrowBackUp className="h-4 w-4" />}
                                    disabled={Boolean(busy)}
                                    onClick={() => setReturning({ kind: "beneficiary", request })}
                                  >
                                    Return
                                  </Button>
                                  <Button
                                    size="sm"
                                    rounded="full"
                                    icon={<TbCheck className="h-4 w-4" />}
                                    disabled={Boolean(busy)}
                                    isLoading={busy === `approve-${request.id}`}
                                    onClick={() =>
                                      void run(
                                        `approve-${request.id}`,
                                        () => memberApi.approveBeneficiaryChange(request.id),
                                        ["Beneficiary approved", "The new beneficiary is on the member's record."],
                                      )
                                    }
                                  >
                                    Approve
                                  </Button>
                                </>
                              ) : null}
                            </>
                          }
                        >
                          <div className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
                            <Detail label="Current beneficiary">
                              {join(
                                request.member?.beneficiaryName,
                                request.member?.beneficiaryRelationship,
                                request.member?.beneficiaryPhone,
                              )}
                            </Detail>
                            <Detail label="New beneficiary">
                              {join(
                                request.proposedName,
                                request.proposedRelationship,
                                request.proposedPhone,
                                request.proposedIdNumber && `ID ${request.proposedIdNumber}`,
                              )}
                            </Detail>
                            {request.note ? (
                              <p className="text-xs text-ink-600 sm:col-span-2">
                                Note: {request.note}
                              </p>
                            ) : null}
                          </div>
                        </ReviewRow>
                      ))
                    : null}

                  {tab === "dependants"
                    ? dependants.map((dependant) => (
                        <ReviewRow
                          key={dependant.id}
                          name={dependant.fullName}
                          meta={`${dependant.relationship} of ${dependant.member.name}`}
                          actions={
                            <>
                              {openButton(dependant.member.id)}
                              {canReview ? (
                                <>
                                  <Button
                                    size="sm"
                                    rounded="full"
                                    variant="secondary"
                                    icon={<TbArrowBackUp className="h-4 w-4" />}
                                    disabled={Boolean(busy)}
                                    onClick={() => setReturning({ kind: "dependant", dependant })}
                                  >
                                    Return
                                  </Button>
                                  <Button
                                    size="sm"
                                    rounded="full"
                                    icon={<TbCheck className="h-4 w-4" />}
                                    disabled={Boolean(busy) || !dependant.documents?.length}
                                    title={
                                      dependant.documents?.length
                                        ? undefined
                                        : "A document is needed before verifying"
                                    }
                                    isLoading={busy === `verify-${dependant.id}`}
                                    onClick={() =>
                                      void run(
                                        `verify-${dependant.id}`,
                                        () => memberApi.verifyDependant(dependant.member.id, dependant.id),
                                        ["Dependant verified", `${dependant.fullName} is verified.`],
                                      )
                                    }
                                  >
                                    Verify
                                  </Button>
                                </>
                              ) : null}
                            </>
                          }
                        >
                          <div className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
                            <Detail label="Details">
                              {join(
                                dependant.dateOfBirth && `Born ${formatDate(dependant.dateOfBirth)}`,
                                dependant.idNumber && `ID ${dependant.idNumber}`,
                                dependant.phone,
                              )}
                            </Detail>
                            <Detail label="Documents">
                              {dependant.documents?.length ? (
                                <span className="flex flex-wrap gap-x-4 gap-y-1">
                                  {dependant.documents.map((document) => (
                                    <button
                                      key={document.id}
                                      type="button"
                                      title={document.fileName}
                                      className="inline-flex max-w-56 items-center gap-1.5 text-left font-semibold text-secondary-600 underline-offset-4 hover:underline"
                                      onClick={() =>
                                        void openDependantDocument(
                                          memberApi.dependantDocumentUrl(
                                            dependant.member.id,
                                            dependant.id,
                                            document.id,
                                          ),
                                        ).catch((error) =>
                                          toastError("Could not open the document", apiErrorMessage(error)),
                                        )
                                      }
                                    >
                                      <FiFileText className="h-4 w-4 shrink-0" />
                                      <span className="truncate">{document.fileName}</span>
                                    </button>
                                  ))}
                                </span>
                              ) : (
                                <span className="text-amber-700">None uploaded</span>
                              )}
                            </Detail>
                          </div>
                        </ReviewRow>
                      ))
                    : null}
                </ul>
              </>
            ) : null}
          </>
        ) : null}
      </Panel>

      <ReasonDialog
        open={Boolean(returning)}
        title={
          returning?.kind === "beneficiary"
            ? "Return beneficiary change"
            : "Return dependant details"
        }
        description={
          returning?.kind === "beneficiary"
            ? `${returning.request.member?.name ?? "The member"} will see your reason and can submit the change again. The current beneficiary stays in place.`
            : returning
              ? `${returning.dependant.member.name} will see your reason and can correct the details for ${returning.dependant.fullName}.`
              : undefined
        }
        label="What needs to change"
        placeholder="For example, upload a clear copy of the birth certificate"
        confirmLabel="Return to member"
        loading={busy === "return"}
        onClose={() => setReturning(null)}
        onConfirm={(reason) => {
          if (!returning) return;
          void run(
            "return",
            () =>
              returning.kind === "beneficiary"
                ? memberApi.rejectBeneficiaryChange(returning.request.id, reason)
                : memberApi.returnDependant(returning.dependant.member.id, returning.dependant.id, reason),
            ["Returned to member", "They have been told what to change."],
          );
        }}
      />
    </>
  );
}
