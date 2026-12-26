# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: meetings-pages.spec.ts >> meeting rows open details with click or keyboard without hijacking row menus
- Location: tests\recovery\meetings-pages.spec.ts:237:1

# Error details

```
Test timeout of 30000ms exceeded.
```

```
Error: locator.click: Test timeout of 30000ms exceeded.
Call log:
  - waiting for getByRole('link', { name: 'All meetings' })

```

# Page snapshot

```yaml
- generic [ref=e3]:
  - complementary [ref=e4]:
    - generic [ref=e7]: Officials Portal
    - navigation [ref=e8]:
      - paragraph [ref=e9]: Members & meetings
      - link "Meetings" [ref=e10] [cursor=pointer]:
        - /url: /officials/meetings
        - img [ref=e12]
        - generic [ref=e15]: Meetings
      - paragraph [ref=e16]: Constitution
      - link "Constitution" [ref=e17] [cursor=pointer]:
        - /url: /officials/constitution
        - img [ref=e19]
        - generic [ref=e22]: Constitution
      - link "Constitution review" [ref=e23] [cursor=pointer]:
        - /url: /officials/constitution-recommendations
        - img [ref=e25]
        - generic [ref=e28]: Constitution review
    - button "Collapse sidebar" [ref=e30]:
      - generic [ref=e31]: Collapse
      - img [ref=e32]
  - generic [ref=e34]:
    - banner [ref=e35]:
      - generic [ref=e36]:
        - button "Toggle menu" [ref=e37]:
          - img [ref=e38]
        - paragraph [ref=e40]:
          - text: Welfare Officials workspace
          - generic [ref=e43]: Secretary
      - generic [ref=e44]:
        - button "Notifications" [ref=e46]:
          - img [ref=e47]
        - button "Secretary Secretary Authenticated session" [ref=e51]:
          - generic "Secretary" [ref=e52]:
            - img [ref=e53]
          - generic [ref=e56]:
            - generic [ref=e57]: Secretary
            - generic [ref=e58]: Authenticated session
          - img [ref=e59]
    - main [ref=e61]:
      - generic [ref=e63]:
        - generic [ref=e65]:
          - generic [ref=e66]:
            - img [ref=e67]
            - paragraph [ref=e69]:
              - strong [ref=e70]: Lending closed for AGM recovery.
              - text: Collect fines and loan repayments, record AOB, and close the meeting. Receipts remain in the welfare's cash balance.
          - generic [ref=e71]:
            - generic [ref=e72]:
              - heading "MTG-001" [level=2] [ref=e73]
              - generic [ref=e75]:
                - generic [ref=e76]:
                  - img [ref=e77]
                  - generic [ref=e79]: Notice Sent
                - generic [ref=e80]: Ordinary
                - generic [ref=e82]:
                  - img [ref=e83]
                  - text: Thu, 05 Nov 2026 · 15:00
                - generic [ref=e85]:
                  - img [ref=e86]
                  - text: CREATES Meeting Room
            - generic [ref=e89]:
              - button "Refresh" [ref=e90]:
                - img [ref=e91]
              - button "Actions for MTG-001" [ref=e97]:
                - img [ref=e98]
              - button "Start meeting" [ref=e100]:
                - img [ref=e101]
                - text: Start meeting
          - tablist "Meeting workflow" [ref=e103]:
            - tab "Attendance" [selected] [ref=e104]:
              - generic [ref=e105]:
                - img [ref=e107]
                - generic [ref=e112]: Attendance
            - tab "Fines" [disabled] [ref=e113]:
              - generic [ref=e114]:
                - img [ref=e116]
                - generic [ref=e118]: Fines
            - tab "Collections (paused)" [disabled] [ref=e119]:
              - generic [ref=e120]:
                - img [ref=e122]
                - generic [ref=e124]: Collections (paused)
            - tab "Repayments" [disabled] [ref=e125]:
              - generic [ref=e126]:
                - img [ref=e128]
                - generic [ref=e132]: Repayments
            - tab "Summary" [disabled] [ref=e133]:
              - generic [ref=e134]:
                - img [ref=e136]
                - generic [ref=e139]: Summary
            - tab "Close" [disabled] [ref=e140]:
              - generic [ref=e141]:
                - img [ref=e143]
                - generic [ref=e146]: Close
        - generic [ref=e148]:
          - generic [ref=e150]:
            - paragraph [ref=e151]: Confirm attendance and apologies
            - paragraph [ref=e153]: Start the meeting before recording attendance.
          - generic [ref=e154]:
            - generic [ref=e157]:
              - generic [ref=e158]:
                - img
                - textbox "Search list" [ref=e159]:
                  - /placeholder: Search member name or number
              - generic [ref=e162]:
                - button "All rows" [ref=e163]:
                  - generic [ref=e164]: All rows
                - generic:
                  - img
                - combobox [ref=e165]
            - table [ref=e167]:
              - rowgroup [ref=e168]:
                - row "# Member Apology Status Fine preview Actions" [ref=e169]:
                  - columnheader [ref=e170]:
                    - checkbox [ref=e171] [cursor=pointer]:
                      - checkbox [ref=e172]
                  - columnheader "#" [ref=e174]:
                    - generic [ref=e175]: "#"
                  - columnheader "Member" [ref=e176]:
                    - generic [ref=e177]: Member
                  - columnheader "Apology" [ref=e178]:
                    - generic [ref=e179]: Apology
                  - columnheader "Status" [ref=e180]:
                    - generic [ref=e181]: Status
                  - columnheader "Fine preview" [ref=e182]:
                    - generic [ref=e183]: Fine preview
                  - columnheader "Actions" [ref=e184]
              - rowgroup [ref=e185]:
                - row "No members Active members will appear here once the roster loads." [ref=e186]:
                  - cell "No members Active members will appear here once the roster loads." [ref=e187]:
                    - generic [ref=e188]:
                      - img [ref=e190]
                      - generic [ref=e193]:
                        - heading "No members" [level=3] [ref=e194]
                        - paragraph [ref=e195]: Active members will appear here once the roster loads.
            - status [ref=e197]: Showing 0 to 0 of 0
        - generic [ref=e198]:
          - button "Previous" [disabled] [ref=e199]:
            - img [ref=e200]
            - text: Previous
          - generic [ref=e202]:
            - paragraph [ref=e203]: Start the meeting before continuing.
            - 'button "Next: fines" [disabled] [ref=e204]':
              - img [ref=e205]
              - text: "Next: fines"
```

# Test source

```ts
  143 |   await page.screenshot({
  144 |     path: "../outputs/meetings-list-20261009.png",
  145 |     fullPage: true,
  146 |   });
  147 |   await page.setViewportSize({ width: 390, height: 844 });
  148 |   await expect(page.locator("aside")).toHaveCSS("position", "fixed");
  149 |   await expect.poll(() => page.locator("main").evaluate(el => el.getBoundingClientRect().left)).toBeLessThan(20);
  150 |   await page.screenshot({
  151 |     path: "../outputs/meetings-mobile-20261009.png",
  152 |     fullPage: true,
  153 |   });
  154 |   await page.getByRole("textbox", { name: "Search meetings" }).fill("MTG-065");
  155 |   await expect(page.getByText("Showing 1 to 1 of 1")).toBeVisible();
  156 |   expect(queries.at(-1)?.get("search")).toBe("MTG-065");
  157 | });
  158 | 
  159 | test("unstarted actions require confirmation and cancelled details have no operational controls", async ({
  160 |   page,
  161 | }) => {
  162 |   const { writes } = await setup(page);
  163 |   await page.goto("/officials/meetings");
  164 |   await page.getByRole("button", { name: "Actions for MTG-001" }).click();
  165 |   await page.getByText("Cancel meeting", { exact: true }).click();
  166 |   const modal = page.getByRole("dialog");
  167 |   await expect(
  168 |     modal.getByRole("button", { name: "Cancel meeting" }),
  169 |   ).toBeDisabled();
  170 |   await modal.getByRole("textbox").fill("Meeting will not take place");
  171 |   await modal.getByRole("button", { name: "Cancel meeting" }).click();
  172 |   await expect
  173 |     .poll(() => writes.at(-1))
  174 |     .toEqual({
  175 |       path: "/meetings/m1/cancel",
  176 |       body: { reason: "Meeting will not take place" },
  177 |     });
  178 |   await expect(
  179 |     page.locator("tbody tr").first().getByText("Cancelled", { exact: true }),
  180 |   ).toBeVisible();
  181 |   await page.getByRole("button", { name: "Actions for MTG-001" }).click();
  182 |   await expect(
  183 |     page.getByText("Reschedule meeting", { exact: true }),
  184 |   ).toHaveCount(0);
  185 |   await page.getByText("View details", { exact: true }).click();
  186 |   await expect(
  187 |     page.getByText("This meeting was cancelled. Its record has been retained."),
  188 |   ).toBeVisible();
  189 |   await expect(
  190 |     page.getByRole("button", { name: "Start meeting", exact: true }),
  191 |   ).toHaveCount(0);
  192 |   await expect(page.getByRole("tab")).toHaveCount(0);
  193 | });
  194 | 
  195 | test("direct meeting links do not load a list or substitute a missing meeting", async ({
  196 |   page,
  197 | }) => {
  198 |   const { queries } = await setup(page, false, true);
  199 |   await page.goto("/dashboard/meetings/m61");
  200 |   await expect(page.getByRole("heading", { name: "MTG-061" })).toBeVisible();
  201 |   expect(queries).toHaveLength(0);
  202 |   await page.screenshot({
  203 |     path: "../outputs/meeting-control-room-20261009.png",
  204 |     fullPage: true,
  205 |   });
  206 |   await page.goto("/dashboard/meetings/missing");
  207 |   await expect(
  208 |     page.getByText("Meeting not found", { exact: true }),
  209 |   ).toBeVisible();
  210 |   await expect(
  211 |     page.getByRole("button", { name: "Start meeting", exact: true }),
  212 |   ).toHaveCount(0);
  213 |   expect(queries).toHaveLength(0);
  214 | });
  215 | 
  216 | test("read-only officials only receive view action and status filter is sent to backend", async ({
  217 |   page,
  218 | }) => {
  219 |   const { queries } = await setup(page, true);
  220 |   await page.goto("/officials/meetings");
  221 |   await expect(
  222 |     page.getByRole("button", { name: "Schedule meeting", exact: true }),
  223 |   ).toHaveCount(0);
  224 |   await page
  225 |     .getByRole("combobox", { name: "Meeting status" })
  226 |     .selectOption("COLLECTIONS_OPEN");
  227 |   await expect(page.getByText("Showing 1 to 1 of 1")).toBeVisible();
  228 |   expect(queries.at(-1)?.get("status")).toBe("COLLECTIONS_OPEN");
  229 |   await page.getByRole("button", { name: "Actions for MTG-002" }).click();
  230 |   await expect(page.getByText("View details", { exact: true })).toBeVisible();
  231 |   await expect(page.getByText("Delete meeting", { exact: true })).toHaveCount(
  232 |     0,
  233 |   );
  234 | });
  235 | 
  236 | 
  237 | test('meeting rows open details with click or keyboard without hijacking row menus', async ({ page }) => {
  238 |   await setup(page);
  239 |   await page.goto('/officials/meetings');
  240 |   await expect(page.locator('tbody tr').first().locator('td').first()).toHaveText('1.');
  241 |   await page.locator('tbody tr').first().getByText('CREATES Meeting Room', { exact: true }).click();
  242 |   await expect(page).toHaveURL(/meetings\/m1$/);
> 243 |   await page.getByRole('link', { name: 'All meetings' }).click();
      |                                                          ^ Error: locator.click: Test timeout of 30000ms exceeded.
  244 |   await page.locator('tbody tr').nth(2).focus();
  245 |   await page.locator('tbody tr').nth(2).press('Enter');
  246 |   await expect(page).toHaveURL(/meetings\/m3$/);
  247 | });
  248 | 
  249 | test('schedule modal submits online access and rich formatted agenda', async ({ page }) => {
  250 |   const { writes } = await setup(page);
  251 |   await page.goto('/officials/meetings');
  252 |   await page.getByRole('button', { name: 'Schedule New meeting', exact: true }).click();
  253 |   const modal = page.getByRole('dialog');
  254 |   await modal.getByLabel('Date and time (Nairobi)').fill('2026-11-05T17:45');
  255 |   await modal.getByRole('textbox', { name: 'Virtual meeting link (optional)' }).fill('https://meet.example.test/welfare');
  256 |   const agenda = modal.getByRole('textbox', { name: 'Agenda', exact: true });
  257 |   await agenda.fill('Review repayments and contributions');
  258 |   await agenda.press('ControlOrMeta+a');
  259 |   await modal.getByRole('button', { name: 'Bold', exact: true }).click();
  260 |   await expect(agenda.locator('strong')).toHaveText('Review repayments and contributions');
  261 |   await page.screenshot({ path: '../outputs/meeting-schedule-20261009.png', fullPage: true });
  262 |   await modal.getByRole('button', { name: 'Schedule and notify', exact: true }).click();
  263 |   await expect.poll(() => writes.find(w => w.path === '/meetings')?.body).toMatchObject({ virtualLink: 'https://meet.example.test/welfare', meetingDate: '2026-11-05T14:45:00.000Z', agenda: '<p><strong>Review repayments and contributions</strong></p>' });
  264 |   await expect(modal).toHaveCount(0);
  265 | });
  266 | 
```