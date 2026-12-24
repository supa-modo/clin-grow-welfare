import fs from 'node:fs';
import { resolve } from 'node:path';
import { expect, test, type Page } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.route('**/api/auth/google/status', (route) => route.fulfill({ json: { enabled: false } }));
});

const pages = [
  { path: '/privacy', title: 'Privacy Policy' },
  { path: '/terms', title: 'Terms and Conditions' },
];

async function hasSidewaysScroll(page: Page) {
  return page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
}

for (const { path, title } of pages) {
  test(`${path} opens without signing in, on desktop, tablet and phone`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    for (const viewport of [{ width: 1280, height: 800 }, { width: 768, height: 1024 }, { width: 320, height: 640 }]) {
      await page.setViewportSize(viewport);
      await page.goto(path, { waitUntil: 'domcontentloaded' });
      await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible();
      await expect(page).toHaveTitle(new RegExp(title));
      expect(await hasSidewaysScroll(page)).toBe(false);
    }
    expect(errors).toEqual([]);
  });

  test(`${path} contents links all point at a section`, async ({ page }) => {
    await page.goto(path, { waitUntil: 'domcontentloaded' });
    const broken = await page.locator('a[href*="#"]').evaluateAll((links) =>
      links
        .map((link) => new URL((link as HTMLAnchorElement).href))
        .filter((url) => url.pathname === location.pathname && !document.getElementById(url.hash.slice(1)))
        .map((url) => url.hash));
    expect(broken).toEqual([]);

    // The contents list stays in view while reading on a desktop.
    await page.locator('main section').nth(8).scrollIntoViewIfNeeded();
    await expect(page.getByRole('navigation', { name: 'On this page' })).toBeInViewport();
  });
}

test('sign-in and application pages link to both', async ({ page }) => {
  for (const path of ['/login', '/register']) {
    await page.goto(path, { waitUntil: 'domcontentloaded' });
    const legal = page.getByRole('navigation', { name: 'Legal' });
    await expect(legal.getByRole('link', { name: 'Privacy Policy' })).toHaveAttribute('href', '/privacy');
    await expect(legal.getByRole('link', { name: 'Terms and Conditions' })).toHaveAttribute('href', '/terms');
  }
});

test('the account deletion link opens at its section', async ({ page }) => {
  await page.goto('/terms', { waitUntil: 'domcontentloaded' });
  await page.getByRole('link', { name: 'Deleting your account' }).click();
  await expect(page).toHaveURL(/\/privacy#delete-account$/);
  await expect(page.getByRole('heading', { name: /Deleting your account/ })).toBeInViewport();
  await page.goto('/login', { waitUntil: 'domcontentloaded' });
  await page.goto('/privacy#delete-account', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { name: /Deleting your account/ })).toBeInViewport();
});

test('both pages show the date they took effect and how to reach the group', async ({ page }) => {
  for (const { path } of pages) {
    await page.goto(path, { waitUntil: 'domcontentloaded' });
    await expect(page.getByText('In force from 12 December 2026')).toBeVisible();
    await expect(page.getByText('This is a draft')).toHaveCount(0);
    await expect(page.locator('address a[href="mailto:support@clingrowwelfare.com"]')).toBeVisible();
    await expect(page.locator('address a[href="tel:0790193402"]')).toBeVisible();
  }
});

test('the mobile app holds the same wording', () => {
  const mobile = resolve('../mobile/lib/legalContent.ts');
  test.skip(!fs.existsSync(mobile), 'The mobile app is not checked out beside the portal.');
  const read = (file: string) => fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
  expect(read(mobile)).toBe(read('src/lib/legalContent.ts'));
});
