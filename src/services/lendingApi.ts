import { api } from "@/services/api";
import type { LendingBoard } from "@/types/lending";

export type RegisterInput = {
  allocationMethod: string;
  entries: Array<{ memberId: string; served?: boolean }>;
};

const board = (response: { data: { board: LendingBoard } }) => response.data.board;

export const lendingApi = {
  forMeeting: async (meetingId: string) => board(await api.get(`/meetings/${meetingId}/lending-board`)),
  get: async () => board(await api.get("/lending-rotation")),
  start: async (input: RegisterInput) => board(await api.post("/lending-rotation", input)),
  rearrange: async (input: RegisterInput) => board(await api.put("/lending-rotation", input)),
  exchange: async (input: { memberId: string; otherMemberId: string; note?: string; meetingId?: string }) =>
    board(await api.post("/lending-rotation/exchange", input)),
  setPassed: async (input: { memberId: string; passed: boolean; note?: string; meetingId?: string }) =>
    board(await api.post("/lending-rotation/passed", input)),
  nextRound: async () => board(await api.post("/lending-rotation/next-round")),
};
