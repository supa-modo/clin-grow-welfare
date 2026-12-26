export type LoanStatus = 'DRAFT' | 'SUBMITTED' | 'UNDER_REVIEW' | 'PENDING_MEETING_APPROVAL' | 'APPROVED' | 'REJECTED' | 'AGREEMENT_PENDING' | 'READY_FOR_DISBURSEMENT' | 'DISBURSED' | 'ACTIVE' | 'PARTIALLY_PAID' | 'IN_ROLLOVER' | 'OVERDUE' | 'DEFAULTED' | 'RECOVERY' | 'CLOSED' | 'WRITTEN_OFF';

export interface LoanEligibility {
  memberId: string;
  baseAmount: number;
  shareCapital: number;
  weeklySavings: number;
  welfareKitty: number;
  multiplier: number;
  maxEligible: number;
  minEligible?: number;
  /** Null when no rotation register is in use. */
  turn?: {
    roundNumber: number;
    allocationNumber: number | null;
    status: 'WAITING' | 'PASSED' | 'SERVED';
    inTurn: boolean;
    membersAhead: number;
  } | null;
  hasActiveLoan: boolean;
  note: string;
}

export interface LoanInterestCharge {
  id: string;
  loanId: string;
  periodNumber: number;
  chargeDate: string;
  principalBalance: number;
  interestAmount: number;
  compoundedInterest: number;
  journalEntryId?: string;
  waivedAt?: string | null;
  waiverReason?: string | null;
}

export interface LoanPenalty {
  id: string;
  loanId: string;
  penaltyDate: string;
  penaltyType: string;
  amount: number;
  reason?: string;
  journalEntryId?: string;
}

export interface LoanRepayment {
  id: string;
  loanId: string;
  paymentDate: string;
  amount: number;
  principalPaid: number;
  interestPaid: number;
  penaltyPaid: number;
  paymentMethod: string;
  paymentReference?: string;
  postedBy: string;
  journalEntryId?: string;
  reversedAt?: string | null;
}

export interface LoanMeetingRollover {
  chargeDecision?: { interestAmount: number; penaltyAmount: number; waiveInterest: boolean; waivePenalty: boolean; retainedAmount: number; reason?: string | null } | null;
  id: string;
  loanId: string;
  periodNumber: number;
  meetingId: string;
  proposedAmount: number;
  confirmedAmount?: number | null;
  status: 'PENDING' | 'CONFIRMED' | 'WAIVED';
  confirmedAt?: string | null;
  waiverReason?: string | null;
  meeting?: {
    id: string;
    meetingNumber: string;
    meetingDate: string;
  };
}

export interface Loan {
  id: string;
  financialYearId: string;
  loanNumber: string;
  memberId: string;
  applicationDate: string;
  requestedAmount: number;
  approvedAmount?: number;
  interestRate: number;
  termWeeks?: number;
  purpose?: string;
  eligibilityCalculation?: LoanEligibility;
  status: LoanStatus;
  reviewedAt?: string;
  reviewedBy?: string;
  approvedAt?: string;
  approvedBy?: string;
  agreementSignedAt?: string;
  memberAcknowledgedAt?: string;
  treasurerVerifiedAt?: string;
  chairpersonAuthorizedAt?: string;
  agreementGeneratedAt?: string;
  disbursedAt?: string;
  disbursedBy?: string;
  disbursementJournalEntryId?: string;
  outstandingPrincipal?: number;
  totalOutstanding?: number;
  currentRolloverMonth: number;
  lastInterestPeriod: number;
  nextInterestDate?: string;
  rejectedAt?: string;
  rejectionReason?: string;
  closedAt?: string;
  createdAt: string;
  member?: { id: string; name: string; membershipNumber: string; email?: string; phone?: string };
  repayments?: LoanRepayment[];
  interestCharges?: LoanInterestCharge[];
  penalties?: LoanPenalty[];
  meetingRollovers?: LoanMeetingRollover[];
}

export interface LoanStatement {
  loan: Loan;
  disbursed: number;
  totalInterest: number;
  totalPenalties: number;
  totalRepaid: number;
  outstanding: number;
}

export interface LoanIntegrityIssue {
  code: string;
  severity: 'ERROR' | 'WARNING';
  category: 'BALANCE' | 'DATES' | 'ROLLOVER' | 'STATUS' | 'LEDGER' | 'REPAYMENT';
  loanId: string;
  loanNumber: string;
  memberName: string;
  message: string;
  expected?: string | number;
  actual?: string | number;
  repairable: boolean;
}

export interface LoanIntegrityResult {
  generatedAt: string;
  asOf: string;
  checkedLoans: number;
  issueCount: number;
  errorCount: number;
  warningCount: number;
  healthy: boolean;
  issues: LoanIntegrityIssue[];
}

export interface AgingBuckets {
  '0-30': Array<{ loan: Loan; daysOverdue: number; outstanding: number }>;
  '31-60': Array<{ loan: Loan; daysOverdue: number; outstanding: number }>;
  '61-90': Array<{ loan: Loan; daysOverdue: number; outstanding: number }>;
  '90+': Array<{ loan: Loan; daysOverdue: number; outstanding: number }>;
}
