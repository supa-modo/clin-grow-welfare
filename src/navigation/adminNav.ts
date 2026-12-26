import type { ElementType } from "react";
import {
  TbCalendarEvent,
  TbChartBar,
  TbCoin,
  TbFileText,
  TbHeartHandshake,
  TbLayoutDashboard,
  TbReportMoney,
  TbSettings,
  TbShieldLock,
  TbUsers,
  TbReceiptTax,
  TbWallet,
} from "react-icons/tb";
import { FiCheckCircle, FiCreditCard } from "react-icons/fi";
import { MdSpaceDashboard } from "react-icons/md";
import { PiUsersThreeDuotone } from "react-icons/pi";
import { FaClipboardUser } from "react-icons/fa6";

export type NavItemDef = {
  path: string;
  label: string;
  icon: ElementType;
  permission?: string;
  exactMatch?: boolean;
  /** Shown only to SystemAdmin and Treasurer (sidebar). */
  ledgerNavOnly?: boolean;
  /** Pinned to the bottom of the sidebar, above the collapse control. */
  pinToBottom?: boolean;
  /** Heading the item sits under in the sidebar. Items of a group are listed together. */
  group?: string;
};

/** @deprecated Use flat nav item arrays; kept for type compatibility. */
export type NavGroupDef = {
  id: string;
  label: string;
  items: NavItemDef[];
};

export const adminNavItems: NavItemDef[] = [
  {
    path: "/dashboard",
    label: "Dashboard",
    icon: MdSpaceDashboard,
    exactMatch: true,
  },
  {
    path: "/dashboard/members",
    label: "Members",
    icon: PiUsersThreeDuotone,
    permission: "officialsPortal.members.view",
    group: "Members & meetings",
  },
  {
    path: "/dashboard/meetings",
    label: "Meetings",
    icon: TbCalendarEvent,
    permission: "officialsPortal.meetings.view",
    group: "Members & meetings",
  },
  {
    path: "/dashboard/approvals",
    label: "Approvals",
    icon: FiCheckCircle,
    permission: "officialsPortal.approvals.view",
    group: "Members & meetings",
  },
  {
    path: "/dashboard/contributions",
    label: "Contributions",
    icon: TbCoin,
    permission: "officialsPortal.contributions.view",
    group: "Money",
  },
  {
    path: "/dashboard/loans",
    label: "Loans",
    icon: FiCreditCard,
    permission: "officialsPortal.loans.view",
    group: "Money",
  },
  {
    path: "/dashboard/fines",
    label: "Fines",
    icon: TbReceiptTax,
    permission: "officialsPortal.meetings.collections.manage",
    group: "Money",
  },
  {
    path: "/dashboard/welfare-kitty",
    label: "Welfare kitty",
    icon: TbWallet,
    permission: "officialsPortal.contributions.view",
    group: "Money",
  },
  {
    path: "/dashboard/welfare",
    label: "Welfare Claims & expenses",
    icon: TbHeartHandshake,
    permission: "officialsPortal.welfareClaims.view",
    group: "Money",
  },
  {
    path: "/dashboard/ledger",
    label: "Ledger",
    icon: TbFileText,
    permission: "ledger.journal.view",
    ledgerNavOnly: true,
    group: "Accounts",
  },
  {
    path: "/dashboard/ledger/financial-years",
    label: "Financial Years",
    icon: TbChartBar,
    permission: "financialYears.view",
    group: "Accounts",
  },
  {
    path: "/dashboard/ledger/agm-distribution",
    label: "AGM Distribution",
    icon: TbReportMoney,
    permission: "officialsPortal.reports.view",
    group: "Accounts",
  },
  {
    path: "/dashboard/reports",
    label: "Reports",
    icon: TbReportMoney,
    permission: "officialsPortal.reports.view",
    group: "Accounts",
  },
  {
    path: "/dashboard/constitution",
    label: "Constitution",
    icon: TbFileText,
    group: "Constitution",
  },
  {
    path: "/dashboard/constitution-recommendations",
    label: "Constitution review",
    icon: TbFileText,
    group: "Constitution",
  },
  {
    path: "/dashboard/users",
    label: "User Roles",
    icon: FaClipboardUser,
    permission: "users.view",
    group: "Access",
  },
  {
    path: "/dashboard/roles",
    label: "Roles",
    icon: TbShieldLock,
    permission: "roles.view",
    group: "Access",
  },
  {
    path: "/dashboard/settings",
    label: "Settings",
    icon: TbSettings,
    permission: "welfareSettings.view",
    pinToBottom: true,
  },
];

export const officialsNavItems: NavItemDef[] = [
  {
    path: "/officials",
    label: "Dashboard",
    icon: TbLayoutDashboard,
    permission: "officialsPortal.dashboard.view",
    exactMatch: true,
  },
  {
    path: "/officials/members",
    label: "Members",
    icon: TbUsers,
    permission: "officialsPortal.members.view",
    group: "Members & meetings",
  },
  {
    path: "/officials/meetings",
    label: "Meetings",
    icon: TbCalendarEvent,
    permission: "officialsPortal.meetings.view",
    group: "Members & meetings",
  },
  {
    path: "/officials/approvals",
    label: "Approvals",
    icon: FiCheckCircle,
    permission: "officialsPortal.approvals.view",
    group: "Members & meetings",
  },
  {
    path: "/officials/contributions",
    label: "Contributions",
    icon: TbCoin,
    permission: "officialsPortal.contributions.view",
    group: "Money",
  },
  {
    path: "/officials/loans",
    label: "Loans",
    icon: FiCreditCard,
    permission: "officialsPortal.loans.view",
    group: "Money",
  },
  {
    path: "/officials/fines",
    label: "Fines",
    icon: TbReceiptTax,
    permission: "officialsPortal.meetings.collections.manage",
    group: "Money",
  },
  {
    path: "/officials/welfare-kitty",
    label: "Welfare kitty",
    icon: TbWallet,
    permission: "officialsPortal.contributions.view",
    group: "Money",
  },
  {
    path: "/officials/welfare",
    label: "Welfare Claims & expenses",
    icon: TbHeartHandshake,
    permission: "officialsPortal.welfareClaims.view",
    group: "Money",
  },
  {
    path: "/officials/ledger",
    label: "Ledger",
    icon: TbFileText,
    permission: "ledger.journal.view",
    ledgerNavOnly: true,
    group: "Accounts",
  },
  {
    path: "/officials/ledger/financial-years",
    label: "Financial Years",
    icon: TbChartBar,
    permission: "financialYears.view",
    group: "Accounts",
  },
  {
    path: "/officials/ledger/agm-distribution",
    label: "AGM Distribution",
    icon: TbReportMoney,
    permission: "officialsPortal.reports.view",
    group: "Accounts",
  },
  {
    path: "/officials/reports",
    label: "Reports",
    icon: TbReportMoney,
    permission: "officialsPortal.reports.view",
    group: "Accounts",
  },
  {
    path: "/officials/constitution",
    label: "Constitution",
    icon: TbFileText,
    group: "Constitution",
  },
  {
    path: "/officials/constitution-recommendations",
    label: "Constitution review",
    icon: TbFileText,
    group: "Constitution",
  },
  {
    path: "/officials/settings",
    label: "Settings",
    icon: TbSettings,
    permission: "welfareSettings.view",
    pinToBottom: true,
  },
];

/** @deprecated Use adminNavItems */
export const adminNavGroups: NavGroupDef[] = [
  { id: "all", label: "", items: adminNavItems },
];

/** @deprecated Use officialsNavItems */
export const officialsNavGroups: NavGroupDef[] = [
  { id: "all", label: "", items: officialsNavItems },
];

export function filterNavItems(
  items: NavItemDef[],
  permissions: string[],
  roles: string[] = [],
): NavItemDef[] {
  if (roles.includes("SystemAdmin")) return items;
  return items.filter(
    (item) => !item.permission || permissions.includes(item.permission),
  );
}

export function filterNavGroups(
  groups: NavGroupDef[],
  permissions: string[],
  roles: string[] = [],
): NavGroupDef[] {
  return groups
    .map((group) => ({
      ...group,
      items: filterNavItems(group.items, permissions, roles),
    }))
    .filter((group) => group.items.length > 0);
}
