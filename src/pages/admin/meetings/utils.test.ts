import { describe, expect, it } from 'vitest';
import {
  canGoToStep,
  nextStep,
  prevStep,
  clampCeremonyStep,
  collectionDraftKey,
  isCollectionsFinalized,
  isCorrectionMode,
  isEarlyCeremonyLocked,
  advanceBlockReason,
  canCloseMeeting,
  skipsLoanStep,
  weekKey,
  resolveAttendanceStatus,
} from './utils';
import type { MeetingRecord, MeetingRoster } from './types';

const rosterStub = {
  members: [{
    member: { id: 'member-1', name: 'Test Member', membershipNumber: 'CG20260001' },
    expectations: {
      weeklySavings: { paidThisWeek: 250, min: 250, max: 1000, remainingToMax: 750 },
      shareCapital: { paidToDate: 500, max: 5000, remaining: 4500 },
      welfareKitty: { paidThisMonth: 250, dueThisMonth: 0 },
      fines: { pendingTotal: 0, rows: [] },
      loans: { active: [], outstandingTotal: 0 },
    },
  }],
} as MeetingRoster;

describe('collectionDraftKey', () => {
  it('isolates repayment drafts for separate active loans owned by one member', () => {
    expect(collectionDraftKey('meeting-1', 'member-1', 'LOAN_REPAYMENT', 'loan-1'))
      .not.toBe(collectionDraftKey('meeting-1', 'member-1', 'LOAN_REPAYMENT', 'loan-2'));
  });

  it('preserves contribution keys when no loan is supplied', () => {
    expect(collectionDraftKey('meeting-1', 'member-1', 'WEEKLY_SAVINGS'))
      .toBe('meeting-1-member-1-WEEKLY_SAVINGS');
  });
});

describe('clampCeremonyStep', () => {
  it('uses server step when local storage is ahead of server progress', () => {
    expect(clampCeremonyStep('loans', 'attendance')).toBe('attendance');
  });

  it('keeps stored step when it is behind or equal to server progress', () => {
    expect(clampCeremonyStep('fines', 'collections')).toBe('fines');
    expect(clampCeremonyStep('collections', 'collections')).toBe('collections');
  });

  it('falls back to attendance when no steps are known', () => {
    expect(clampCeremonyStep(null, null)).toBe('attendance');
  });
});

describe('resolveAttendanceStatus', () => {
  it('defaults submitted apologies to absent with apology', () => {
    expect(resolveAttendanceStatus({
      apology: { id: 'a1', status: 'SUBMITTED', reason: 'Travel' },
    })).toBe('ABSENT_WITH_APOLOGY');
  });

  it('defaults rejected apologies to absent without apology', () => {
    expect(resolveAttendanceStatus({
      apology: { id: 'a1', status: 'REJECTED', reason: 'Late notice' },
    })).toBe('ABSENT_WITHOUT_APOLOGY');
  });

  it('prefers an explicit draft over apology defaults', () => {
    expect(resolveAttendanceStatus({
      apology: { id: 'a1', status: 'SUBMITTED', reason: 'Travel' },
    }, 'PRESENT_ON_TIME')).toBe('PRESENT_ON_TIME');
  });
});

describe('isCollectionsFinalized', () => {
  it('detects finalized collections', () => {
    expect(isCollectionsFinalized({ collectionsFinalizedAt: '2026-06-02' } as MeetingRecord)).toBe(true);
    expect(isCollectionsFinalized({ collectionsFinalizedAt: null } as MeetingRecord)).toBe(false);
  });
});

describe('collections finalize gating', () => {
  const openCollectionsMeeting = {
    status: 'COLLECTIONS_OPEN',
    attendanceFinalizedAt: '2026-06-01',
    collectionsFinalizedAt: null,
  } as MeetingRecord;

  it('blocks repayments until collections are finalized', () => {
    expect(canGoToStep('repayments', openCollectionsMeeting, rosterStub)).toBe(false);
  });

  it('allows repayments after collections are finalized', () => {
    expect(canGoToStep('repayments', {
      ...openCollectionsMeeting,
      collectionsFinalizedAt: '2026-06-02',
    }, rosterStub)).toBe(true);
  });

  it('allows repayments without finalize when collections are constitutionally paused', () => {
    const pausedRoster = { ...rosterStub, collectionsPaused: true } as MeetingRoster;
    expect(canGoToStep('repayments', openCollectionsMeeting, pausedRoster)).toBe(true);
    expect(canGoToStep('loans', openCollectionsMeeting, pausedRoster)).toBe(false);
  });
});

describe('isEarlyCeremonyLocked', () => {
  it('locks early ceremony only after the loan window is actually open', () => {
    const attendanceMeeting = { status: 'ATTENDANCE_RECORDING' } as MeetingRecord;
    const loanWindowMeeting = { status: 'LOAN_WINDOW_OPEN', loanStageReachedAt: '2026-06-01' } as MeetingRecord;

    expect(isEarlyCeremonyLocked(attendanceMeeting)).toBe(false);
    expect(isEarlyCeremonyLocked(loanWindowMeeting)).toBe(true);
  });

  it('unlocks early ceremony during correction mode', () => {
    const loanWindowMeeting = {
      status: 'LOAN_WINDOW_OPEN',
      correctionModeAt: '2026-06-01',
    } as MeetingRecord;
    expect(isCorrectionMode(loanWindowMeeting)).toBe(true);
    expect(isEarlyCeremonyLocked(loanWindowMeeting)).toBe(false);
  });
});

describe('correction mode navigation', () => {
  it('allows all ceremony tabs during correction mode', () => {
    const meeting = {
      status: 'COLLECTIONS_OPEN',
      correctionModeAt: '2026-06-01',
      attendanceFinalizedAt: null,
      collectionsFinalizedAt: null,
    } as MeetingRecord;
    expect(canGoToStep('attendance', meeting, rosterStub)).toBe(true);
    expect(canGoToStep('repayments', meeting, rosterStub)).toBe(true);
    expect(canGoToStep('loans', meeting, rosterStub)).toBe(true);
  });
});


describe('AGM recovery meeting navigation', () => {
  const meeting = {
    id: 'meeting-recovery', meetingNumber: 'MTG-RECOVERY', meetingType: 'ORDINARY',
    meetingDate: '2026-11-05T12:00:00Z', status: 'COLLECTIONS_OPEN',
    attendanceFinalizedAt: '2026-11-05T12:00:00Z', collectionsFinalizedAt: '2026-11-05T12:00:00Z',
    loanWindows: [],
  } as MeetingRecord;
  const roster = { ...rosterStub, collectionsPaused: true, lendingClosed: true };
  it('goes from summary directly to close and back without a loan window', () => {
    expect(nextStep('summary', true)).toBe('close');
    expect(prevStep('close', true)).toBe('summary');
    expect(canGoToStep('close', meeting, roster)).toBe(true);
    expect(canGoToStep('loans', meeting, roster)).toBe(false);
  });
  it('keeps an existing open window accessible for release and closure', () => {
    const existing = { ...meeting, loanWindows: [{ id: 'window', status: 'OPEN' }] };
    expect(canGoToStep('loans', existing, roster)).toBe(true);
    expect(canGoToStep('close', existing, roster)).toBe(false);
  });
  it('still requires finalizing the savings skip before closure', () => {
    expect(canGoToStep('close', { ...meeting, collectionsFinalizedAt: null }, roster)).toBe(false);
  });
  it('preserves the ordinary meeting sequence', () => {
    expect(nextStep('summary')).toBe('loans');
    expect(prevStep('close')).toBe('loans');
  });
});

describe('closed meetings', () => {
  const steps = ['attendance', 'fines', 'collections', 'repayments', 'summary', 'loans', 'close'] as const;
  // Closed after being reopened for corrections, with the loan window as its last step.
  const closed = {
    status: 'CLOSED',
    ceremonyStep: 'loans',
    correctionModeAt: '2026-06-01',
    attendanceFinalizedAt: null,
    collectionsFinalizedAt: null,
    loanWindows: [{ id: 'window', status: 'CLOSED' }],
  } as MeetingRecord;

  it('opens every step and never blocks moving on', () => {
    for (const step of steps) {
      expect(canGoToStep(step, closed, rosterStub)).toBe(true);
      expect(advanceBlockReason(step, closed, rosterStub)).toBeNull();
    }
  });
  it('is read only, even when it was corrected earlier', () => {
    expect(isCorrectionMode(closed)).toBe(false);
    expect(canCloseMeeting(closed, rosterStub)).toBe(false);
  });
  it('shows the loan step only if the meeting had a window while lending is closed', () => {
    const recovery = { ...rosterStub, lendingClosed: true } as MeetingRoster;
    expect(skipsLoanStep(closed, recovery)).toBe(false);
    expect(canGoToStep('loans', closed, recovery)).toBe(true);
    expect(canGoToStep('loans', { ...closed, loanWindows: [] }, recovery)).toBe(false);
  });
});

describe('weekKey', () => {
  it('groups dates by the week starting on Sunday', () => {
    expect(weekKey('2026-12-24')).toBe('2026-12-20');
    expect(weekKey('2026-12-31')).toBe('2026-12-27');
  });
});
