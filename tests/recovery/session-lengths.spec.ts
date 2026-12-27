import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';

const url = '/dashboard/settings?section=sign-in';

async function setup(page: Page, role = 'SystemAdmin') {
  const user = { id: 'u1', name: 'Amina Admin', memberId: null, memberConstitutionAccepted: true, roles: [role], permissions: ['welfareSettings.view', 'officialsPortal.dashboard.view'] };
  const state = { lengths: { portalDays: 7, appDays: 7 }, writes: [] as unknown[], loadFails: false };
  await page.addInitScript(value => { localStorage.setItem('clingrow_token', 'test-session'); localStorage.setItem('clingrow_user', JSON.stringify(value)); }, user);
  await page.route('**/api/**', async route => {
    const path = new URL(route.request().url()).pathname;
    let body: unknown = { notifications: [], count: 0 };
    if (path.endsWith('/auth/me')) body = { user };
    if (path.endsWith('/ledger/member-distribution-visibility')) body = { financialYearId: 'fy', financialYearName: 'FY2026', visible: false };
    // No open year: the session lengths must still be editable.
    if (path.endsWith('/ledger/system-settings')) return route.fulfill({ status: 404, json: { error: 'No open financial year found' } });
    if (path.endsWith('/ledger/session-lengths')) {
      if (state.loadFails) return route.fulfill({ status: 500, json: { error: 'Unavailable' } });
      if (route.request().method() === 'PUT') { state.lengths = route.request().postDataJSON(); state.writes.push(state.lengths); }
      body = state.lengths;
    }
    await route.fulfill({ json: body });
  });
  return state;
}

const app = (page: Page) => page.getByRole('spinbutton', { name: 'Mobile app session length in days' });
const portal = (page: Page) => page.getByRole('spinbutton', { name: 'Web portal session length in days' });
const saveButton = (page: Page) => page.getByRole('button', { name: 'Save session lengths' });

test('changes both lengths, even when no financial year is open', async ({ page }) => {
  const state = await setup(page);
  await page.goto(url);
  await expect(app(page)).toHaveValue('7');
  await expect(saveButton(page)).toHaveCount(0);
  await portal(page).fill('3');
  await app(page).fill('14');
  await saveButton(page).click();
  await expect(page.getByText(/signed out straight away \(web portal: 3 days\)/)).toBeVisible();
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(saveButton(page)).toHaveCount(0);
  await expect(app(page)).toHaveValue('14');
  await page.screenshot({ path: '../outputs/session-lengths-desktop.png' });
  expect(state.writes).toEqual([{ portalDays: 3, appDays: 14 }]);
});

test('refuses lengths outside 1 to 30 days and keeps edits between sections', async ({ page }) => {
  await setup(page);
  await page.goto(url);
  for (const bad of ['0', '31', '2.5', '']) {
    await app(page).fill(bad);
    await expect(page.getByText('Enter a whole number from 1 to 30.')).toBeVisible();
    await expect(saveButton(page)).toBeDisabled();
  }
  await app(page).fill('10');
  await page.getByRole('button', { name: /^Maintenance/ }).click();
  await expect(app(page)).toBeHidden();
  await page.getByRole('button', { name: /^Sign-in/ }).click();
  await expect(app(page)).toHaveValue('10');
});

test('is view-only for other officials and can be retried when loading fails', async ({ page }) => {
  const state = await setup(page, 'Treasurer');
  state.loadFails = true;
  await page.goto('/officials/settings?section=sign-in');
  await expect(page.getByText('The session lengths could not be loaded.')).toBeVisible({ timeout: 15_000 });
  state.loadFails = false;
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(app(page)).toHaveValue('7');
  await expect(app(page)).toBeDisabled();
});
