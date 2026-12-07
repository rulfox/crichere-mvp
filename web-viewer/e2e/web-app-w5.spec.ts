import { expect, test, type Page } from "@playwright/test";

/**
 * W5: auction settings and co-organizers (docs/WEB-W5.md) against the mock backend
 * (`e2e/mock-w5.mjs`). Serial: leagues are shared in-memory state, reset before each test.
 */
test.describe.configure({ mode: "serial" });

const MOCK = "http://localhost:4310";
const ORGANIZER = "9876500050";
const CO = "9876500051";

async function signIn(page: Page, phone: string) {
  await page.context().clearCookies();
  await page.goto("/sign-in");
  await page.getByPlaceholder("10-digit mobile number").fill(phone);
  await page.getByRole("checkbox").click();
  await page.getByRole("button", { name: "Send code" }).click();
  await page.getByLabel("6-digit code").fill("123456");
  await page.getByRole("button", { name: "Verify" }).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/sign-in"));
}

async function noSidewaysScroll(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
}

const stored = async (page: Page, id: string) => (await page.request.get(`${MOCK}/__mock/w5-league?id=${id}`)).json();

test.beforeEach(async ({ request }) => {
  await request.post(`${MOCK}/__mock/w5-reset`);
});

const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** The D30 picker (app J10/J11): month arrows to the month, the day, Next, then type the hour and minute. */
async function pickTime(
  page: Page,
  t: { y: number; m: number; d: number; hour: string; minute: string; pm: boolean; checkPast?: boolean; fresh?: boolean },
) {
  await page.getByRole("button", { name: /^Auction date & time/ }).click();
  const date = page.getByRole("dialog", { name: "Auction date" });
  await expect(date).toBeVisible();
  const want = `${MONTH_NAMES[t.m]} ${t.y}`;
  for (let i = 0; i < 60; i++) {
    const [name, year] = ((await date.locator(".mon .m").textContent()) ?? "").split(" ");
    const at = Number(year) * 12 + MONTH_NAMES.indexOf(name);
    if (at === t.y * 12 + t.m) break;
    await date.getByRole("button", { name: at < t.y * 12 + t.m ? "Next month" : "Previous month" }).click();
  }
  if (t.checkPast && t.d > 1) await expect(date.getByRole("button", { name: `${t.d - 1} ${want}`, exact: true })).toBeDisabled();
  // J13: nothing picked yet: "Pick a date", Next disabled.
  if (t.fresh) {
    await expect(date.getByText("Pick a date")).toBeVisible();
    await expect(date.getByRole("button", { name: "Next", exact: true })).toBeDisabled();
  }
  await date.getByRole("button", { name: `${t.d} ${want}`, exact: true }).click();
  await date.getByRole("button", { name: "Next", exact: true }).click();
  const time = page.getByRole("dialog", { name: /^Auction time · / });
  await expect(time).toBeVisible();
  await time.getByRole("button", { name: /^Hour/ }).press(t.hour.length === 1 ? t.hour : t.hour[0]);
  if (t.hour.length === 2) await time.getByRole("button", { name: /^Hour/ }).press(t.hour[1]);
  await time.getByRole("radio", { name: t.pm ? "PM" : "AM" }).click();
  await time.getByRole("button", { name: /^Minute/ }).press(t.minute[0]);
  await time.getByRole("button", { name: /^Minute/ }).press(t.minute[1]);
  await time.getByRole("button", { name: "OK" }).click();
  await expect(time).toHaveCount(0);
}

test("organizer menu opens auction settings and co-organizers", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await signIn(page, ORGANIZER);
  await page.goto("/leagues/w5-set");
  await expect(page.getByRole("link", { name: "Auction settings" })).toHaveAttribute("href", "/leagues/w5-set/auction-settings");
  await expect(page.getByRole("link", { name: "Manage co-organizers" })).toHaveAttribute("href", "/leagues/w5-set/co-organizers");
});

test("settings on desktop: pre-filled, ranges preview, a row mistake with Try chips, save", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 1000 });
  await signIn(page, ORGANIZER);
  await page.goto("/leagues/w5-set/auction-settings");
  await expect(page.getByRole("heading", { name: "Auction settings", level: 1 })).toBeVisible();
  await expect(page.getByLabel("Min players")).toHaveValue("11");
  await expect(page.getByLabel("Budget per franchise (₹)")).toHaveValue("1,00,000");
  await expect(page.getByRole("radio", { name: "Changes with price" })).toHaveAttribute("aria-checked", "true");
  await expect(page.getByText("SUMMARY")).toBeVisible();
  await expect(page.getByText("Players per franchise")).toBeVisible();
  await expect(page.getByText("11–14")).toBeVisible();
  await expect(page.getByText("+500", { exact: true })).toBeVisible();
  await expect(page.getByText("+2,500", { exact: true })).toBeVisible();
  await expect(page.getByText("Optional. Uses your phone’s time zone.")).toBeVisible();
  await noSidewaysScroll(page);

  const step = page.getByLabel("Range from ₹10,000 adds");
  await step.fill("1200");
  await expect(page.getByText("Adding ₹1,200 each time won’t land exactly on ₹25,000.")).toBeVisible();
  await expect(page.getByText("Fix the highlighted rows to see how bids will go.")).toBeVisible();
  const save = page.getByRole("button", { name: "Save", exact: true });
  await expect(save).toBeDisabled();
  await page.getByRole("button", { name: "₹1,250" }).click();
  await expect(step).toHaveValue("1,250");
  await expect(save).toBeEnabled();

  // Squad note follows the typed max.
  await page.getByLabel("Max players").fill("13");
  await expect(page.getByText("8 franchises with up to 13 players each need 104 players, but the league is set for 96. Some squads may not fill.")).toBeVisible();

  await page.getByRole("button", { name: "+ Add another price range" }).click();
  await expect(page.getByLabel("Range from ₹25,000 ends at")).toBeVisible();
  await page.getByRole("button", { name: "Remove range from ₹25,000" }).click();

  await save.click();
  await expect(page.getByText("Auction settings saved")).toBeVisible();
  const saved = await stored(page, "w5-set");
  expect(saved.auctionSquadMax).toBe(13);
  expect(saved.auctionBidRanges).toEqual([{ upTo: 10000, step: 500 }, { upTo: 25000, step: 1250 }]);
});

test("settings on a phone: same amount, required fields, time cleared with Undo, failed save", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signIn(page, ORGANIZER);
  await page.goto("/leagues/w5-blank/auction-settings");
  await expect(page.getByRole("heading", { name: "Auction Settings", level: 1 })).toBeVisible();
  await expect(page.getByRole("radio", { name: "Same amount always" })).toHaveAttribute("aria-checked", "true");
  await expect(page.getByText("Enter a starting price and an amount to see how bids will go.")).toBeVisible();
  await noSidewaysScroll(page);

  const save = page.getByRole("button", { name: "Save", exact: true });
  await save.click();
  await expect(page.getByText("Required")).toHaveCount(5);
  await page.getByLabel("Min players").fill("11");
  await page.getByLabel("Max players").fill("9");
  await expect(page.getByText("Can't be less than the min")).toBeVisible();
  await page.getByLabel("Max players").fill("14");
  await page.getByLabel("Budget per franchise (₹)").fill("999");
  await page.getByLabel("Starting price (₹)").fill("1000");
  await page.getByLabel("Each bid adds (₹)").fill("500");
  await expect(page.getByText(/^1,000 → 1,500 → 2,000/)).toBeVisible();

  await pickTime(page, { y: 2030, m: 0, d: 9, hour: "6", minute: "00", pm: true, fresh: true });
  await expect(page.locator(".datef").getByText("Wed, 9 Jan · 6:00 pm")).toBeVisible();
  await page.getByRole("button", { name: "Clear auction time" }).click();
  await expect(page.getByText("Auction time cleared")).toBeVisible();
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.locator(".datef").getByText("Wed, 9 Jan · 6:00 pm")).toBeVisible();
  // Past days can't be picked (J10); today at 12:00 am is already over.
  const now = new Date();
  await pickTime(page, { y: now.getFullYear(), m: now.getMonth(), d: now.getDate(), hour: "12", minute: "00", pm: false, checkPast: true });
  await expect(page.getByText("Pick a time later than now.")).toBeVisible();
  await expect(save).toBeDisabled();
  await pickTime(page, { y: 2030, m: 0, d: 9, hour: "6", minute: "00", pm: true });

  await save.click();
  await expect(page.getByText("Couldn’t save auction settings")).toBeVisible();
  await expect(page.getByText("Please try again.")).toBeVisible();
  await page.getByLabel("Budget per franchise (₹)").fill("100000");
  await expect(page.getByText("Couldn’t save auction settings")).toHaveCount(0);
  await save.click();
  await expect(page.getByText("Auction settings saved")).toBeVisible();
  const saved = await stored(page, "w5-blank");
  expect(saved).toMatchObject({ auctionBasePrice: 1000, auctionPurse: 100000, auctionSquadMin: 11, auctionSquadMax: 14, auctionBidIncrement: 500, auctionBidRanges: [] });
  expect(saved.auctionScheduledAt).toBe(new Date("2030-01-09T18:00").toISOString());
});

test("settings are locked once the auction started", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signIn(page, ORGANIZER);
  await page.goto("/leagues/w5-started/auction-settings");
  await expect(page.getByText("The auction has started. These settings can’t be changed now.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Save", exact: true })).toHaveCount(0);
  await expect(page.getByLabel("Min players")).toBeDisabled();
  await expect(page.getByRole("button", { name: "+ Add another price range" })).toHaveCount(0);
});

test("co-organizers: lookup errors, grant after confirm, revoke after confirm", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signIn(page, ORGANIZER);
  await page.goto("/leagues/w5-set/co-organizers");
  await expect(page.getByRole("heading", { name: "Manage Co-Organizers", level: 1 })).toBeVisible();
  await expect(page.getByText("A co-organizer can do everything you can do for this league.")).toBeVisible();
  await expect(page.getByText("Anil Kumar")).toBeVisible();
  await noSidewaysScroll(page);

  const phone = page.getByLabel("Phone number");
  const look = page.getByRole("button", { name: "Look up" });
  await phone.fill("12345");
  await look.click();
  await expect(page.getByText("Enter a valid 10-digit mobile number.")).toBeVisible();
  await phone.fill("9847011111");
  await look.click();
  await expect(page.getByText("No user found with that phone number.")).toBeVisible();
  await phone.fill("9847000000");
  await look.click();
  await expect(page.getByText("Too many lookups. Try again in a few minutes.")).toBeVisible();
  await phone.fill("+91 98470 12345");
  await expect(phone).toHaveValue("98470 12345");
  await look.click();
  await expect(page.getByText("Found: Meera Joseph")).toBeVisible();
  await page.getByRole("button", { name: "Grant", exact: true }).click();
  const grant = page.getByRole("dialog", { name: "Grant co-organizer access?" });
  await expect(grant.getByText("Meera Joseph will be able to do everything you can do for Kochi Premier League.")).toBeVisible();
  await grant.getByRole("button", { name: "Grant" }).click();
  await expect(page.getByText("Meera Joseph")).toBeVisible();
  await expect(phone).toHaveValue("");

  await page.getByRole("button", { name: "Revoke Anil Kumar" }).click();
  const revoke = page.getByRole("dialog", { name: "Revoke Anil Kumar?" });
  await expect(revoke.getByText("They'll lose co-organizer access to this league right away.")).toBeVisible();
  await revoke.getByRole("button", { name: "Revoke" }).click();
  await expect(page.getByText("Anil Kumar")).toHaveCount(0);
  expect((await stored(page, "w5-set")).coOrganizers.map((c: { name: string }) => c.name)).toEqual(["Meera Joseph"]);
});

test("co-organizers: a failed grant; a co-organizer removing themselves leaves the page", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await signIn(page, CO);
  await page.request.post(`${MOCK}/__mock/w5-grant-fail`);
  await page.goto("/leagues/w5-set/co-organizers");
  await expect(page.getByRole("heading", { name: "Manage co-organizers", level: 1 })).toBeVisible();
  await page.getByLabel("Phone number").fill("9847012345");
  await page.getByRole("button", { name: "Look up" }).click();
  await page.getByRole("button", { name: "Grant", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Grant" }).click();
  await expect(page.getByText("Couldn't grant access. Check your connection and try again.")).toBeVisible();

  await expect(page.getByText("(you)")).toBeVisible();
  await page.getByRole("button", { name: "Revoke Anil Kumar" }).click();
  const self = page.getByRole("dialog", { name: "Remove your own access?" });
  await expect(self.getByText(/You'll stop being a co-organizer of Kochi Premier League right away/)).toBeVisible();
  await self.getByRole("button", { name: "Remove me" }).click();
  await expect(page).toHaveURL(/\/leagues\/w5-set$/);
});

test("date-time picker (D30): keyboard days, Back keeps the date, the dial picks hour then minutes, Esc closes", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await signIn(page, ORGANIZER);
  await page.goto("/leagues/w5-blank/auction-settings");
  await page.getByRole("button", { name: /^Auction date & time/ }).click();
  const date = page.getByRole("dialog", { name: "Auction date" });
  await expect(date.getByRole("button", { name: "Previous month" })).toBeDisabled();
  await date.getByRole("button", { name: "Next month" }).click();
  await date.locator(".d:not(:disabled)").first().click();
  const picked = (await date.locator(".hl").textContent()) ?? "";
  await date.locator(".d.sel").press("ArrowRight");
  await expect(date.locator(".hl")).not.toHaveText(picked);
  const moved = (await date.locator(".hl").textContent()) ?? "";
  await date.getByRole("button", { name: "Next", exact: true }).click();
  const time = page.getByRole("dialog", { name: /^Auction time · / });
  await time.getByRole("button", { name: "Back" }).click();
  await expect(date.locator(".hl")).toHaveText(moved);
  await date.getByRole("button", { name: "Next", exact: true }).click();
  // Default 7:00 pm (app J11); click the dial's 3, then the minutes' 30 (straight down).
  await expect(time.getByRole("button", { name: /^Hour/ })).toHaveText("07");
  const dial = time.locator(".dial");
  const box = (await dial.boundingBox())!;
  await page.mouse.click(box.x + box.width / 2 + 100, box.y + box.height / 2);
  await expect(time.getByRole("button", { name: /^Hour/ })).toHaveText("03");
  await expect(time.getByRole("button", { name: /^Minute/ })).toHaveClass(/on/);
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2 + 100);
  await expect(time.getByRole("button", { name: /^Minute/ })).toHaveText("30");
  await expect(time.getByRole("radio", { name: "PM" })).toHaveAttribute("aria-checked", "true");
  await page.keyboard.press("Escape");
  await expect(time).toHaveCount(0);
  await expect(page.locator(".datef .ph")).toHaveText("Auction date & time");
});

test("settings in another time zone: the scheduled time is the browser's and the page hydrates cleanly (React #418)", async ({ browser }) => {
  // The server formats in its own zone; a browser elsewhere must not get a hydration mismatch (seen on production).
  const ctx = await browser.newContext({ timezoneId: "America/New_York", viewport: { width: 1280, height: 900 } });
  const page = await ctx.newPage();
  const errors: string[] = [];
  page.on("console", (m) => m.type() === "error" && /hydrat|did not match|#418/i.test(m.text()) && errors.push(m.text().slice(0, 200)));
  page.on("pageerror", (e) => /hydrat|#418/i.test(e.message) && errors.push(e.message.slice(0, 200)));
  await signIn(page, ORGANIZER);
  await page.goto("/leagues/w5-set/auction-settings");
  // 2027-01-09T12:30Z is 7:30 am in New York.
  await expect(page.locator(".datef .v")).toHaveText("Sat, 9 Jan · 7:30 am");
  await expect(page.getByText("GMT-05:00")).toBeVisible();
  expect(errors).toEqual([]);
  await ctx.close();
});
