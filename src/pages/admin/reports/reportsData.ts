import type { FundBalanceRow } from '@/types/reports';

export type DistributionRow = {
  memberId: string;
  memberName: string;
  membershipNumber: string;
  shareCapital: number;
  weeklySavings: number;
  allocationPercentage: number;
  estimatedDistribution: number;
  projectedDistribution?: number;
  projectedGrossTotal?: number;
};

export type AgingRow = {
  loanNumber: string;
  member: string;
  membershipNumber: string;
  dueDate: string | null;
  principalBalance: number;
  pendingInterest: number;
  pendingPenalties: number;
  outstandingBalance: number;
  daysOverdue: number;
  agingBucket: string;
};

export type Overview = {
  asOf?: string;
  funds?: FundBalanceRow[];
  memberDistribution?: DistributionRow[];
  distributionWarnings?: string[];
  distributionBasisNote?: string;
  projectionNote?: string;
  totalOutstandingPrincipal?: number;
  pendingInterest?: number;
  pendingPenalties?: number;
  totalOutstandingLoans?: number;
  loanOverpayments?: number;
  totalDistributableIncome?: number;
  projectedDistributableIncome?: number;
  interestFromClosedLoans?: number;
  finesCollected?: number;
  unlentInterestIncome?: number;
  registrationIncome?: number;
  suspenseFundBalance?: number;
  recordedExpenses?: number;
  totalShareCapital?: number;
  totalWeeklySavings?: number;
  totalMemberSavings?: number;
  welfareKittyBalance?: number;
  activeMembers?: number;
};

export type Trial = { balanced: boolean; totalDebits: number; totalCredits: number };

export function sumOf<T>(rows: T[], pick: (row: T) => unknown) {
  return rows.reduce((sum, row) => sum + Number(pick(row) ?? 0), 0);
}

export function isLate(loan: AgingRow) {
  return loan.daysOverdue > 0;
}
