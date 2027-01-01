import { useState } from "react";
import { SegmentedTabs } from "@/components/ui/SegmentedTabs";
import { money } from "@/pages/admin/shared/adminFormatters";
import type { LoanPool, MeetingRecord } from "../../types";
import { postedItems, typeLabel } from "../../utils";
import { PostedItemsTable } from "../PostedItemsTable";

type Props = {
  meeting: MeetingRecord;
  collectionTotals: Record<string, number>;
  pool: LoanPool | null;
  unclaimedCarryover?: number;
  unclaimedOutside?: number;
  lendingClosed?: boolean;
};

type Tab = "contributions" | "fines" | "repayments";

const TAB_TYPES: Record<Tab, readonly string[]> = {
  contributions: ["SHARE_CAPITAL", "WEEKLY_SAVINGS", "WELFARE_KITTY", "REGISTRATION", "UNLENT_INTEREST", "EMERGENCY_CONTRIBUTION", "OTHER"],
  fines: ["FINE_PAYMENT"],
  repayments: ["LOAN_REPAYMENT"],
};

const BREAKDOWN = ["WEEKLY_SAVINGS", "SHARE_CAPITAL", "WELFARE_KITTY", "LOAN_REPAYMENT", "FINE_PAYMENT"];

export function SummaryStep({
  meeting,
  collectionTotals,
  pool,
  unclaimedCarryover = 0,
  unclaimedOutside = 0,
  lendingClosed = false,
}: Props) {
  const [tab, setTab] = useState<Tab>("contributions");
  const items = postedItems(meeting);
  const count = (key: Tab) => items.filter((item) => TAB_TYPES[key].includes(item.collectionType)).length;
  const total = Object.values(collectionTotals).reduce((sum, value) => sum + value, 0);
  const welfare = collectionTotals.WELFARE_KITTY ?? 0;
  const breakdown = [...BREAKDOWN, ...Object.keys(collectionTotals).filter((key) => !BREAKDOWN.includes(key))];

  const lendable = lendingClosed
    ? {
        label: "Kept in welfare cash",
        value: (collectionTotals.FINE_PAYMENT ?? 0) + (collectionTotals.LOAN_REPAYMENT ?? 0) + (collectionTotals.UNLENT_INTEREST ?? 0),
        lines: [`Fines${collectionTotals.UNLENT_INTEREST ? ", interest" : ""} and loan repayments. Not available for new loans.`],
      }
    : {
        label: "Loanable for this meeting",
        value: pool?.totalLoanablePool ?? 0,
        lines: [
          [
            `${money(pool?.collectionsPosted ?? 0)} from this meeting`,
            pool?.carriedForwardAmount ? `${money(pool.carriedForwardAmount)} carried forward` : null,
            pool?.outsideMeetingAmount ? `${money(pool.outsideMeetingAmount)} recorded outside meetings` : null,
          ]
            .filter(Boolean)
            .join(", "),
          
        ],
      };

  const waiting = lendingClosed
    ? []
    : [
        unclaimedCarryover > 0.01 ? `${money(unclaimedCarryover)} carried forward from the previous meeting` : null,
        unclaimedOutside > 0.01 ? `${money(unclaimedOutside)} recorded outside meetings` : null,
      ].filter(Boolean);

  return (
    <div className="space-y-4">
      <section className="overflow-hidden rounded-2xl border border-ink-200 bg-white">
        <div className="grid md:grid-cols-2">
          <div className="bg-[linear-gradient(135deg,#067647,#04523A)] p-5 text-white">
            <p className="text-sm font-semibold text-white/85">Total collected</p>
            <p className="mt-1 text-3xl font-extrabold font-googleflex tracking-wide text-white">{money(total)}</p>
            <p className="mt-1.5 text-xs text-white/85">
              Everything recorded at this meeting, including {money(welfare)} for the welfare kitty.
            </p>
          </div>
          <div className="bg-[linear-gradient(135deg,#1261F3,#0A4BD0)] p-5 text-white">
            <p className="text-sm font-semibold text-white/85">{lendable.label}</p>
            <p className="mt-1 text-3xl font-extrabold font-googleflex tracking-wide text-white">{money(lendable.value)}</p>
            {lendable.lines.map((line) => (
              <p key={line} className="mt-1.5 text-xs text-white/85">
                {line}
              </p>
            ))}
          </div>
        </div>
        <dl className="flex flex-wrap divide-x divide-ink-100 border-t border-ink-100">
          {breakdown.map((key) => (
            <div key={key} className="min-w-36 flex-1 px-5 py-3">
              <dt className="text-xs text-ink-500">{typeLabel(key)}</dt>
              <dd className="mt-0.5 font-extrabold font-googleflex tracking-wide text-gray-800">{money(collectionTotals[key] ?? 0)}</dd>
            </div>
          ))}
        </dl>
      </section>

      {waiting.length ? (
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          {waiting.join(" and ")} will be added when the loan window opens.
        </p>
      ) : null}

      <SegmentedTabs<Tab>
        tabs={[
          { value: "contributions", label: "Contributions", count: count("contributions") },
          { value: "fines", label: "Fines", count: count("fines") },
          { value: "repayments", label: "Repayments", count: count("repayments") },
        ]}
        value={tab}
        onChange={setTab}
        variant="line"
        compact
        aria-label="Payments recorded"
      />
      <PostedItemsTable meeting={meeting} types={TAB_TYPES[tab]} />
    </div>
  );
}
