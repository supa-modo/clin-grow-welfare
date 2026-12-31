import {
  DateRow,
  NumberRow,
  OfficersPanel,
  SwitchRow,
} from "./SettingsFields";
import { SettingsPanel } from "./SettingsPanel";
import type { SettingsForm } from "./settingsModel";

type SectionProps = { form: SettingsForm };

export function YearSection({ form }: SectionProps) {
  return (
    <>
      <SettingsPanel
        title="Operating period"
        description="The dates of the open financial year."
      >
        <DateRow
          form={form}
          name="startDate"
          title="Start date"
          help="The first day of the open operating period."
        />
        <DateRow
          form={form}
          name="endDate"
          title="End date"
          help="The last day of the financial year."
        />
      </SettingsPanel>
      <SettingsPanel
        title="Closing the year"
        description="Lending stays closed from the savings stop date until the next financial year opens."
      >
        <DateRow
          form={form}
          name="savingsStopDate"
          title="Savings stop date"
          help="Meetings on or after this date collect fines and loan repayments only, with no weekly savings or new lending. The constitution sets it as the last Thursday of September."
        />
        <DateRow
          form={form}
          name="agmDate"
          title="AGM / year close date"
          help="The date used for the annual general meeting and year close."
        />
      </SettingsPanel>
    </>
  );
}

export function ContributionsSection({ form }: SectionProps) {
  return (
    <>
      <SettingsPanel
        title="Joining and shares"
        description="Used when members join and pay share capital."
      >
        <NumberRow
          form={form}
          name="registrationFeeAmount"
          title="Registration fee"
          label="Registration fee (KES)"
          unit="KES"
          help="Charged when a new member joins."
        />
        <NumberRow
          form={form}
          name="minShareCapital"
          title="Minimum share capital"
          label="Minimum share capital (KES)"
          unit="KES"
          help="The lowest share capital a member must hold."
        />
        <NumberRow
          form={form}
          name="maxShareCapital"
          title="Maximum share capital"
          label="Maximum share capital (KES)"
          unit="KES"
          help="The highest share capital a member may hold."
        />
      </SettingsPanel>
      <SettingsPanel
        title="Savings and welfare"
        description="Used by meeting collections and member balances."
      >
        <NumberRow
          form={form}
          name="minWeeklySavings"
          title="Minimum weekly savings"
          label="Minimum weekly savings (KES)"
          unit="KES"
          help="The smallest weekly savings amount accepted at a meeting."
        />
        <NumberRow
          form={form}
          name="maxWeeklySavings"
          title="Maximum weekly savings"
          label="Maximum weekly savings (KES)"
          unit="KES"
          help="The largest weekly savings amount accepted at a meeting."
        />
        <NumberRow
          form={form}
          name="monthlyWelfareContribution"
          title="Monthly welfare kitty"
          label="Monthly welfare kitty (KES)"
          unit="KES"
          help="The monthly welfare contribution expected from each member."
        />
      </SettingsPanel>
    </>
  );
}

export function MeetingsSection({ form }: SectionProps) {
  return (
    <>
      <SettingsPanel
        title="Fines"
        description="Charged from the attendance and collections of each meeting."
      >
        <NumberRow
          form={form}
          name="lateFine"
          title="Late attendance fine"
          label="Late attendance fine (KES)"
          unit="KES"
          help="Charged when a member arrives late."
        />
        <NumberRow
          form={form}
          name="monthlyAbsentFineWithApology"
          title="Absent with apology"
          label="Absent with apology fee (KES)"
          unit="KES"
          help="Fee charged when a member is absent and has sent an apology."
        />
        <NumberRow
          form={form}
          name="monthlyAbsentFineWithoutApology"
          title="Absent without apology"
          label="Absent without apology fine (KES)"
          unit="KES"
          help="Fine charged when a member is absent without an apology."
        />
        <NumberRow
          form={form}
          name="unpaidWeeklySavingsFine"
          title="Weekly savings not paid"
          label="Weekly savings not paid fine (KES)"
          unit="KES"
          help="Fine charged when the weekly savings amount is not paid."
        />
      </SettingsPanel>
      <SettingsPanel title="Meeting emails">
        <SwitchRow
          form={form}
          name="meetingEmailRemindersEnabled"
          title="Send meeting emails"
          help="Email members about upcoming meetings and related notices."
        />
      </SettingsPanel>
    </>
  );
}

export function LoansSection({ form }: SectionProps) {
  return (
    <>
      <SettingsPanel
        title="Loan size"
        description="How much a member may borrow."
      >
        <NumberRow
          form={form}
          name="loanMultiplierLimit"
          title="Loan multiplier limit"
          label="Loan multiplier limit"
          unit="times"
          help="How many times a member’s qualifying balance they may borrow."
        />
        <NumberRow
          form={form}
          name="loanMinimumPercent"
          title="Minimum loan"
          label="Minimum loan (% of member's maximum)"
          unit="% of maximum"
          help="The smallest loan, as a percentage of the member’s maximum."
        />
      </SettingsPanel>
      <SettingsPanel
        title="Interest and repayment"
        description="Used by loan applications, interest and rollovers."
      >
        <NumberRow
          form={form}
          name="loanInterestRateMonthly"
          title="Monthly interest rate"
          label="Loan interest rate (% monthly)"
          unit="% monthly"
          help="Interest charged each month on an active loan."
        />
        <NumberRow
          form={form}
          name="loanStandardTermDays"
          title="Standard term"
          label="Standard term (days)"
          unit="days"
          help="The default repayment period for a new loan."
        />
        <NumberRow
          form={form}
          name="loanMaxRolloverMonths"
          title="Maximum rollover"
          label="Max rollover months"
          unit="months"
          help="How many months a loan may be rolled over."
        />
      </SettingsPanel>
      <SettingsPanel title="Late loans">
        <NumberRow
          form={form}
          name="latePenaltyRate"
          title="Late or default penalty rate"
          label="Late/default penalty rate (%)"
          unit="%"
          help="Percentage penalty applied when a loan is late or in default."
        />
        <NumberRow
          form={form}
          name="loanLatePenaltyFixed"
          title="Fixed late penalty"
          label="Fixed late penalty (KES)"
          unit="KES"
          help="A fixed amount added when a loan repayment is late."
        />
      </SettingsPanel>
    </>
  );
}

export function VouchersSection({ form }: SectionProps) {
  return (
    <>
      <OfficersPanel
        form={form}
        name="voucherManagementApproverRoles"
        title="Management approvers"
        description="Officers who must approve a disbursement voucher. Select at least one."
        duty="management approver"
      />
      <OfficersPanel
        form={form}
        name="voucherRequiredSignatoryRoles"
        title="Required signatories"
        description="Everyone selected must sign. Select at least one."
        duty="required signatory"
      />
    </>
  );
}
