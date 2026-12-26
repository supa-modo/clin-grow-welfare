import { test, expect } from '@playwright/test';

const user = { id: 'admin', name: 'Test Secretary', roles: ['Secretary'], permissions: ['officialsPortal.members.view', 'officialsPortal.members.update', 'officialsPortal.members.approve'] };
const member = { id: 'm1', name: 'Amina Wanjiku', firstName: 'Amina', lastName: 'Wanjiku', membershipNumber: 'CG1', phone: '+254712345678', email: 'amina@example.com', status: 'ACTIVE', registrationFeePaid: true, dateJoined: '2026-01-10', createdAt: '2026-01-10' };
const dependant = { id: 'd1', memberId: 'm1', fullName: 'Junior Wanjiku', relationship: 'Child', dateOfBirth: '2016-03-02', documents: [], member };

test('a dependant is returned to the member with a reason and leaves the review list', async ({ page }) => {
  let returned: { reason: string } | null = null;
  await page.addInitScript((account) => {
    localStorage.setItem('clingrow_token', 'isolated');
    localStorage.setItem('clingrow_user', JSON.stringify(account));
  }, user);
  await page.route('**/api/**', async (route) => {
    const path = new URL(route.request().url()).pathname.replace(/^\/api/, '');
    let body: unknown = { data: [], requests: [], unreadCount: 0 };
    if (path === '/auth/me') body = { user };
    if (path === '/members') {
      const pendingOnly = new URL(route.request().url()).searchParams.get('status') === 'PENDING';
      body = { members: pendingOnly ? [] : [member], data: pendingOnly ? [] : [member], meta: { page: 1, pageSize: 50, total: pendingOnly ? 0 : 1, totalPages: 1 } };
    }
    if (path === '/members/dependants/pending') body = { dependants: returned ? [] : [dependant] };
    if (path === '/members/m1/dependants/d1/return') {
      returned = route.request().postDataJSON();
      body = { dependant: { ...dependant, returnedAt: new Date().toISOString(), returnReason: returned?.reason } };
    }
    await route.fulfill({ json: body });
  });

  await page.goto('/officials/members');
  await expect(page.getByText('Junior Wanjiku', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Return', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('button', { name: /^Return/ })).toBeDisabled();
  await dialog.getByRole('textbox').fill('The birth certificate is not readable.');
  await dialog.getByRole('button', { name: /^Return/ }).click();
  await expect.poll(() => returned?.reason).toBe('The birth certificate is not readable.');
  await expect(page.getByText('Junior Wanjiku', { exact: true })).toHaveCount(0);
});
