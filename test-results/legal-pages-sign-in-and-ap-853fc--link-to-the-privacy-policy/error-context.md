# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: legal-pages.spec.ts >> sign-in and application pages link to the privacy policy
- Location: tests\recovery\legal-pages.spec.ts:47:1

# Error details

```
Error: expect(locator).toHaveCount(expected) failed

Locator:  getByRole('navigation', { name: 'Legal' }).getByRole('link', { name: 'Terms and Conditions' })
Expected: 0
Received: 1
Timeout:  5000ms

Call log:
  - Expect "toHaveCount" with timeout 5000ms
  - waiting for getByRole('navigation', { name: 'Legal' }).getByRole('link', { name: 'Terms and Conditions' })
    13 × locator resolved to 1 element
       - unexpected value "1"

```

# Page snapshot

```yaml
- generic [ref=e3]:
  - complementary [ref=e4]:
    - generic [ref=e9]:
      - generic [ref=e10]:
        - img "Clin-Grow Welfare Group logo" [ref=e12]
        - generic [ref=e13]:
          - paragraph [ref=e14]: Clin-Grow
          - paragraph [ref=e15]: Welfare Group
      - generic [ref=e16]:
        - generic [ref=e17]:
          - paragraph [ref=e18]: Together we rise
          - heading "Clin-Grow Welfare Self-Service Portal" [level=1] [ref=e19]
          - paragraph [ref=e20]: Secure platform for member records, fund administration, and organizational oversight.
        - generic [ref=e22]:
          - generic [ref=e26]: Everything members need in one simple place
          - generic [ref=e30]: Easy tracking for savings, welfare, and loans
          - generic [ref=e34]: Clear records for every contribution and approval
      - generic [ref=e35]: © 2026 Clin-Grow Welfare Group
  - generic [ref=e38]:
    - generic [ref=e39]:
      - img "Clin-Grow Welfare Group logo" [ref=e41]
      - heading "Member Self Service Portal." [level=2] [ref=e43]
      - radiogroup "Sign in workspace" [ref=e46]:
        - generic [ref=e47] [cursor=pointer]:
          - radio "Member Portal" [checked] [ref=e48]
          - generic [ref=e52]: Member Portal
        - generic [ref=e53] [cursor=pointer]:
          - radio "Officials Portal" [ref=e54]
          - generic [ref=e57]: Officials Portal
      - generic [ref=e58]:
        - generic [ref=e59]:
          - generic [ref=e60]:
            - generic [ref=e62]: Email or phone
            - generic [ref=e63]:
              - generic:
                - img
              - textbox "your-email@example.com or 07…" [active] [ref=e64]
          - generic [ref=e65]:
            - generic [ref=e67]: Account Password
            - generic [ref=e68]:
              - generic:
                - img
              - textbox "Enter your password" [ref=e69]
              - button "Show password" [ref=e70]:
                - img [ref=e71]
          - generic [ref=e73]:
            - checkbox "Remember me" [ref=e74] [cursor=pointer]:
              - checkbox [ref=e75]
              - generic [ref=e77]: Remember me
            - link "Forgot password?" [ref=e78] [cursor=pointer]:
              - /url: /forgot-password
        - button "Sign in to Member Portal" [ref=e79]:
          - generic [ref=e80]:
            - img [ref=e81]
            - generic [ref=e84]: Sign in to Member Portal
            - img [ref=e85]
        - paragraph [ref=e87]:
          - text: Are you a New member?
          - link "Register Now" [ref=e88] [cursor=pointer]:
            - /url: /register
    - navigation "Legal" [ref=e89]:
      - link "Privacy Policy" [ref=e90] [cursor=pointer]:
        - /url: /privacy
      - link "Terms and Conditions" [ref=e91] [cursor=pointer]:
        - /url: /terms
    - paragraph [ref=e92]: © 2026 Clin-Grow Welfare Group.
```

# Test source

```ts
  1  | import fs from 'node:fs';
  2  | import { resolve } from 'node:path';
  3  | import { expect, test, type Page } from '@playwright/test';
  4  | 
  5  | test.beforeEach(async ({ page }) => {
  6  |   await page.route('**/api/auth/google/status', (route) => route.fulfill({ json: { enabled: false } }));
  7  | });
  8  | 
  9  | const pages = [
  10 |   { path: '/privacy', title: 'Privacy Policy' },
  11 |   { path: '/terms', title: 'Terms and Conditions' },
  12 | ];
  13 | 
  14 | async function hasSidewaysScroll(page: Page) {
  15 |   return page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
  16 | }
  17 | 
  18 | for (const { path, title } of pages) {
  19 |   test(`${path} opens without signing in, on desktop, tablet and phone`, async ({ page }) => {
  20 |     const errors: string[] = [];
  21 |     page.on('pageerror', (error) => errors.push(error.message));
  22 |     for (const viewport of [{ width: 1280, height: 800 }, { width: 768, height: 1024 }, { width: 320, height: 640 }]) {
  23 |       await page.setViewportSize(viewport);
  24 |       await page.goto(path, { waitUntil: 'domcontentloaded' });
  25 |       await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible();
  26 |       await expect(page).toHaveTitle(new RegExp(title));
  27 |       expect(await hasSidewaysScroll(page)).toBe(false);
  28 |     }
  29 |     expect(errors).toEqual([]);
  30 |   });
  31 | 
  32 |   test(`${path} contents links all point at a section`, async ({ page }) => {
  33 |     await page.goto(path, { waitUntil: 'domcontentloaded' });
  34 |     const broken = await page.locator('a[href*="#"]').evaluateAll((links) =>
  35 |       links
  36 |         .map((link) => new URL((link as HTMLAnchorElement).href))
  37 |         .filter((url) => url.pathname === location.pathname && !document.getElementById(url.hash.slice(1)))
  38 |         .map((url) => url.hash));
  39 |     expect(broken).toEqual([]);
  40 | 
  41 |     // The contents list stays in view while reading on a desktop.
  42 |     await page.locator('main section').nth(8).scrollIntoViewIfNeeded();
  43 |     await expect(page.getByRole('navigation', { name: 'On this page' })).toBeInViewport();
  44 |   });
  45 | }
  46 | 
  47 | test('sign-in and application pages link to the privacy policy', async ({ page }) => {
  48 |   for (const path of ['/login', '/register']) {
  49 |     await page.goto(path, { waitUntil: 'domcontentloaded' });
  50 |     const legal = page.getByRole('navigation', { name: 'Legal' });
  51 |     await expect(legal.getByRole('link', { name: 'Privacy Policy' })).toHaveAttribute('href', '/privacy');
> 52 |     await expect(legal.getByRole('link', { name: 'Terms and Conditions' })).toHaveCount(0);
     |                                                                             ^ Error: expect(locator).toHaveCount(expected) failed
  53 |   }
  54 | });
  55 | 
  56 | test('the account deletion link opens at its section', async ({ page }) => {
  57 |   await page.goto('/terms', { waitUntil: 'domcontentloaded' });
  58 |   await page.getByRole('link', { name: 'Deleting your account' }).click();
  59 |   await expect(page).toHaveURL(/\/privacy#delete-account$/);
  60 |   await expect(page.getByRole('heading', { name: /Deleting your account/ })).toBeInViewport();
  61 |   await page.goto('/login', { waitUntil: 'domcontentloaded' });
  62 |   await page.goto('/privacy#delete-account', { waitUntil: 'domcontentloaded' });
  63 |   await expect(page.getByRole('heading', { name: /Deleting your account/ })).toBeInViewport();
  64 | });
  65 | 
  66 | test('both pages show the date they took effect and how to reach the group', async ({ page }) => {
  67 |   for (const { path } of pages) {
  68 |     await page.goto(path, { waitUntil: 'domcontentloaded' });
  69 |     await expect(page.getByText('In force from 12 December 2026')).toBeVisible();
  70 |     await expect(page.getByText('This is a draft')).toHaveCount(0);
  71 |     await expect(page.locator('address a[href="mailto:support@clingrowwelfare.com"]')).toBeVisible();
  72 |     await expect(page.locator('address a[href="tel:0790193402"]')).toBeVisible();
  73 |   }
  74 | });
  75 | 
  76 | test('the mobile app holds the same wording', () => {
  77 |   const mobile = resolve('../mobile/lib/legalContent.ts');
  78 |   test.skip(!fs.existsSync(mobile), 'The mobile app is not checked out beside the portal.');
  79 |   const read = (file: string) => fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
  80 |   expect(read(mobile)).toBe(read('src/lib/legalContent.ts'));
  81 | });
  82 | 
```