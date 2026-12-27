# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: home-page.spec.ts >> a signed-in member skips the home page
- Location: tests\recovery\home-page.spec.ts:28:1

# Error details

```
Test timeout of 30000ms exceeded.
```

```
Error: expect(page).not.toHaveURL(expected) failed

Expected pattern: not /\/$/
Received string: "http://127.0.0.1:3100/"
Timeout: 5000ms

Call log:
  - Expect "not toHaveURL" with timeout 5000ms

```

```yaml
- paragraph: Loading your session…
```

# Test source

```ts
  1  | import { expect, test } from '@playwright/test';
  2  | 
  3  | test.beforeEach(async ({ page }) => {
  4  |   await page.route('**/api/**', (route) => route.fulfill({ json: { enabled: false } }));
  5  | });
  6  | 
  7  | test('the home page opens without signing in and leads to sign in, application and legal pages', async ({ page }) => {
  8  |   const errors: string[] = [];
  9  |   page.on('pageerror', (error) => errors.push(error.message));
  10 |   for (const viewport of [{ width: 1280, height: 800 }, { width: 768, height: 1024 }, { width: 320, height: 640 }]) {
  11 |     await page.setViewportSize(viewport);
  12 |     await page.goto('/', { waitUntil: 'domcontentloaded' });
  13 |     await expect(page.getByRole('heading', { level: 1, name: 'Together we rise' })).toBeVisible();
  14 |     expect(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)).toBe(false);
  15 |   }
  16 |   await expect(page.getByRole('heading', { name: 'Download the mobile app' })).toBeVisible();
  17 |   await expect(page.getByRole('link', { name: 'Download for Android' })).toHaveAttribute('href', /\/public\/app\/android$/);
  18 |   await expect(page.getByRole('link', { name: 'Privacy Policy' })).toHaveAttribute('href', '/privacy');
  19 |   await expect(page.getByRole('link', { name: 'Terms and Conditions' })).toHaveCount(0);
  20 |   await page.getByRole('link', { name: 'Apply for membership' }).click();
  21 |   await expect(page).toHaveURL(/\/register$/);
  22 |   await page.goBack();
  23 |   await page.getByRole('link', { name: 'Sign in' }).click();
  24 |   await expect(page).toHaveURL(/\/login$/);
  25 |   expect(errors).toEqual([]);
  26 | });
  27 | 
  28 | test('a signed-in member skips the home page', async ({ page }) => {
  29 |   const user = { id: 'u1', name: 'Test Member', email: null, phone: null, memberId: 'm1', memberConstitutionAccepted: true, roles: ['member'], permissions: [] };
  30 |   await page.route('**/api/auth/me', (route) => route.fulfill({ json: { user } }));
  31 |   await page.addInitScript((value) => {
  32 |     localStorage.setItem('clingrow_token', 'test');
  33 |     localStorage.setItem('clingrow_user', JSON.stringify(value));
  34 |   }, user);
  35 |   await page.goto('/', { waitUntil: 'domcontentloaded' });
> 36 |   await expect(page).not.toHaveURL(/\/$/);
     |                          ^ Error: expect(page).not.toHaveURL(expected) failed
  37 |   await expect(page).not.toHaveURL(/\/login/);
  38 | });
  39 | 
```