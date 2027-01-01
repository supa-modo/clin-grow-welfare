import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';

const settings = {
  id: 'ws1', financialYearId: 'fy', createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z',
  // Prisma sends money and rates as text.
  registrationFeeAmount: '1000', minShareCapital: '500', maxShareCapital: '5000', minWeeklySavings: '250', maxWeeklySavings: '1000',
  monthlyWelfareContribution: '250', loanInterestRateMonthly: '10', loanMultiplierLimit: '3', loanMinimumPercent: '70',
  loanStandardTermDays: 28, loanMaxRolloverMonths: 3, latePenaltyRate: '20', lateFine: '100', loanLatePenaltyFixed: '100',
  monthlyAbsentFineWithApology: '150', monthlyAbsentFineWithoutApology: '200', unpaidWeeklySavingsFine: '250',
  meetingEmailRemindersEnabled: true, emailNotificationsEnabled: true, memberDistributionVisible: false,
  voucherManagementApproverRoles: ['CHAIRPERSON'], voucherRequiredSignatoryRoles: ['TREASURER', 'CHAIRPERSON'],
};
const year = { id: 'fy', name: 'FY2026', status: 'OPEN', startDate: '2026-01-01T00:00:00Z', endDate: '2026-12-20T20:59:59Z', savingsStopDate: '2026-09-24T00:00:00Z', agmDate: '2026-12-17T00:00:00Z' };

const planned = { ...year, id: 'fy27', name: 'FY2027', status: 'PLANNED', startDate: '2026-12-31T21:00:00Z', endDate: '2027-12-20T20:59:59Z', savingsStopDate: '2027-09-30T00:00:00Z', agmDate: '2027-12-16T00:00:00Z' };
const closed = { ...year, id: 'fy25', name: 'FY2025', status: 'CLOSED' };

async function setup(page: Page, role = 'SystemAdmin', years?: Array<typeof year>) {
  const user = { id: 'u1', name: 'Amina Admin', memberId: null, memberConstitutionAccepted: true, roles: [role], permissions: ['welfareSettings.view', 'officialsPortal.dashboard.view', ...(years ? ['financialYears.view', 'financialYears.update'] : [])] };
  const state = { settings: { ...settings } as Record<string, unknown>, writes: [] as Record<string, unknown>[], yearWrites: [] as Array<{ path: string; body: unknown }>, audits: 0 };
  await page.addInitScript(value => { localStorage.setItem('clingrow_token', 'test-session'); localStorage.setItem('clingrow_user', JSON.stringify(value)); }, user);
  await page.route('**/api/**', async route => {
    const path = new URL(route.request().url()).pathname;
    let body: unknown = { notifications: [], count: 0 };
    if (path.endsWith('/auth/me')) body = { user };
    if (path.endsWith('/ledger/member-distribution-visibility')) body = { financialYearId: 'fy', financialYearName: 'FY2026', visible: false };
    if (path.endsWith('/ledger/session-lengths')) body = { portalDays: 7, appDays: 7 };
    if (path.endsWith('/loans/integrity-audit')) { state.audits += 1; body = { data: { generatedAt: '2026-12-01', checkedLoans: 4, issueCount: 0, errorCount: 0, warningCount: 0, healthy: true, issues: [] } }; }
    if (path.endsWith('/ledger/financial-years')) body = { years: (years ?? []).map(item => ({ ...item, settings })) };
    if (/\/financial-years\/[^/]+\/settings$/.test(path)) { state.yearWrites.push({ path, body: route.request().postDataJSON() }); body = { settings }; }
    if (path.endsWith('/ledger/system-settings')) {
      if (route.request().method() === 'PUT') { const write = route.request().postDataJSON(); state.writes.push(write); state.settings = { ...state.settings, ...write }; }
      body = { financialYear: { ...year, settings: state.settings } };
    }
    await route.fulfill({ json: body });
  });
  return state;
}

const open = (page: Page, section: string) => page.getByRole('navigation', { name: 'Settings sections' }).getByRole('button', { name: new RegExp(`^${section}`) }).click();
const number = (page: Page, name: string) => page.getByRole('spinbutton', { name, exact: true });
const save = (page: Page) => page.getByRole('button', { name: 'Save changes' });

test('every setting keeps its saved value and is sent back when saved', async ({ page }) => {
  const state = await setup(page);
  await page.goto('/dashboard/settings');
  for (const date of ['1 January 2026', '20 December 2026', '24 September 2026', '17 December 2026']) await expect(page.getByText(date, { exact: true })).toBeVisible();
  const numbers: Record<string, Array<[string, string]>> = {
    Contributions: [['Registration fee (KES)', '1000'], ['Minimum share capital (KES)', '500'], ['Maximum share capital (KES)', '5000'], ['Minimum weekly savings (KES)', '250'], ['Maximum weekly savings (KES)', '1000'], ['Monthly welfare kitty (KES)', '250']],
    Meetings: [['Late attendance fine (KES)', '100'], ['Absent with apology fee (KES)', '150'], ['Absent without apology fine (KES)', '200'], ['Weekly savings not paid fine (KES)', '250']],
    Loans: [['Loan interest rate (% monthly)', '10'], ['Loan multiplier limit', '3'], ["Minimum loan (% of member's maximum)", '70'], ['Standard term (days)', '28'], ['Max rollover months', '3'], ['Late/default penalty rate (%)', '20'], ['Fixed late penalty (KES)', '100']],
  };
  for (const [section, rows] of Object.entries(numbers)) {
    await open(page, section);
    for (const [name, value] of rows) {
      await expect(number(page, name)).toHaveValue(value);
      await number(page, name).fill(String(Number(value) + 1));
    }
  }
  await open(page, 'Meetings');
  await page.getByRole('button', { name: 'Send meeting emails' }).click();
  await open(page, 'Payment vouchers');
  await page.getByRole('button', { name: 'Secretary management approver' }).click();
  await page.getByRole('button', { name: 'Treasurer required signatory' }).click();
  await open(page, 'Communications');
  await page.getByRole('button', { name: 'Master email notifications' }).click();
  await expect(page.getByText('21 changes not saved')).toBeVisible();
  await save(page).click();
  await page.getByRole('button', { name: 'Save Settings' }).click();
  await expect(save(page)).toHaveCount(0);
  expect(state.writes).toHaveLength(1);
  expect(state.writes[0]).toMatchObject({
    registrationFeeAmount: 1001, minShareCapital: 501, maxShareCapital: 5001, minWeeklySavings: 251, maxWeeklySavings: 1001, monthlyWelfareContribution: 251,
    lateFine: 101, monthlyAbsentFineWithApology: 151, monthlyAbsentFineWithoutApology: 201, unpaidWeeklySavingsFine: 251,
    loanInterestRateMonthly: 11, loanMultiplierLimit: 4, loanMinimumPercent: 71, loanStandardTermDays: 29, loanMaxRolloverMonths: 4, latePenaltyRate: 21, loanLatePenaltyFixed: 101,
    meetingEmailRemindersEnabled: false, emailNotificationsEnabled: false,
    voucherManagementApproverRoles: ['CHAIRPERSON', 'SECRETARY'], voucherRequiredSignatoryRoles: ['CHAIRPERSON'],
  });
  for (const field of ['id', 'financialYearId', 'memberDistributionVisible', 'startDate', 'endDate', 'savingsStopDate', 'agmDate']) expect(state.writes[0]).not.toHaveProperty(field);
});

test('shows the dates without a way to change them, and saves only what changed', async ({ page }) => {
  const state = await setup(page, 'Secretary', [planned, year]);
  await page.goto('/officials/settings');
  await expect(page.getByText('1 January 2026', { exact: true })).toBeVisible();
  await expect(page.locator('main').getByRole('textbox')).toHaveCount(0);
  await expect(page.locator('main').getByRole('link', { name: 'Financial Years' })).toHaveAttribute('href', '/officials/ledger/financial-years');
  await open(page, 'Contributions');
  await number(page, 'Registration fee (KES)').fill('1200');
  await save(page).click();
  await page.getByRole('button', { name: 'Save Settings' }).click();
  await expect.poll(() => state.writes).toEqual([{ registrationFeeAmount: 1200 }]);
  expect(state.yearWrites).toEqual([]);
});

test('sets the amounts of a planned year before it is activated', async ({ page }) => {
  const state = await setup(page, 'Secretary', [planned, closed]);
  // With no open year, the planned one is shown first.
  await page.goto('/officials/settings');
  await expect(page.getByText('FY2027 is planned.')).toBeVisible();
  await expect(page.getByText('1 January 2027', { exact: true })).toBeVisible();
  await open(page, 'Meetings');
  await number(page, 'Late attendance fine (KES)').fill('120');
  await save(page).click();
  await page.getByRole('button', { name: 'Save Settings' }).click();
  await expect.poll(() => state.yearWrites).toEqual([{ path: '/api/ledger/financial-years/fy27/settings', body: { lateFine: 120 } }]);
  expect(state.writes).toEqual([]);
});

test('a closed year can be viewed but not changed', async ({ page }) => {
  await setup(page, 'SystemAdmin', [planned, year, closed]);
  await page.goto('/dashboard/settings?section=loans&year=fy25');
  await expect(page.getByText('FY2025 is closed, so its settings can only be viewed.')).toBeVisible();
  await expect(number(page, 'Loan multiplier limit')).toBeDisabled();
  await open(page, 'Contributions');
  await expect(page).toHaveURL(/year=fy25/);
});

test('catches wrong values before saving and marks what changed', async ({ page }) => {
  const state = await setup(page);
  await page.goto('/dashboard/settings?section=loans');
  const minimum = number(page, "Minimum loan (% of member's maximum)");
  await minimum.fill('130');
  await expect(page.getByText('Enter a number from 0 to 100.')).toBeVisible();
  await expect(page.getByText('Check minimum loan')).toBeVisible();
  await expect(save(page)).toBeDisabled();
  await minimum.fill('');
  await expect(minimum).toHaveValue('');
  await expect(save(page)).toBeDisabled();
  // Typing the saved value back is no longer a change.
  await minimum.fill('70');
  await expect(save(page)).toHaveCount(0);
  await number(page, 'Standard term (days)').fill('2.5');
  await expect(page.getByText('Enter a whole number, 1 or more.')).toBeVisible();
  await page.getByRole('button', { name: 'Discard' }).click();
  await expect(number(page, 'Standard term (days)')).toHaveValue('28');
  await open(page, 'Payment vouchers');
  await page.getByRole('button', { name: 'Chairperson management approver' }).click();
  await expect(page.getByText('Select at least one officer.')).toBeVisible();
  await expect(save(page)).toBeDisabled();
  await open(page, 'Loans');
  await expect(page.getByTitle('Changes not saved')).toHaveCount(1);
  expect(state.writes).toEqual([]);
});

test('warns before leaving with unsaved changes, by link and by the Back button', async ({ page }) => {
  await setup(page);
  await page.goto('/dashboard/members');
  await page.locator('a[href$="/settings"]').first().click();
  await open(page, 'Sign-in');
  await number(page, 'Mobile app session length in days').fill('9');
  await expect(page.getByTitle('Changes not saved')).toHaveCount(1);
  await page.locator('a[href$="/members"]').first().click();
  await expect(page.getByText('Leave without saving?')).toBeVisible();
  await page.getByRole('button', { name: 'Stay' }).click();
  await expect(page.getByText('Leave without saving?')).toHaveCount(0);
  await expect(number(page, 'Mobile app session length in days')).toHaveValue('9');
  await page.goBack();
  await expect(page.getByText('Leave without saving?')).toBeVisible();
  await page.getByRole('button', { name: 'Leave page' }).click();
  await expect(page).toHaveURL(/\/members$/);
  await expect(page.getByText('Leave without saving?')).toHaveCount(0);
});

test('other officials can only view, and maintenance tools still work', async ({ page }) => {
  const state = await setup(page, 'Treasurer');
  await page.goto('/officials/settings?section=contributions');
  await expect(page.getByText('You can view these settings.')).toBeVisible();
  await expect(number(page, 'Registration fee (KES)')).toBeDisabled();
  await open(page, 'Maintenance');
  await expect(page.getByRole('button', { name: 'Download backup' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Check active loans' }).click();
  await expect(page.getByText('All active loans passed')).toBeVisible();
  expect(state.audits).toBe(1);
});

for (const [name, width, height] of [['desktop', 1440, 900], ['mobile', 390, 844]] as const) {
  test(`fits the screen in every section on ${name}, with no text under 12px`, async ({ page }) => {
    await setup(page);
    await page.setViewportSize({ width, height });
    await page.goto('/dashboard/settings');
    for (const section of ['Financial year', 'Contributions', 'Meetings', 'Loans', 'Payment vouchers', 'Communications', 'Sign-in', 'Maintenance']) {
      await open(page, section);
      if (section === 'Loans') await number(page, 'Loan multiplier limit').fill('4');
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      const small = await page.getByRole('navigation', { name: 'Settings sections' }).locator('..').evaluate(root =>
        [...root.querySelectorAll<HTMLElement>('*')].filter(node => node.offsetParent && [...node.childNodes].some(child => child.nodeType === 3 && child.textContent?.trim()) && parseFloat(getComputedStyle(node).fontSize) < 12).map(node => node.textContent));
      expect(small).toEqual([]);
      await page.screenshot({ path: `../outputs/settings-${name}-${section.toLowerCase().replace(/\W+/g, '-')}.png` });
    }
  });
}
