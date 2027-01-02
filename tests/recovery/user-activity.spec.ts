import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';

const admin = { id: 'u1', name: 'Amina Admin', memberId: null, memberConstitutionAccepted: true, roles: ['SystemAdmin'], permissions: ['users.view', 'users.manageRoles', 'officialsPortal.dashboard.view'] };
const role = { id: 'r1', name: 'Member', permissions: [] };
const user = (id: string, name: string, extra: object) => ({
  id, name, email: `${id}@example.test`, phone: '+254700000000', status: 'ACTIVE', memberId: id, roles: [role], createdAt: '2026-01-01T00:00:00Z',
  member: { id, name, membershipNumber: `CGW-${id}`, status: 'ACTIVE' }, ...extra,
});
const users = [
  user('001', 'Jane Wanjiru', { lastLoginAt: '2027-01-02T06:30:00Z', lastLoginClient: 'app', lastAppSeenAt: '2027-01-02T09:15:00Z' }),
  user('002', 'Peter Otieno', { lastLoginAt: '2027-01-01T18:00:00Z', lastLoginClient: 'portal', lastAppSeenAt: '2026-12-28T08:00:00Z' }),
  user('003', 'Mary Achieng', { lastLoginAt: '2026-07-30T10:22:00Z', lastLoginClient: null, lastAppSeenAt: null }),
  user('004', 'John Kamau', { lastLoginAt: null, lastLoginClient: null, lastAppSeenAt: null }),
];

async function setup(page: Page, replies: Record<string, unknown>) {
  await page.addInitScript(value => { localStorage.setItem('clingrow_token', 'test-session'); localStorage.setItem('clingrow_user', JSON.stringify(value)); }, admin);
  await page.route('**/api/**', async route => {
    const path = new URL(route.request().url()).pathname;
    const key = Object.keys(replies).find(end => path.endsWith(end));
    await route.fulfill({ json: path.endsWith('/auth/me') ? { user: admin } : key ? replies[key] : { notifications: [], count: 0, data: [] } });
  });
}

test('shows each last login with its source, and how many accounts use the mobile app', async ({ page }) => {
  await setup(page, { '/api/users': { data: users, activity: { accounts: 36, app30Days: 12, app7Days: 9, portal30Days: 20, portal7Days: 11 } } });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/dashboard/users');
  await expect(page.getByText('12 of 36')).toBeVisible();
  const row = (name: string) => page.getByRole('row').filter({ hasText: name });
  await expect(row('Jane Wanjiru')).toContainText(/2 Jan 2027, 0?9:30.*Mobile app/);
  await expect(row('Peter Otieno')).toContainText(/Web portal.*28 Dec 2026/);
  await expect(row('Mary Achieng')).toContainText(/Source not recorded.*Not used/);
  await expect(row('John Kamau')).toContainText(/Never.*Not used/);
  await page.screenshot({ path: '../../outputs/user-activity-desktop.png' });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: '../../outputs/user-activity-phone.png' });
});

test('still lists users while the server is on the earlier release', async ({ page }) => {
  await setup(page, { '/api/users': { data: [user('001', 'Jane Wanjiru', { lastLoginAt: '2027-01-02T06:30:00Z' })] } });
  await page.goto('/dashboard/users');
  await expect(page.getByRole('row').filter({ hasText: 'Jane Wanjiru' })).toBeVisible();
  await expect(page.getByText('Mobile app users')).toHaveCount(0);
});

test('shows how many members were told about the constitution in force', async ({ page }) => {
  const stats = { sections: 1, clauses: 1, words: 5 };
  const version = { id: 'v2', version: 2, title: 'Constitution', label: 'Version 2', notes: null, fileName: 'c.pdf', sizeBytes: 1, isCurrent: true, acknowledgementsCleared: 30, uploadedBy: null, createdAt: '2027-01-02T09:00:00Z', dateLine: null, stats };
  await setup(page, {
    '/constitution/versions': { versions: [version], acknowledgements: { members: 36, accepted: 4, pending: 32 }, notices: { members: 36, notified: 35, emailed: 34 } },
    '/constitution/versions/v2': { version: { ...version, content: { title: 'C', subtitle: [], sections: [], stats } } },
  });
  await page.goto('/dashboard/constitution');
  await expect(page.getByText('Notified: 35 in the app and portal, 34 by email')).toBeVisible();
  await page.screenshot({ path: '../../outputs/constitution-notified.png' });
});
