export type MeetingStep = 'attendance' | 'fines' | 'collections' | 'repayments' | 'summary' | 'loans' | 'close';

export type MeetingRecord = {
  id: string;
  meetingNumber: string;
  meetingType: string;
  meetingDate: string;
  venue?: string;
  virtualLink?: string;
  agenda?: string;
  agendaItems?: { title: string; details?: string }[] | null;
  status: string;
  scheduledBy?: string | null;
  createdAt?: string;
  changeReason?: string | null;
  minutes?: string;
  ceremonyStep?: MeetingStep | string | null;
  attendanceFinalizedAt?: string | null;
  finesGeneratedAt?: string | null;
  collectionsFinalizedAt?: string | null;
  correctionModeAt?: string | null;
  correctionReason?: string | null;
  loanStageReachedAt?: string | null;
  summaryEmailedAt?: string | null;
  closedAt?: string | null;
  mattersArising?: string | null;
  anyOtherBusiness?: string | null;
  collectionWaivers?: Record<string, { weeklyWaived?: boolean; welfareWaived?: boolean }> | null;
  attendance?: unknown[];
  collectionSessions?: Array<{ id: string; status: string; items?: unknown[] }>;
  collectionItems?: Array<{
    id: string;
    collectionType: string;
    amount: number;
    status: string;
    memberId?: string | null;
    postedAt?: string | null;
    createdAt?: string | null;
    paymentMethod?: string | null;
    contributionId?: string | null;
    loanRepaymentId?: string | null;
    member?: { name?: string; membershipNumber?: string } | null;
  }>;
  loanWindows?: Array<{
    id: string;
    status: string;
    remainingAmount?: number;
    totalLoanablePool?: number;
    reservations?: LoanReservation[];
  }>;
  report?: { summary?: Record<string, unknown> } | null;
  resolutions?: Array<{
    id: string;
    resolutionNumber: string;
    title: string;
    decision: string;
    votesFor?: number;
    votesAgainst?: number;
    votesAbstain?: number;
  }>;
};

export type LoanReservation = {
  id: string;
  status: string;
  amount: number;
  memberId: string;
  member?: { name: string };
  minimumAmount?: number | null;
  minimumOverrideReason?: string | null;
  turnType?: string | null;
  turnReason?: string | null;
  loan?: {
    id: string;
    loanNumber?: string;
    status: string;
    requestedAmount?: number;
    outstandingPrincipal?: number;
    agreementGeneratedAt?: string;
    memberAcknowledgedAt?: string;
    reviewedAt?: string;
    approvedAt?: string;
    treasurerVerifiedAt?: string;
    chairpersonAuthorizedAt?: string;
  };
};

export type UnlentShare = {
  id: string;
  memberId: string;
  amount: number;
  status: string;
  /** The money that was left, and the meeting it was left at. */
  principal: number;
  chargedOn: string;
  meetingNumber: string;
};

/** What closing the loan window now would leave, and what the members would pay on it. */
export type LoanWindowClosePreview = {
  remaining: number;
  canCarryOver: boolean;
  canShareInterest: boolean;
  principal: number;
  interestRate: number;
  interest: number;
  members: number;
  share: number;
  termDays: number;
  waiting: Array<{ amount: number; until: string }>;
  canBorrow: Array<{ memberId: string; name: string; membershipNumber: string }>;
};

export type CloseLoanWindowOptions = {
  carryOverRemaining?: boolean;
  shareInterest?: boolean;
  noInterestReason?: string;
};

export type RosterMember = {
  member: { id: string; name: string; membershipNumber: string };
  attendance?: { attendanceStatus?: string } | null;
  /** Became a member after this meeting's attendance was finalized. */
  joinedLater?: boolean;
  /** Approved after attendance was finalized and not yet added to this meeting's collections. */
  canJoinCollections?: boolean;
  apology?: { id: string; status: string; reason: string } | null;
  expectations: {
    weeklySavings: { paidThisWeek: number; paidToDate?: number; min: number; max: number; remainingToMax: number; paymentsByWeek?: Record<string, number> };
    shareCapital: { paidToDate: number; max: number; remaining: number; windowOpen?: boolean; windowClosesAt?: string };
    welfareKitty: {
      paidThisMonth: number;
      dueThisMonth: number;
      remainingThisMonth?: number;
      monthlyDue?: number;
      paidMonths?: string[];
      paymentsByMonth?: Record<string, number>;
    };
    /** Shares of the interest on money nobody could borrow at earlier meetings, owed or paid here. */
    unlentInterest?: UnlentShare[];
    fines: { pendingTotal: number; rows: Array<{ id: string; fineType: string; amount: number; status: string; deferredThisMeeting?: boolean; carriedForward?: boolean }> };
    loans: {
      active: Array<{
        id: string;
        loanNumber?: string;
        outstandingPrincipal?: number;
        totalOutstanding?: number;
        status?: string;
        applicationDate?: string;
        disbursedAt?: string;
        nextInterestDate?: string;
        currentRolloverMonth?: number;
        lastInterestPeriod?: number;
        meetingRollovers?: Array<{ id: string }>;
      }>;
      outstandingTotal: number;
    };
  };
};

export type MeetingRoster = {
  registrationMembers?: Array<{id:string;name:string;membershipNumber:string}>;
  meeting: MeetingRecord;
  lendingClosed?: boolean;
  collectionsPaused?: boolean;
  savingsStopDate?: string | null;
  settings: {
    registrationFeeAmount?: number;
    lateFine: number;
    absentWithApologyFine: number;
    absentWithoutApologyFine: number;
    minWeeklySavings: number;
    maxWeeklySavings: number;
    maxShareCapital: number;
    monthlyWelfareContribution: number;
    loanMultiplierLimit?: number;
    loanMinimumPercent?: number;
    unpaidWeeklySavingsFine?: number;
  };
  members: RosterMember[];
};

/** What an official has typed for a payment that is not yet posted, by member and payment type. */
export type CollectionDraft = Record<
  string,
  {
    type: string;
    amount: string;
    paymentMethod?: string;
    loanId?: string;
    fineId?: string;
    periodDate?: string;
  }
>;

export type LoanPool = {
  lendingClosed?: boolean;
  retainedCollectionsPosted?: number;
  totalLoanablePool: number;
  reservedAmount: number;
  committedAmount?: number;
  remainingAmount: number;
  carriedForwardAmount?: number;
  outsideMeetingAmount?: number;
  collectionsPosted?: number;
};

export type RolloverCandidate = {
  loanId: string;
  loanNumber: string;
  memberId: string;
  memberName: string;
  membershipNumber: string;
  periodNumber: number;
  dueDate: string;
  proposedAmount: number;
  interestAmount?: number;
  penaltyAmount?: number;
  interestRate?: number;
  penaltyRate?: number;
  applicationDate: string;
  disbursedAt: string;
  outstandingBalance: number;
  rolloverCount: number;
  chargeKind: 'ROLLOVER_INTEREST' | 'LATE_CHARGE';
  status: string;
  rolloverId?: string;
};
