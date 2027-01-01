import { useMemo, useState } from "react";
import clsx from "clsx";
import { FiCheck } from "react-icons/fi";
import { StatusBadge, toneToStatusVariant } from "@/components/ui/StatusBadge";
import { Button } from "@/components/ui/Button";
import { CenteredDialog } from "@/components/ui/CenteredDialog";
import DateInput from "@/components/ui/DateInput";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { RowActionsMenu } from "@/components/ui/RowActionsMenu";
import SearchableDropdown from "@/components/ui/SearchableDropdown";
import { SegmentedTabs } from "@/components/ui/SegmentedTabs";
import Select from "@/components/ui/Select";
import Textarea from "@/components/ui/Textarea";
import ToggleSwitch from "@/components/ui/ToggleSwitch";
import { money } from "@/pages/admin/shared/adminFormatters";
import type {
  CollectionDraft,
  MeetingRecord,
  MeetingRoster,
  RosterMember,
  UnlentShare,
} from "../../types";
import {
  collectionDraftKey,
  collectionTotalsFromMeeting,
  dateLabel,
  isCorrectionMode,
  isMeetingClosed,
  localDateIso,
  monthStartIso,
  unpaidSavingsFine,
  weekKey,
} from "../../utils";
import { AmountInput, PaymentModeSelect, PersonCell } from "../PaymentFields";
import { PostedItemsCorrectionPanel } from "../PostedItemsCorrectionPanel";
import { PostedItemsTable } from "../PostedItemsTable";
import { TbCheck, TbCircleCheckFilled } from "react-icons/tb";
import { BiSolidCheckCircle } from "react-icons/bi";
import { PiContactlessPayment } from "react-icons/pi";
import { RefreshIconButton } from "@/components/ui/RefreshIconButton";

type CollectionTab = "weekly" | "share" | "welfare" | "unlent" | "registration";
type Filter = "all" | "due";

type Readiness = {
  ready: boolean;
  lastMeetingOfMonth: boolean;
  collectionsPaused?: boolean;
  savingsStopDate?: string | null;
  rows: Array<{
    memberId: string;
    name: string;
    membershipNumber: string;
    weeklyOk: boolean;
    welfareOk: boolean;
    weeklyWaived?: boolean;
    weeklyNotPaying?: boolean;
    welfareWaived?: boolean;
    ready: boolean;
  }>;
};

type Props = {
  meeting: MeetingRecord;
  roster: MeetingRoster | null;
  busy: string;
  collectionDraft: CollectionDraft;
  setCollectionDraft: React.Dispatch<React.SetStateAction<CollectionDraft>>;
  readiness: Readiness | null;
  constitutionalOverride: boolean;
  onOverrideChange: (value: boolean) => void;
  onRefreshReadiness: () => void;
  onAddMember: (memberId: string) => void;
  onWaiver: (
    memberId: string,
    patch: { weeklyWaived?: boolean; welfareWaived?: boolean },
  ) => void;
  onPost: (
    memberId: string,
    type: string,
    amount: number,
    periodDate?: string,
  ) => void;
  onPostUnlentShare: (share: UnlentShare) => void;
  onFinalize: () => void;
  onReopen?: (reason: string) => void;
  onSkip?: () => void;
  onBulkWaiveWeekly?: (weeklyWaived: boolean) => void;
  onNotPaying: (memberId: string) => void;
  onAllNotPaying: (memberIds: string[]) => void;
  onClearNotPaying: (memberId: string) => void;
  onReverseItem?: (itemId: string, reason: string) => void;
  onAdjustItem?: (itemId: string, amount: number, reason: string) => void;
};

const TAB_TYPE: Record<CollectionTab, string> = {
  weekly: "WEEKLY_SAVINGS",
  share: "SHARE_CAPITAL",
  welfare: "WELFARE_KITTY",
  unlent: "UNLENT_INTEREST",
  registration: "REGISTRATION",
};

const CONTRIBUTION_TYPES = [
  "REGISTRATION",
  "SHARE_CAPITAL",
  "WEEKLY_SAVINGS",
  "WELFARE_KITTY",
  "UNLENT_INTEREST",
  "EMERGENCY_CONTRIBUTION",
  "OTHER",
] as const;

const CORRECTION_TYPES = [...CONTRIBUTION_TYPES, "FINE_PAYMENT"];

const dayText = (iso: string) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString("en-KE", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
const monthText = (iso: string) =>
  new Date(`${iso.slice(0, 7)}-01T00:00:00`).toLocaleDateString("en-KE", {
    month: "long",
    year: "numeric",
  });

/** What the payment on this row would cover, worked out from the period chosen. */
type PaymentState = {
  suggested: number;
  periodDate?: string;
  /** Shown under the week or month. */
  note?: { text: string; tone: "muted" | "warning" };
  /** Nothing more can be paid for this period. */
  full: boolean;
  /** More than the period allows. */
  over: boolean;
};

const NOTE_TONES = {
  muted: "text-ink-500",
  warning: "font-semibold text-red-600",
};

function PeriodNote({ note }: { note: PaymentState["note"] }) {
  if (!note) return null;
  return (
    <p
      className={clsx(
        "pl-1.5 mt-1 max-w-44 text-[0.8rem] leading-4",
        NOTE_TONES[note.tone],
      )}
      role={note.tone === "warning" ? "alert" : undefined}
    >
      {note.text}
    </p>
  );
}

export function CollectionsStep(props: Props) {
  if (isMeetingClosed(props.meeting)) {
    const totals = collectionTotalsFromMeeting(props.meeting);
    return (
      <div className="space-y-4">
        <div className="rounded-2xl border border-ink-200 bg-white p-4">
          <h3 className="font-bold text-ink-900">Collections</h3>
          <Totals totals={totals} />
        </div>
        <PostedItemsTable
          meeting={props.meeting}
          types={CONTRIBUTION_TYPES}
          emptyTitle="No collections recorded"
        />
      </div>
    );
  }
  return <OpenCollections {...props} />;
}

function Totals({ totals }: { totals: Record<string, number> }) {
  return (
    <dl className="mt-3 flex flex-wrap gap-x-8 gap-y-2">
      {[
        ["Weekly savings", totals.WEEKLY_SAVINGS],
        ["Share capital", totals.SHARE_CAPITAL],
        ["Welfare kitty", totals.WELFARE_KITTY],
        ...(totals.UNLENT_INTEREST ? [["Interest on unlent money", totals.UNLENT_INTEREST]] : []),
        ...(totals.REGISTRATION ? [["Registration", totals.REGISTRATION]] : []),
      ].map(([label, value]) => (
        <div key={label}>
          <dt className="text-xs text-ink-500">{label}</dt>
          <dd className="font-bold tabular-nums text-ink-900">
            {money(value)}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function OpenCollections({
  meeting,
  roster,
  busy,
  collectionDraft,
  setCollectionDraft,
  readiness,
  constitutionalOverride,
  onOverrideChange,
  onRefreshReadiness,
  onAddMember,
  onWaiver,
  onPost,
  onPostUnlentShare,
  onFinalize,
  onReopen,
  onSkip,
  onBulkWaiveWeekly,
  onNotPaying,
  onAllNotPaying,
  onClearNotPaying,
  onReverseItem,
  onAdjustItem,
}: Props) {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [selectedTab, setSelectedTab] = useState<CollectionTab>("weekly");
  const [showWaivers, setShowWaivers] = useState(false);
  const [showReopen, setShowReopen] = useState(false);
  const [reopenReason, setReopenReason] = useState("");
  const [selectedWaiverMemberId, setSelectedWaiverMemberId] = useState("");

  const correcting = isCorrectionMode(meeting);
  const finalized = Boolean(meeting.collectionsFinalizedAt);
  const collectionsPaused = Boolean(
    roster?.collectionsPaused || readiness?.collectionsPaused,
  );
  const savingsPaused = collectionsPaused && !correcting;
  const locked = finalized && !correcting;
  const meetingReady =
    !["CANCELLED", "SCHEDULED", "NOTICE_SENT", "OPEN"].includes(
      meeting.status,
    ) && Boolean(meeting.attendanceFinalizedAt);
  const cleared = Boolean(
    readiness?.ready || constitutionalOverride || collectionsPaused,
  );
  const monthlyDue = roster?.settings?.monthlyWelfareContribution ?? 250;
  const registrationFee = roster?.settings.registrationFeeAmount ?? 1000;
  // The saving belongs to the week of the meeting, even when it is recorded later.
  const meetingDay = localDateIso(new Date(meeting.meetingDate));
  const meetingWeek = weekKey(meetingDay);
  const meetingMonth = monthStartIso(new Date(meeting.meetingDate));
  const fineAmount = roster?.settings.unpaidWeeklySavingsFine ?? 250;
  // The mark can change until the loan window first opens, or while corrections are on.
  const canMarkUnpaid =
    !collectionsPaused &&
    Boolean(meeting.attendanceFinalizedAt) &&
    (!meeting.loanStageReachedAt || correcting);

  const readinessRows = readiness?.rows ?? [];
  const readinessByMember = new Map(
    readinessRows.map((row) => [row.memberId, row]),
  );
  const unpaidMemberIds = readinessRows
    .filter((row) => !row.weeklyOk)
    .map((row) => row.memberId);
  const waiting = readinessRows.filter((row) => !row.ready).length;
  const dueWaiverRows = readinessRows.filter(
    (row) =>
      !row.ready ||
      row.weeklyWaived ||
      row.weeklyNotPaying ||
      row.welfareWaived,
  );
  const selectedWaiverRow =
    readinessRows.find((row) => row.memberId === selectedWaiverMemberId) ??
    dueWaiverRows[0];
  const waiverOptions = (
    dueWaiverRows.length ? dueWaiverRows : readinessRows
  ).map((row) => ({
    value: row.memberId,
    label: `${row.name} (${row.membershipNumber})`,
  }));
  const allWeeklyWaived =
    readinessRows.length > 0 && readinessRows.every((row) => row.weeklyWaived);

  const members = useMemo(
    () => (roster?.members ?? []).filter((row) => !row.joinedLater),
    [roster],
  );
  const waitingMembers = finalized
    ? []
    : (roster?.members ?? []).filter((row) => row.canJoinCollections);
  const registrationMembers = collectionsPaused
    ? []
    : (roster?.registrationMembers ?? []);
  // Members who joined later owe nothing, but a member who has left the roll may still pay a share.
  const unlentShares = (roster?.members ?? []).flatMap((row) =>
    (row.expectations.unlentInterest ?? []).map((share) => ({
      ...share,
      member: row.member,
    })),
  );
  const unlentOwed = unlentShares.filter((share) => share.status === "OWED");
  const tab: CollectionTab =
    (selectedTab === "registration" && !registrationMembers.length) ||
    (selectedTab === "unlent" && !unlentShares.length)
      ? "weekly"
      : selectedTab;

  const isDue = (row: RosterMember, kind: CollectionTab) => {
    const { weeklySavings, shareCapital, welfareKitty } = row.expectations;
    const state = readinessByMember.get(row.member.id);
    if (kind === "weekly") {
      return (
        weeklySavings.paidThisWeek < weeklySavings.min &&
        !state?.weeklyWaived &&
        !unpaidSavingsFine(row)
      );
    }
    if (kind === "share")
      return shareCapital.remaining > 0 && shareCapital.windowOpen !== false;
    return (
      (welfareKitty.remainingThisMonth ?? welfareKitty.dueThisMonth) > 0 &&
      !state?.welfareWaived
    );
  };
  const dueCount = (kind: CollectionTab) =>
    members.filter((row) => isDue(row, kind)).length;

  const query = search.trim().toLowerCase();
  const matches = (member: { name: string; membershipNumber: string }) =>
    !query ||
    `${member.name} ${member.membershipNumber}`.toLowerCase().includes(query);
  const rows = members.filter(
    (row) => matches(row.member) && (filter === "all" || isDue(row, tab)),
  );

  const paymentState = (row: RosterMember): PaymentState => {
    const { weeklySavings, shareCapital, welfareKitty } = row.expectations;
    const draft =
      collectionDraft[
        collectionDraftKey(meeting.id, row.member.id, TAB_TYPE[tab])
      ];

    if (tab === "weekly") {
      const periodDate = draft?.periodDate || meetingDay;
      const week = weekKey(periodDate);
      const paid = Number(weeklySavings.paymentsByWeek?.[week] ?? 0);
      const remaining = Math.max(0, weeklySavings.max - paid);
      const over = Number(draft?.amount || 0) > remaining + 0.01;
      const more =
        remaining > 0 ? ` Up to ${money(remaining)} more can be added.` : "";
      const note: PaymentState["note"] =
        week === meetingWeek
          ? over && remaining > 0
            ? {
                text: `Only ${money(remaining)} can be added for this week.`,
                tone: "warning",
              }
            : paid > 0
              ? {
                  text:
                    remaining > 0
                      ? `${money(remaining)} more can be added.`
                      : "Paid in full.",
                  tone: "muted",
                }
              : undefined
          : paid > 0
            ? {
                text: `Already paid ${money(paid)} for the week of ${dayText(week)}.${more}`,
                tone: "warning",
              }
            : {
                text: `Not yet paid for the week of ${dayText(week)}.`,
                tone: "muted",
              };
      return {
        suggested: remaining,
        periodDate,
        note,
        full: remaining <= 0,
        over,
      };
    }

    if (tab === "welfare") {
      const periodDate = draft?.periodDate || meetingMonth;
      const paid = Number(
        welfareKitty.paymentsByMonth?.[periodDate.slice(0, 7)] ?? 0,
      );
      const remaining = Math.max(
        0,
        (welfareKitty.monthlyDue ?? monthlyDue) - paid,
      );
      const ownMonth = periodDate.slice(0, 7) === meetingMonth.slice(0, 7);
      const over = Number(draft?.amount || 0) > remaining + 0.01;
      const note: PaymentState["note"] =
        over && remaining > 0
          ? {
              text: `Only ${money(remaining)} is due for ${monthText(periodDate)}.`,
              tone: "warning",
            }
          : ownMonth
            ? undefined
            : paid > 0
              ? {
                  text: `Already paid ${money(paid)} for ${monthText(periodDate)}.${remaining > 0 ? ` ${money(remaining)} is left.` : ""}`,
                  tone: "warning",
                }
              : {
                  text: `Not yet paid for ${monthText(periodDate)}.`,
                  tone: "muted",
                };
      return {
        suggested: remaining,
        periodDate,
        note,
        full: remaining <= 0,
        over,
      };
    }

    const windowClosed = shareCapital.windowOpen === false;
    return {
      suggested: shareCapital.remaining,
      full: shareCapital.remaining <= 0 || windowClosed,
      over: Number(draft?.amount || 0) > shareCapital.remaining + 0.01,
    };
  };

  const setDraft = (
    memberId: string,
    type: string,
    patch: Partial<CollectionDraft[string]>,
    amount: number,
  ) => {
    const key = collectionDraftKey(meeting.id, memberId, type);
    setCollectionDraft((state) => ({
      ...state,
      [key]: {
        ...(state[key] ?? {
          type,
          amount: String(amount),
          paymentMethod: "CASH",
        }),
        ...patch,
      },
    }));
  };

  /** Choosing another week or month starts again from what is left to pay for it. */
  const setPeriod = (row: RosterMember, periodDate: string) => {
    const { weeklySavings, welfareKitty } = row.expectations;
    const left =
      tab === "weekly"
        ? weeklySavings.max -
          Number(weeklySavings.paymentsByWeek?.[weekKey(periodDate)] ?? 0)
        : (welfareKitty.monthlyDue ?? monthlyDue) -
          Number(welfareKitty.paymentsByMonth?.[periodDate.slice(0, 7)] ?? 0);
    const amount = Math.max(0, left);
    setDraft(
      row.member.id,
      TAB_TYPE[tab],
      { periodDate, amount: String(amount) },
      amount,
    );
  };

  const paidColumn: Column<RosterMember> = {
    key: "paid",
    header:
      tab === "weekly"
        ? "Paid this week"
        : tab === "welfare"
          ? "Paid this month"
          : "Paid to date",
    render: (row) => {
      const { weeklySavings, shareCapital, welfareKitty } = row.expectations;
      const state = readinessByMember.get(row.member.id);
      const [paid, target, enough] =
        tab === "weekly"
          ? [
              weeklySavings.paidThisWeek,
              weeklySavings.max,
              weeklySavings.paidThisWeek >= weeklySavings.min,
            ]
          : tab === "welfare"
            ? [
                welfareKitty.paidThisMonth,
                welfareKitty.monthlyDue ?? monthlyDue,
                (welfareKitty.remainingThisMonth ??
                  welfareKitty.dueThisMonth) <= 0,
              ]
            : [
                shareCapital.paidToDate,
                shareCapital.max,
                shareCapital.remaining <= 0,
              ];
      const fine = tab === "weekly" ? unpaidSavingsFine(row) : undefined;
      const waived =
        tab === "weekly"
          ? state?.weeklyWaived
          : tab === "welfare"
            ? state?.welfareWaived
            : false;
      return (
        <div className="min-w-28">
          <p className="flex items-center gap-1.5 whitespace-nowrap">
            {enough ? (
              <BiSolidCheckCircle
                className="h-5 w-5 shrink-0 text-green-700"
                aria-label="Paid"
              />
            ) : null}
            <span
              className={clsx(
                "font-bold font-googleflex ",
                paid > 0 ? "text-gray-800" : "text-gray-500",
              )}
            >
              {money(paid)}
            </span>
          </p>
          <p className="text-xs text-gray-500 font-googleflex font-semibold">
            of {money(target)}
          </p>
          {waived ? (
            <p className="text-xs font-semibold text-amber-700">
              Payment Waived
            </p>
          ) : null}
          {fine && !savingsPaused ? (
            <p className="text-xs font-semibold text-red-600">
              {fine.status === "WAIVED"
                ? "Not paying, fine waived"
                : `Not paying, ${money(fine.amount)} fine${fine.status === "PAID" ? " paid" : ""}`}
            </p>
          ) : null}
        </div>
      );
    },
  };

  const columns: Column<RosterMember>[] = [
    {
      key: "member",
      header: "Member",
      render: (row) => (
        <PersonCell
          name={row.member.name}
          detail={row.member.membershipNumber}
        />
      ),
    },
    paidColumn,
    ...(tab === "weekly" || tab === "welfare"
      ? [
          {
            key: "period",
            header:
              tab === "weekly" ? "Payment for week of" : "Payment for month",
            render: (row: RosterMember) => {
              const state = paymentState(row);
              return (
                <div>
                  <DateInput
                    key={tab}
                    dense
                    required
                    wrapperClassName="!w-36"
                    mode={tab === "weekly" ? "date" : "month"}
                    aria-label={`${tab === "weekly" ? "Week" : "Month"} paid for by ${row.member.name}`}
                    className={
                      state.note?.tone === "warning"
                        ? "border-red-500"
                        : undefined
                    }
                    disabled={tab === "weekly" && savingsPaused}
                    value={
                      tab === "weekly"
                        ? state.periodDate
                        : state.periodDate?.slice(0, 7)
                    }
                    onChange={(event) => {
                      const value = event.target.value;
                      if (value)
                        setPeriod(
                          row,
                          tab === "weekly" ? value : `${value}-01`,
                        );
                      else
                        setDraft(
                          row.member.id,
                          TAB_TYPE[tab],
                          { periodDate: "" },
                          state.suggested,
                        );
                    }}
                  />
                  <PeriodNote note={state.note} />
                </div>
              );
            },
          },
        ]
      : []),
    {
      key: "amount",
      header: "Amount",
      render: (row) => {
        const state = paymentState(row);
        const draft =
          collectionDraft[
            collectionDraftKey(meeting.id, row.member.id, TAB_TYPE[tab])
          ];
        return (
          <AmountInput
            name={row.member.name}
            value={draft?.amount ?? String(state.suggested)}
            invalid={state.over && !state.full}
            disabled={state.full || (savingsPaused && tab !== "welfare")}
            onChange={(amount) =>
              setDraft(
                row.member.id,
                TAB_TYPE[tab],
                { amount },
                state.suggested,
              )
            }
          />
        );
      },
    },
    {
      key: "mode",
      header: "Mode",
      render: (row) => {
        const state = paymentState(row);
        return (
          <PaymentModeSelect
            name={row.member.name}
            value={
              collectionDraft[
                collectionDraftKey(meeting.id, row.member.id, TAB_TYPE[tab])
              ]?.paymentMethod
            }
            disabled={state.full || (savingsPaused && tab !== "welfare")}
            onChange={(paymentMethod) =>
              setDraft(
                row.member.id,
                TAB_TYPE[tab],
                { paymentMethod },
                state.suggested,
              )
            }
          />
        );
      },
    },
    {
      key: "actions",
      header: "",
      render: (row) => {
        const state = paymentState(row);
        const draft =
          collectionDraft[
            collectionDraftKey(meeting.id, row.member.id, TAB_TYPE[tab])
          ];
        const amount = Number(draft?.amount ?? state.suggested);
        const { weeklySavings } = row.expectations;
        const fine = tab === "weekly" ? unpaidSavingsFine(row) : undefined;
        // A fined member can still pay after collections are finalized, until the loan window opens.
        const latePayment =
          Boolean(fine && ["PENDING", "DEFERRED"].includes(fine.status)) &&
          !meeting.loanStageReachedAt;
        const canPost =
          !busy &&
          meetingReady &&
          (!locked ||
            latePayment ||
            (tab === "welfare" && collectionsPaused)) &&
          (tab === "welfare" || !savingsPaused) &&
          !state.full &&
          !state.over &&
          Number.isFinite(amount) &&
          amount > 0;
        const canMark =
          tab === "weekly" &&
          canMarkUnpaid &&
          fineAmount > 0 &&
          !fine &&
          !readinessByMember.get(row.member.id)?.weeklyWaived &&
          weeklySavings.paidThisWeek < weeklySavings.min;
        return (
          <div className="flex items-center justify-end gap-2">
            {canMark ? (
              <Button
                size="xs"
                rounded="full"
                variant="secondary"
                disabled={!!busy}
                title={`Adds a ${money(fineAmount)} fine`}
                onClick={() => onNotPaying(row.member.id)}
              >
                Not paying
              </Button>
            ) : null}
            {fine && fine.status !== "PAID" && canMarkUnpaid ? (
              <Button
                size="xs"
                rounded="full"
                variant="secondary"
                disabled={!!busy}
                title="Removes the mark and the fine"
                onClick={() => onClearNotPaying(row.member.id)}
              >
                Undo
              </Button>
            ) : null}
            <Button
              size="xs"
              rounded="full"
              icon={<TbCheck className="h-4 w-4 shrink-0" />}
              disabled={!canPost}
              title={
                latePayment
                  ? "Paying before the loan window opens removes the fine"
                  : undefined
              }
              onClick={() =>
                onPost(row.member.id, TAB_TYPE[tab], amount, state.periodDate)
              }
            >
              Post Payment
            </Button>
          </div>
        );
      },
    },
  ];

  const registrationColumns: Column<(typeof registrationMembers)[number]>[] = [
    {
      key: "member",
      header: "Member",
      render: (row) => (
        <PersonCell name={row.name} detail={row.membershipNumber} />
      ),
    },
    {
      key: "fee",
      header: "Fee",
      render: () => (
        <span className="font-semibold tabular-nums text-ink-900">
          {money(registrationFee)}
        </span>
      ),
    },
    {
      key: "mode",
      header: "Mode",
      render: (row) => (
        <PaymentModeSelect
          name={row.name}
          value={
            collectionDraft[
              collectionDraftKey(meeting.id, row.id, "REGISTRATION")
            ]?.paymentMethod
          }
          onChange={(paymentMethod) =>
            setDraft(row.id, "REGISTRATION", { paymentMethod }, registrationFee)
          }
        />
      ),
    },
    {
      key: "actions",
      header: "",
      render: (row) => (
        <Button
          size="xs"
          rounded="full"
          disabled={!!busy || locked}
          onClick={() =>
            onPost(
              row.id,
              "REGISTRATION",
              registrationFee,
              meeting.meetingDate.slice(0, 10),
            )
          }
        >
          Collect fee
        </Button>
      ),
    },
  ];

  const unlentColumns: Column<(typeof unlentShares)[number]>[] = [
    {
      key: "member",
      header: "Member",
      render: (row) => (
        <PersonCell name={row.member.name} detail={row.member.membershipNumber} />
      ),
    },
    {
      key: "source",
      header: "Money not lent",
      render: (row) => (
        <div>
          <p className="font-semibold tabular-nums text-ink-900">
            {money(row.principal)}
          </p>
          <p className="text-xs text-ink-500">
            {row.meetingNumber}, {dateLabel(row.chargedOn)}
          </p>
        </div>
      ),
    },
    {
      key: "share",
      header: "Member's share",
      render: (row) => (
        <span className="font-bold font-googleflex tabular-nums text-gray-800">
          {money(row.amount)}
        </span>
      ),
    },
    {
      key: "mode",
      header: "Mode",
      render: (row) =>
        row.status === "PAID" ? null : (
          <PaymentModeSelect
            name={row.member.name}
            value={
              collectionDraft[
                collectionDraftKey(
                  meeting.id,
                  row.memberId,
                  "UNLENT_INTEREST",
                  row.id,
                )
              ]?.paymentMethod
            }
            onChange={(paymentMethod) =>
              setCollectionDraft((state) => ({
                ...state,
                [collectionDraftKey(
                  meeting.id,
                  row.memberId,
                  "UNLENT_INTEREST",
                  row.id,
                )]: {
                  type: "UNLENT_INTEREST",
                  amount: String(row.amount),
                  paymentMethod,
                },
              }))
            }
          />
        ),
    },
    {
      key: "actions",
      header: "",
      render: (row) => (
        <div className="flex justify-end">
          {row.status === "PAID" ? (
            <StatusBadge variant="success">Paid</StatusBadge>
          ) : (
            // Like fines, this can still be paid after collections are finalized.
            <Button
              size="xs"
              rounded="full"
              icon={<TbCheck className="h-4 w-4 shrink-0" />}
              disabled={!!busy || !meetingReady}
              aria-label={`Post ${money(row.amount)} interest from ${row.member.name}`}
              onClick={() => onPostUnlentShare(row)}
            >
              Post Payment
            </Button>
          )}
        </div>
      ),
    },
  ];

  const status = finalized
    ? { text: "Finalized", tone: "success" as const }
    : collectionsPaused
      ? { text: "Paused", tone: "warning" as const }
      : cleared
        ? { text: "Ready to finalize", tone: "success" as const }
        : { text: "In progress", tone: "warning" as const };
  const done = readinessRows.length - waiting;
  const stopDate = roster?.savingsStopDate || readiness?.savingsStopDate;
  const summary = finalized
    ? `Finalized ${new Date(meeting.collectionsFinalizedAt!).toLocaleString("en-KE", { dateStyle: "medium", timeStyle: "short" })}.`
    : collectionsPaused
      ? `Weekly savings stopped${stopDate ? ` from ${new Date(stopDate).toLocaleDateString("en-KE")}` : ""} for AGM and loan recovery. Welfare kitty and fines can still be collected.`
      : !readiness
        ? "Checking who still needs to pay."
        : waiting
          ? `${done} of ${readinessRows.length} members cleared. The rest need to pay, be marked as not paying or be waived.`
          : `All ${readinessRows.length} members cleared.`;

  const tableProps = {
    search: true,
    searchValue: search,
    onSearchChange: setSearch,
    searchPlaceholder: "Search member",
    showAutoNumber: true,
    clientPagination: false,
  };

  const showMembers = (
    <Select
      aria-label="Show members"
      className="min-w-32"
      value={filter}
      onChange={(event) => setFilter(event.target.value as Filter)}
      options={[
        { value: "all", label: "All members" },
        { value: "due", label: "Still to pay" },
      ]}
    />
  );

  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-ink-200 bg-white">
        <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3 p-4">
          <div className="min-w-0 flex-1 basis-80">
            <div className="flex items-center gap-2.5">
              <h3 className="font-bold text-ink-900">Collections</h3>
              <StatusBadge variant={toneToStatusVariant(status.tone)}>
                {status.text}
              </StatusBadge>
            </div>
            <p className="mt-1 text-sm text-ink-600">{summary}</p>
            {!finalized && !collectionsPaused && readinessRows.length ? (
              <div
                className="mt-3 h-2 max-w-md overflow-hidden rounded-full bg-ink-100"
                role="progressbar"
                aria-label="Members cleared"
                aria-valuemin={0}
                aria-valuemax={readinessRows.length}
                aria-valuenow={done}
              >
                <div
                  className="h-full rounded-full bg-primary-600 transition-[width] duration-300"
                  style={{ width: `${(done / readinessRows.length) * 100}%` }}
                />
              </div>
            ) : null}
          </div>
          <div className="flex items-center gap-2">
            <RowActionsMenu
              ariaLabel="Collection readiness actions"
              items={[
                
                {
                  key: "waivers",
                  label: "Manage waivers",
                  disabled:
                    !!busy || !waiverOptions.length || collectionsPaused,
                  onClick: () => setShowWaivers(true),
                },
                ...(canMarkUnpaid && fineAmount > 0 && unpaidMemberIds.length
                  ? [
                      {
                        key: "bulk-not-paying",
                        label: `Mark ${unpaidMemberIds.length} unpaid as not paying`,
                        disabled: !!busy,
                        onClick: () => onAllNotPaying(unpaidMemberIds),
                      },
                    ]
                  : []),
                ...(onBulkWaiveWeekly && !collectionsPaused
                  ? [
                      {
                        key: "bulk-weekly",
                        label: allWeeklyWaived
                          ? "Restore weekly savings for all"
                          : "Waive weekly savings for all",
                        disabled: !!busy || locked,
                        onClick: () => onBulkWaiveWeekly(!allWeeklyWaived),
                      },
                    ]
                  : []),
                ...(finalized && onReopen
                  ? [
                      {
                        key: "reopen",
                        label: "Reopen collections",
                        disabled: !!busy,
                        onClick: () => {
                          setReopenReason("");
                          setShowReopen(true);
                        },
                      },
                    ]
                  : []),
              ]}
            />
            <RefreshIconButton
              size="sm"
              
              onClick={onRefreshReadiness}
              disabled={!!busy}
              loading={busy === "collections-refresh"}
            />
            {!finalized && onSkip && collectionsPaused ? (
              <Button
                size="sm"
                rounded="full"
                variant="secondary2"
                disabled={!!busy || !meeting.attendanceFinalizedAt}
                isLoading={busy === "collections-skip"}
                loadingText="Skipping..."
                onClick={onSkip}
              >
                Skip collections
              </Button>
            ) : null}
            {!finalized ? (
              <Button
                size="sm"
                rounded="full"
                disabled={!!busy || !cleared}
                isLoading={
                  busy === "collections-finalize" ||
                  busy === "collections-check"
                }
                loadingText="Finalizing..."
                onClick={onFinalize}
              >
                Finalize collections
              </Button>
            ) : null}
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-t border-ink-100 px-4 pb-3">
          <Totals totals={collectionTotalsFromMeeting(meeting)} />
          {!finalized && !collectionsPaused ? (
            <label className="mt-3 flex items-center gap-2 text-xs font-semibold text-ink-700">
              <ToggleSwitch
                checked={constitutionalOverride}
                onChange={onOverrideChange}
                variant="warning"
                title="Official override"
              />
              Official override (documented exception)
            </label>
          ) : null}
        </div>
      </section>

      {waitingMembers.length > 0 ? (
        <section className="rounded-2xl border border-secondary-200 bg-secondary-50 px-4 py-3">
          <p className="text-sm font-bold text-ink-900">
            Newly approved members
          </p>
          <p className="text-xs text-ink-600">
            Approved after attendance was finalized. Members you add are
            recorded as present.
          </p>
          <ul className="mt-2.5 flex flex-wrap gap-2">
            {waitingMembers.map(({ member }) => (
              <li
                key={member.id}
                className="flex items-center gap-3 rounded-full border border-secondary-200 bg-white py-1 pl-4 pr-1"
              >
                <span className="text-sm font-semibold text-ink-900">
                  {member.name}
                  <span className="ml-2 text-xs font-normal text-ink-500">
                    {member.membershipNumber}
                  </span>
                </span>
                <Button
                  size="xs"
                  rounded="full"
                  disabled={!!busy}
                  onClick={() => onAddMember(member.id)}
                >
                  Add
                </Button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {onReverseItem && onAdjustItem ? (
        <PostedItemsCorrectionPanel
          meeting={meeting}
          busy={busy}
          collectionTypes={CORRECTION_TYPES}
          onReverse={onReverseItem}
          onAdjust={onAdjustItem}
        />
      ) : null}

      <SegmentedTabs<CollectionTab>
        tabs={[
          {
            value: "weekly",
            label: "Weekly savings",
            count: savingsPaused ? undefined : dueCount("weekly"),
          },
          {
            value: "share",
            label: "Share capital",
            count: savingsPaused ? undefined : dueCount("share"),
          },
          {
            value: "welfare",
            label: "Welfare kitty",
            count: dueCount("welfare"),
          },
          ...(unlentShares.length
            ? [
                {
                  value: "unlent" as const,
                  label: "Unlent money interest",
                  count: unlentOwed.length,
                },
              ]
            : []),
          ...(registrationMembers.length
            ? [
                {
                  value: "registration" as const,
                  label: "Registration",
                  count: registrationMembers.length,
                },
              ]
            : []),
        ]}
        value={tab}
        onChange={setSelectedTab}
        variant="line"
        compact
        aria-label="Collection types"
      />

      {tab === "registration" ? (
        <DataTable
          {...tableProps}
          key="registration"
          columns={registrationColumns}
          rows={registrationMembers.filter(matches)}
          getRowKey={(row) => row.id}
          emptyTitle="No matching members"
        />
      ) : tab === "unlent" ? (
        <>
          <p className="text-sm text-ink-600">
            Each member's equal share of one month's interest on money no member
            could borrow. It is paid in full.
          </p>
          <DataTable
            {...tableProps}
            key="unlent"
            columns={unlentColumns}
            rows={(filter === "due" ? unlentOwed : unlentShares).filter((row) =>
              matches(row.member),
            )}
            getRowKey={(row) => row.id}
            actionsButtons={showMembers}
            emptyTitle={
              filter === "due" && !query
                ? "Everyone has paid"
                : "No members found"
            }
          />
        </>
      ) : (
        <DataTable
          {...tableProps}
          key={tab}
          columns={columns}
          rows={rows}
          getRowKey={(row) => row.member.id}
          actionsButtons={showMembers}
          emptyTitle={
            filter === "due" && !query
              ? "Everyone has paid"
              : "No members found"
          }
        />
      )}

      <CenteredDialog
        open={showWaivers}
        title="Collection waivers"
        description="Search a member and mark the readiness exception approved by officials."
        confirmLabel="Done"
        onConfirm={() => setShowWaivers(false)}
        onClose={() => setShowWaivers(false)}
      >
        <div className="space-y-4">
          <SearchableDropdown
            label="Member"
            options={waiverOptions}
            value={selectedWaiverRow?.memberId ?? ""}
            onChange={setSelectedWaiverMemberId}
            placeholder="Search member"
          />
          {selectedWaiverRow ? (
            <div className="space-y-3 rounded-xl border border-ink-100 bg-ink-50 p-4">
              <div>
                <p className="font-bold text-ink-900">
                  {selectedWaiverRow.name}
                </p>
                <p className="text-xs font-semibold text-ink-500">
                  {selectedWaiverRow.membershipNumber}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <StatusBadge
                  variant={selectedWaiverRow.weeklyOk ? "success" : "warning"}
                >
                  Weekly{" "}
                  {selectedWaiverRow.weeklyWaived
                    ? "waived"
                    : selectedWaiverRow.weeklyNotPaying
                      ? "not paying"
                      : selectedWaiverRow.weeklyOk
                        ? "OK"
                        : "due"}
                </StatusBadge>
                <StatusBadge
                  variant={selectedWaiverRow.welfareOk ? "success" : "warning"}
                >
                  Welfare{" "}
                  {selectedWaiverRow.welfareWaived
                    ? "waived"
                    : selectedWaiverRow.welfareOk
                      ? "OK"
                      : "due"}
                </StatusBadge>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  rounded="full"
                  variant="secondary"
                  disabled={!!busy}
                  onClick={() =>
                    onWaiver(selectedWaiverRow.memberId, {
                      weeklyWaived: !selectedWaiverRow.weeklyWaived,
                    })
                  }
                >
                  {selectedWaiverRow.weeklyWaived
                    ? "Remove weekly waiver"
                    : "Waive weekly"}
                </Button>
                {readiness?.lastMeetingOfMonth ? (
                  <Button
                    size="sm"
                    rounded="full"
                    variant="secondary"
                    disabled={!!busy}
                    onClick={() =>
                      onWaiver(selectedWaiverRow.memberId, {
                        welfareWaived: !selectedWaiverRow.welfareWaived,
                      })
                    }
                  >
                    {selectedWaiverRow.welfareWaived
                      ? "Remove welfare waiver"
                      : "Waive welfare"}
                  </Button>
                ) : null}
              </div>
            </div>
          ) : (
            <p className="rounded-xl border border-ink-100 bg-ink-50 p-4 text-sm text-ink-600">
              No waiver candidates found.
            </p>
          )}
        </div>
      </CenteredDialog>

      <CenteredDialog
        open={showReopen}
        title="Reopen collections"
        description="The meeting enters correction mode so payments can be reversed and missed ones recorded. Finalize collections again afterwards."
        confirmLabel="Reopen collections"
        confirmDisabled={!!busy || reopenReason.trim().length < 5}
        onConfirm={() => {
          setShowReopen(false);
          onReopen?.(reopenReason.trim());
        }}
        onClose={() => setShowReopen(false)}
      >
        <Textarea
          label="Reason"
          aria-label="Reason"
          required
          rows={3}
          value={reopenReason}
          onChange={(event) => setReopenReason(event.target.value)}
        />
      </CenteredDialog>
    </div>
  );
}
