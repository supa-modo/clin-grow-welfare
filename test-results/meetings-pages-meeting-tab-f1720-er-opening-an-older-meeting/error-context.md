# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: meetings-pages.spec.ts >> meeting table paginates on backend and retains list position after opening an older meeting
- Location: tests\recovery\meetings-pages.spec.ts:112:1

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
              - heading "MTG-051" [level=2] [ref=e73]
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
              - button "Actions for MTG-051" [ref=e97]:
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
  37  |     localStorage.setItem("clingrow_token", "isolated");
  38  |     localStorage.setItem("clingrow_user", JSON.stringify(user));
  39  |   }, user);
  40  |   await page.route("**/api/**", async (route: any) => {
  41  |     const request = route.request(),
  42  |       url = new URL(request.url()),
  43  |       path = url.pathname.replace(/^\/api/, "");
  44  |     let body: any = { data: [], unreadCount: 0 };
  45  |     if (request.method() !== "GET")
  46  |       writes.push({
  47  |         path,
  48  |         body: request.postData() ? request.postDataJSON() : null,
  49  |       });
  50  |     if (path === "/auth/me") body = { user };
  51  |     else if (path === "/meetings") {
  52  |       queries.push(url.searchParams);
  53  |       const size = Number(url.searchParams.get("pageSize")),
  54  |         current = Number(url.searchParams.get("page"));
  55  |       const filtered = meetings.filter(
  56  |         (m) =>
  57  |           (!url.searchParams.get("status") ||
  58  |             m.status === url.searchParams.get("status")) &&
  59  |           (!url.searchParams.get("search") ||
  60  |             m.meetingNumber.includes(url.searchParams.get("search")!)),
  61  |       );
  62  |       body = {
  63  |         data: filtered.slice((current - 1) * size, current * size),
  64  |         meta: {
  65  |           total: filtered.length,
  66  |           totalPages: Math.max(1, Math.ceil(filtered.length / size)),
  67  |         },
  68  |       };
  69  |     } else {
  70  |       const m = meetings.find((m) => m.id === path.split("/")[2]);
  71  |       if (path === "/meetings/missing") {
  72  |         await route.fulfill({
  73  |           status: 404,
  74  |           json: { error: "Meeting not found" },
  75  |         });
  76  |         return;
  77  |       }
  78  |       if (path.endsWith("/roster"))
  79  |         body = {
  80  |           meeting: m,
  81  |           members: [],
  82  |           settings: {},
  83  |           collectionsPaused: true,
  84  |           lendingClosed: true,
  85  |         };
  86  |       else if (path.endsWith("/pool"))
  87  |         body = {
  88  |           pool: {
  89  |             totalLoanablePool: 0,
  90  |             remainingAmount: 0,
  91  |             reservedAmount: 0,
  92  |             lendingClosed: true,
  93  |           },
  94  |         };
  95  |       else if (path.endsWith("/rollover-candidates")) body = { candidates: [] };
  96  |       else if (path.endsWith("/collections/readiness"))
  97  |         body = { readiness: { ready: true, rows: [] } };
  98  |       else if (path.endsWith("/unclaimed-carryover")) body = { amount: 0 };
  99  |       else if (m && path.endsWith("/cancel")) {
  100 |         m.status = "CANCELLED";
  101 |         body = { meeting: m };
  102 |       } else if (m && request.method() === "DELETE") {
  103 |         meetings.splice(meetings.indexOf(m), 1);
  104 |         body = { id: m.id };
  105 |       } else if (m) body = { meeting: m };
  106 |     }
  107 |     await route.fulfill({ json: body });
  108 |   });
  109 |   return { queries, writes };
  110 | }
  111 | 
  112 | test("meeting table paginates on backend and retains list position after opening an older meeting", async ({
  113 |   page,
  114 | }) => {
  115 |   const { queries, writes } = await setup(page);
  116 |   await page.goto("/officials/meetings");
  117 |   await expect(page.getByText("Showing 1 to 50 of 65")).toBeVisible();
  118 |   await expect(page.locator("tbody tr")).toHaveCount(50);
  119 |   await page.getByRole("button", { name: "Next page", exact: true }).click();
  120 |   await expect(page.getByText("Showing 51 to 65 of 65")).toBeVisible();
  121 |   expect(queries.at(-1)?.get("page")).toBe("2");
  122 |   await expect(page.locator('tbody tr').first().locator('td').first()).toHaveText('51.');
  123 |   await page.getByRole("button", { name: "Actions for MTG-051" }).click();
  124 |   await page.getByText("Start meeting", { exact: true }).click();
  125 |   await expect(page).toHaveURL(/\/officials\/meetings\/m51$/);
  126 |   await expect(page.getByRole("heading", { name: "MTG-051" })).toBeVisible();
  127 |   expect(writes).toEqual([]);
  128 |   await page.getByRole("button", { name: "Actions for MTG-051" }).click();
  129 |   await page.getByText("Meeting Details", { exact: true }).click();
  130 |   await expect(
  131 |     page.getByRole("dialog").getByText("Secretary", { exact: true }),
  132 |   ).toBeVisible();
  133 |   await page
  134 |     .getByRole("dialog")
  135 |     .getByRole("button", { name: "Close", exact: true })
  136 |     .click();
> 137 |   await page.getByRole("link", { name: "All meetings" }).click();
      |                                                          ^ Error: locator.click: Test timeout of 30000ms exceeded.
  138 |   await expect(page.getByText("Showing 51 to 65 of 65")).toBeVisible();
  139 |   await page
  140 |     .getByRole("combobox", { name: "Rows per page" })
  141 |     .selectOption("10");
  142 |   await expect(page.getByText("Showing 1 to 10 of 65")).toBeVisible();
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
```