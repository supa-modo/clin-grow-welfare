import type { LoanPool, MeetingRecord, MeetingRoster, MeetingStep, RosterMember } from './types';

const STEP_ORDER: MeetingStep[] = ['attendance', 'fines', 'collections', 'repayments', 'summary', 'loans', 'close'];

const loanWindowStatuses = new Set(['LOAN_WINDOW_OPEN', 'RESOLUTIONS_OPEN', 'CLOSING_REVIEW', 'ONGOING']);

export function collectionDraftKey(
  meetingId: string,
  memberId: string,
  collectionType: string,
  loanId?: string,
) {
  return [meetingId, memberId, collectionType, ...(loanId ? [loanId] : [])].join('-');
}

/** A closed meeting can be read on every step, but only changed after it is reopened. */
export function isMeetingClosed(meeting?: MeetingRecord | null) {
  return meeting?.status === 'CLOSED' || meeting?.status === 'COMPLETED';
}

export function isCorrectionMode(meeting?: MeetingRecord | null) {
  return Boolean(meeting?.correctionModeAt) && !isMeetingClosed(meeting);
}

export function isEarlyCeremonyLocked(meeting?: MeetingRecord | null) {
  if (isCorrectionMode(meeting)) return false;
  return Boolean(meeting && loanWindowStatuses.has(meeting.status));
}

export function clampCeremonyStep(stored: MeetingStep | null, server: MeetingStep | null): MeetingStep {
  if (!stored) return server ?? 'attendance';
  if (!server) return stored;
  const serverIdx = stepIndex(server);
  const storedIdx = stepIndex(stored);
  if (serverIdx < 0) return stored;
  if (storedIdx < 0) return server;
  return STEP_ORDER[Math.min(serverIdx, storedIdx)] ?? 'attendance';
}

type AttendanceMemberRow = Pick<RosterMember, 'attendance' | 'apology'>;

/** Default attendance status for a roster row, honoring saved attendance, draft, and apologies. */
export function resolveAttendanceStatus(
  row: AttendanceMemberRow,
  draft?: string,
): string {
  if (draft) return draft;
  if (row.attendance?.attendanceStatus) return row.attendance.attendanceStatus;
  if (row.apology) {
    if (row.apology.status === 'REJECTED') return 'ABSENT_WITHOUT_APOLOGY';
    if (row.apology.status === 'SUBMITTED' || row.apology.status === 'ACCEPTED') {
      return 'ABSENT_WITH_APOLOGY';
    }
  }
  return 'PRESENT_ON_TIME';
}

export function finePreview(status: string, settings?: MeetingRoster['settings']) {
  if (status === 'PRESENT_LATE' || status === 'LATE' || status === 'LEFT_EARLY') return Number(settings?.lateFine ?? 100);
  if (status === 'ABSENT_WITH_APOLOGY') return Number(settings?.absentWithApologyFine ?? 150);
  if (status === 'ABSENT_WITHOUT_APOLOGY') return Number(settings?.absentWithoutApologyFine ?? 200);
  return 0;
}

export function stepIndex(step: MeetingStep) {
  return STEP_ORDER.indexOf(step);
}

export function nextStep(step: MeetingStep, recovery = false): MeetingStep | null {
  if (recovery && step === 'summary') return 'close';
  const idx = stepIndex(step);
  return idx >= 0 && idx < STEP_ORDER.length - 1 ? STEP_ORDER[idx + 1] : null;
}

export function prevStep(step: MeetingStep, recovery = false): MeetingStep | null {
  if (recovery && step === 'close') return 'summary';
  const idx = stepIndex(step);
  return idx > 0 ? STEP_ORDER[idx - 1] : null;
}

export function hasOpenLoanWindow(meeting?: MeetingRecord | null) {
  return Boolean(meeting?.loanWindows?.some((w) => w.status === 'OPEN'));
}

/** There is no loan step while lending is closed, unless this meeting already has a window to finish or read. */
export function skipsLoanStep(meeting?: MeetingRecord | null, roster?: MeetingRoster | null, pool?: LoanPool | null) {
  if (!roster?.lendingClosed && !roster?.collectionsPaused && !pool?.lendingClosed) return false;
  return isMeetingClosed(meeting) ? !meeting?.loanWindows?.length : !hasOpenLoanWindow(meeting);
}

/** Meeting has left SCHEDULED/NOTICE_SENT — attendance, fines, collections may run. */
export const startedMeetingStatuses = new Set([
  'ATTENDANCE_RECORDING',
  'COLLECTIONS_OPEN',
  'LOAN_WINDOW_OPEN',
  'RESOLUTIONS_OPEN',
  'CLOSING_REVIEW',
  'ONGOING',
]);

export function isMeetingStarted(meeting?: MeetingRecord | null) {
  return Boolean(meeting && startedMeetingStatuses.has(meeting.status));
}

export function isCollectionsFinalized(meeting?: MeetingRecord | null) {
  return Boolean(meeting?.collectionsFinalizedAt);
}

/** True when officials may leave the loans step or close the meeting (no open loan window). */
export function canLeaveLoansStep(meeting?: MeetingRecord | null) {
  return !hasOpenLoanWindow(meeting);
}

export function canCloseMeeting(meeting?: MeetingRecord | null, roster?: MeetingRoster | null, pool?: LoanPool | null) {
  if (!meeting || isMeetingClosed(meeting)) return false;
  return canGoToStep('close', meeting, roster, pool) && canLeaveLoansStep(meeting);
}

export function advanceBlockReason(
  step: MeetingStep,
  meeting?: MeetingRecord | null,
  roster?: MeetingRoster | null,
  pool?: LoanPool | null,
  collectionsReady?: boolean,
): string | null {
  if (!meeting) return 'No meeting selected.';
  if (isMeetingClosed(meeting) || isCorrectionMode(meeting)) return null;
  switch (step) {
    case 'attendance':
      if (['SCHEDULED', 'NOTICE_SENT'].includes(meeting.status)) return 'Start the meeting before continuing.';
      return null;
    case 'fines':
      if (!meeting.attendanceFinalizedAt) return 'Finalize attendance first.';
      if (!(roster?.members?.length ?? 0)) return 'No members on the roster.';
      if (meeting.status === 'SCHEDULED') return 'Start the meeting before fines.';
      return null;
    case 'collections':
      if (!meeting.attendanceFinalizedAt) return 'Finalize attendance first.';
      if (!['COLLECTIONS_OPEN', 'LOAN_WINDOW_OPEN', 'RESOLUTIONS_OPEN', 'CLOSING_REVIEW', 'ONGOING'].includes(meeting.status)
        && ['SCHEDULED', 'NOTICE_SENT', 'ATTENDANCE_RECORDING'].includes(meeting.status)) {
        return 'Complete attendance and open collections.';
      }
      if (!isCollectionsFinalized(meeting)) {
        if (roster?.collectionsPaused) return null;
        return 'Finalize collections before moving to repayments.';
      }
      return null;
    case 'repayments':
      if (['SCHEDULED', 'NOTICE_SENT', 'ATTENDANCE_RECORDING'].includes(meeting.status)) return 'Complete earlier ceremony steps first.';
      if (!isCollectionsFinalized(meeting)) return 'Finalize collections before moving to repayments.';
      return null;
    case 'summary':
      if (['SCHEDULED', 'NOTICE_SENT'].includes(meeting.status)) return 'Start the meeting before summary.';
      if (!isCollectionsFinalized(meeting)) return 'Finalize collections before moving to summary.';
      return null;
    case 'loans':
      if (hasOpenLoanWindow(meeting)) return 'Close the loan window before leaving the loan window step.';
      return null;
    case 'close':
      if (hasOpenLoanWindow(meeting)) return 'Close the loan window before closing the meeting.';
      return null;
    default:
      return 'This step cannot be advanced yet.';
  }
}

export function canAdvanceStep(
  step: MeetingStep,
  meeting?: MeetingRecord | null,
  roster?: MeetingRoster | null,
  pool?: LoanPool | null,
): boolean {
  return advanceBlockReason(step, meeting, roster, pool) === null;
}

export function canGoToStep(
  target: MeetingStep,
  meeting?: MeetingRecord | null,
  roster?: MeetingRoster | null,
  pool?: LoanPool | null,
): boolean {
  if (!meeting) return target === 'close';
  if (target === 'loans' && skipsLoanStep(meeting, roster, pool)) return false;
  if (isMeetingClosed(meeting) || isCorrectionMode(meeting)) return true;
  if (target === 'attendance') return true;
  if (target === 'fines') return canAdvanceStep('attendance', meeting, roster, pool);
  if (target === 'collections') return canAdvanceStep('attendance', meeting, roster, pool) && canAdvanceStep('fines', meeting, roster, pool);
  if (target === 'repayments') {
    const collectionsPaused = Boolean(roster?.collectionsPaused);
    return canGoToStep('collections', meeting, roster, pool)
      && (isCollectionsFinalized(meeting) || collectionsPaused);
  }
  if (target === 'summary') {
    const collectionsPaused = Boolean(roster?.collectionsPaused);
    return canGoToStep('repayments', meeting, roster, pool)
      && (isCollectionsFinalized(meeting) || collectionsPaused);
  }
  if (target === 'loans') {
    const collectionsPaused = Boolean(roster?.collectionsPaused);
    return canGoToStep('summary', meeting, roster, pool)
      && (isCollectionsFinalized(meeting) || collectionsPaused);
  }
  if (target === 'close') return canGoToStep('summary', meeting, roster, pool) && isCollectionsFinalized(meeting) && canLeaveLoansStep(meeting);
  return false;
}

/** "WEEKLY_SAVINGS" as "Weekly savings". */
/** A day such as 7 Jan 2026. Accepts a date or a time. */
export function dateLabel(value: string) {
  return new Date(value.length === 10 ? `${value}T00:00:00` : value).toLocaleDateString('en-KE', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function typeLabel(type: string) {
  if (type === 'UNLENT_INTEREST') return 'Interest on unlent money';
  const text = type.replace(/_/g, ' ').toLowerCase();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Payments recorded at the meeting, without reversed ones. */
export function postedItems(meeting?: MeetingRecord | null) {
  const items = meeting?.collectionItems
    ?? meeting?.collectionSessions?.flatMap((session) => (session.items ?? []) as NonNullable<MeetingRecord['collectionItems']>)
    ?? [];
  return items.filter((item) => item.status === 'POSTED');
}

export function collectionTotalsFromMeeting(meeting?: MeetingRecord | null) {
  return postedItems(meeting).reduce<Record<string, number>>((acc, item) => {
    acc[item.collectionType] = (acc[item.collectionType] ?? 0) + Number(item.amount);
    return acc;
  }, {});
}

export function localDateIso(date: Date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** The fine for not paying this week's saving, unless it was removed. It doubles as the "not paying" mark. */
export function unpaidSavingsFine(row: RosterMember) {
  return row.expectations.fines.rows.find((fine) => fine.fineType === 'UNPAID_WEEKLY_SAVINGS' && !fine.carriedForward);
}

export function todayIso() {
  return localDateIso(new Date());
}

export function weekStartIso(date: Date) {
  const d = new Date(date);
  d.setDate(d.getDate() - d.getDay());
  d.setHours(0, 0, 0, 0);
  return localDateIso(d);
}

/** The week a payment date belongs to, in the form the roster's payments are listed under. */
export function weekKey(isoDate: string) {
  return weekStartIso(new Date(`${isoDate.slice(0, 10)}T00:00:00`));
}

export function addWeeksIso(isoDate: string, weeks: number) {
  const d = new Date(isoDate);
  d.setDate(d.getDate() + weeks * 7);
  return localDateIso(d);
}

export function monthStartIso(date: Date) {
  return localDateIso(new Date(date.getFullYear(), date.getMonth(), 1));
}

/** Serialize a calendar date for collection periodDate without UTC month drift. */
export function periodDateToIso(isoDate: string) {
  const dateOnly = isoDate.includes('T') ? isoDate.slice(0, 10) : isoDate;
  return `${dateOnly}T12:00:00.000Z`;
}
