# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: home-page.spec.ts >> the home page opens without signing in and leads to sign in, application and legal pages
- Location: tests\recovery\home-page.spec.ts:7:1

# Error details

```
Test timeout of 30000ms exceeded.
```

```
Error: page.evaluate: Test timeout of 30000ms exceeded.
```

# Page snapshot

```yaml
- generic [ref=e3]:
  - banner [ref=e4]:
    - generic [ref=e6]: Clin-Grow Welfare Group
  - main [ref=e7]:
    - generic [ref=e8]:
      - generic [ref=e9]:
        - heading "Together we rise" [level=1] [ref=e10]
        - paragraph [ref=e11]: A welfare group for current and former CREATES staff at Strathmore University. Members follow their savings, loans, meetings and welfare claims here and in the mobile app.
        - generic [ref=e12]:
          - link "Sign in to your account" [ref=e13] [cursor=pointer]:
            - /url: /login
            - img [ref=e14]
            - generic [ref=e16]: Sign in to your account
          - link "Apply for membership" [ref=e17] [cursor=pointer]:
            - /url: /register
      - img "A circle of people with their hands joined in the middle" [ref=e18]
    - list [ref=e19]:
      - listitem [ref=e20]:
        - heading "Save together" [level=2] [ref=e21]
        - paragraph [ref=e22]: Put money aside every week and share in what the group earns at the end of the year.
      - listitem [ref=e23]:
        - heading "Borrow from the group" [level=2] [ref=e24]
        - paragraph [ref=e25]: Apply for a loan based on your own savings and shares, approved by fellow members.
      - listitem [ref=e26]:
        - heading "Support each other" [level=2] [ref=e27]
        - paragraph [ref=e28]: Members help one another through a hospital stay, a bereavement, a newborn or a wedding.
    - region "Download the mobile app" [ref=e29]:
      - img [ref=e30]
      - generic [ref=e33]:
        - heading "Download the mobile app" [level=2] [ref=e34]
        - paragraph [ref=e35]: For Android phones
      - link "Download for Android" [ref=e36] [cursor=pointer]:
        - /url: http://localhost:4000/api/public/app/android
        - img [ref=e37]
        - text: Download
  - contentinfo [ref=e40]:
    - paragraph [ref=e41]: © 2026 Clin-Grow Welfare Group
    - navigation "Legal" [ref=e42]:
      - link "Privacy Policy" [ref=e43] [cursor=pointer]:
        - /url: /privacy
      - link "Terms and Conditions" [ref=e44] [cursor=pointer]:
        - /url: /terms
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
> 14 |     expect(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)).toBe(false);
     |                       ^ Error: page.evaluate: Test timeout of 30000ms exceeded.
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
  36 |   await expect(page).not.toHaveURL(/\/$/);
  37 |   await expect(page).not.toHaveURL(/\/login/);
  38 | });
  39 | 
```