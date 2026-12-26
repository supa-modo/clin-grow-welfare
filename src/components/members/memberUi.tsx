import { api } from "@/services/api";
import type { MembershipStatus } from "@/types/member";

export function formatDate(value?: string | null) {
  if (!value) return "-";
  return new Date(value).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export function money(value: number) {
  return `KES ${value.toLocaleString()}`;
}

export function statusLabel(status: MembershipStatus) {
  return status
    .toLowerCase()
    .replace(/_/g, " ")
    .replace(/^\w/, (letter) => letter.toUpperCase());
}

export const membershipStatusBadgeTone: Record<
  MembershipStatus,
  "success" | "warning" | "danger" | "neutral" | "gray2"
> = {
  ACTIVE: "success",
  PENDING: "warning",
  NON_COMPLIANT: "warning",
  SUSPENDED: "danger",
  WITHDRAWN: "gray2",
  EXPELLED: "danger",
  DECEASED: "neutral",
};

/** The server's own message for a failed request, or a general one. */
export function apiErrorMessage(error: unknown, fallback = "The action could not be completed.") {
  if (typeof error === "object" && error && "response" in error) {
    const data = (error as { response?: { data?: { message?: string; error?: string } } }).response?.data;
    return data?.message ?? data?.error ?? fallback;
  }
  return fallback;
}

/** Opens a dependant's document in a new tab. */
export async function openDependantDocument(endpoint: string) {
  // The tab opens before the request so that the browser does not block it.
  const tab = window.open("", "_blank");
  try {
    const response = await api.get<Blob>(endpoint, { responseType: "blob" });
    const url = URL.createObjectURL(response.data);
    if (tab) tab.location.href = url;
    else window.location.assign(url);
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
  } catch (error) {
    tab?.close();
    throw error;
  }
}
