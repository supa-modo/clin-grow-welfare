import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (route) => route.fulfill({ json: { enabled: false } }));
});

test('the home page opens without signing in and leads to sign in, application and legal pages', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  for (const viewport of [{ width: 1280, height: 800 }, { width: 768, height: 1024 }, { width: 320, height: 640 }]) {
    await page.setViewportSize(viewport);
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { level: 1, name: 'Together we rise' })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)).toBe(false);
  }
  await expect(page.getByRole('heading', { name: 'Download the app for a smoother experience' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Download for Android' })).toHaveAttribute('href', /\/public\/app\/android$/);
  await expect(page.getByRole('link', { name: 'Privacy Policy' })).toHaveAttribute('href', '/privacy');
  await expect(page.getByRole('link', { name: 'Terms and Conditions' })).toHaveAttribute('href', '/terms');
  await page.getByRole('link', { name: 'Apply for membership' }).click();
  await expect(page).toHaveURL(/\/register$/);
  await page.goBack();
  await page.getByRole('link', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/\/login$/);
  expect(errors).toEqual([]);
});

test('a signed-in member skips the home page', async ({ page }) => {
  const user = { id: 'u1', name: 'Test Member', email: null, phone: null, memberId: 'm1', memberConstitutionAccepted: true, roles: ['member'], permissions: [] };
  await page.route('**/api/auth/me', (route) => route.fulfill({ json: { user } }));
  await page.addInitScript((value) => {
    localStorage.setItem('clingrow_token', 'test');
    localStorage.setItem('clingrow_user', JSON.stringify(value));
  }, user);
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await expect(page).not.toHaveURL(/\/$/);
  await expect(page).not.toHaveURL(/\/login/);
});
