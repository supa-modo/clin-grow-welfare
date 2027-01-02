import type { IconType } from "react-icons";
import { RiUserAddLine } from "react-icons/ri";
import {
  TbCalendarPlus,
  TbCashBanknote,
  TbCoins,
  TbFileAnalytics,
  TbReceipt,
} from "react-icons/tb";
import { Link } from "react-router-dom";

type QuickAction = {
  label: string;
  note: string;
  path: string;
  icon: IconType;
  permission: string;
};

const quickActions: QuickAction[] = [
  {
    label: "Add member",
    note: "Register a new member",
    path: "/members?new=1",
    icon: RiUserAddLine,
    permission: "officialsPortal.members.create",
  },
  {
    label: "Meetings",
    note: "Schedule or run a meeting",
    path: "/meetings",
    icon: TbCalendarPlus,
    permission: "officialsPortal.meetings.view",
  },
  {
    label: "Contributions",
    note: "Record money received",
    path: "/contributions",
    icon: TbCoins,
    permission: "officialsPortal.contributions.view",
  },
  {
    label: "Loans",
    note: "Approve, pay out, collect",
    path: "/loans",
    icon: TbCashBanknote,
    permission: "officialsPortal.loans.view",
  },
  {
    label: "Expenses",
    note: "Record a welfare cost",
    path: "/welfare?tab=expenses",
    icon: TbReceipt,
    permission: "officialsPortal.welfareClaims.view",
  },
  {
    label: "Reports",
    note: "View and download",
    path: "/reports",
    icon: TbFileAnalytics,
    permission: "officialsPortal.reports.view",
  },
];

export function PortalQuickLinks({
  base,
  can,
}: {
  base: string;
  can: (permission: string) => boolean;
}) {
  const actions = quickActions.filter((action) => can(action.permission));
  if (!actions.length) return null;
  return (
    <nav aria-label="Quick actions">
      <h2 className="mb-2.5 text-sm font-bold text-ink-900">Quick actions</h2>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
        {actions.map(({ label, note, path, icon: Icon }) => (
          <li key={label}>
            <Link
              to={`${base}${path}`}
              className="flex h-full items-start gap-3 rounded-2xl border border-ink-200/80 bg-white p-3.5 transition hover:border-primary-600 hover:bg-primary-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-600"
            >
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-primary-100 text-primary-800">
                <Icon className="h-5 w-5" aria-hidden />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-semibold text-ink-900">
                  {label}
                </span>
                <span className="block text-xs text-ink-500">{note}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
