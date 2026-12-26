import type { LoanPool } from "@/pages/admin/meetings/types";

export type TurnOverrideType = "OUT_OF_TURN" | "EMERGENCY";

export type LendingMember = {
  memberId: string;
  name: string;
  membershipNumber: string;
  /** Null when no register is in use. */
  entryId: string | null;
  allocationNumber: number | null;
  position: number | null;
  status: "WAITING" | "PASSED" | "SERVED";
  statusReason: string | null;
  eligible: boolean;
  reserved: boolean;
  shareCapital: number;
  weeklySavings: number;
  maximum: number;
  minimum: number;
  reasons: string[];
  inTurn: boolean;
  ahead: Array<{ memberId: string; name: string }>;
};

export type LendingEvent = {
  id: string;
  type: string;
  note: string | null;
  createdAt: string;
  recordedBy: string;
  member: string | null;
  otherMember: string | null;
};

export type LendingBoard = {
  minimumPercent: number;
  multiplier: number;
  pool?: LoanPool;
  rotation: {
    id: string;
    roundNumber: number;
    allocationMethod: string;
    startedAt: string;
    canRearrange: boolean;
    canStartNextRound: boolean;
  } | null;
  members: LendingMember[];
  events: LendingEvent[];
};

export type ReserveLoanInput = {
  memberId: string;
  requestedAmount: number;
  purpose?: string;
  minimumOverrideReason?: string;
  turnOverride?: { type: TurnOverrideType; reason: string };
};
