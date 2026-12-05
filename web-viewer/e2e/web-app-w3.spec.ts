import { expect, test, type Page } from "@playwright/test";
import path from "node:path";

/**
 * W3: league detail, join, claim (docs/WEB-W3.md) against the mock backend (`e2e/mock-w3.mjs`).
 * Serial: the leagues, follows and blocks are shared in-memory state, reset before each test.
 */
test.describe.configure({ mode: "serial" });

const MOCK = "http://localhost:4310";
const IMAGE = path.join(__dirname, "..", "public", "crichere-icon.png");
const ORGANIZER = "9876500030";
const MEMBER = "9876500031";
const VISITOR = "9876500032";

async function signIn(page: Page, phone: string, start = "/sign-in") {
  await page.goto(start);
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

test.beforeEach(async ({ request }) => {
  await request.post(`${MOCK}/__mock/w3-reset`);
  await request.post(`${MOCK}/__mock/s3-fail?on=0&prefix=leagues/w3-`);
});

test("signed out: public detail without player names; Join asks for sign in and comes back", async ({ page }) => {
  await page.setViewportSize({ width: 834, height: 1100 });
  const response = await page.goto("/leagues/w3-kpl");
  expect(response?.headers()["cache-control"]).toContain("no-store");
  await expect(page.getByRole("heading", { name: "Kochi Premier League", level: 1 })).toBeVisible();
  await expect(page.getByText("Starts 12 Jan 2027 · T20 · Announced")).toBeVisible();
  await expect(page.getByText("Franchises: 8 · Players: 96")).toBeVisible();
  await expect(page.getByText("Franchise ₹5,000 · Player ₹500")).toBeVisible();
  await expect(page.getByRole("link", { name: "Sign in" })).toBeVisible();
  await expect(page.getByText("You'll sign in with your phone number first.")).toBeVisible();
  await expect(page.getByText("Owner: Anil Kumar")).toBeVisible();
  await expect(page.getByText("Player names and photos show after you sign in.")).toBeVisible();
  // D19: no player names anywhere in the page, the RSC payload included.
  const html = await (await page.request.get("/leagues/w3-kpl")).text();
  expect(html).not.toContain("Sanju Krishnan");
  expect(html).not.toContain("Arjun Menon");
  await expect(page.getByRole("button", { name: /More for/ })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Watch the auction" })).toHaveAttribute("href", "/leagues/w3-kpl/auction");
  await noSidewaysScroll(page);

  await page.getByRole("link", { name: "Join as Player" }).click();
  await expect(page).toHaveURL(/\/sign-in\?next=%2Fleagues%2Fw3-kpl%2Fjoin$/);
  await page.getByPlaceholder("10-digit mobile number").fill(VISITOR);
  await page.getByRole("checkbox").click();
  await page.getByRole("button", { name: "Send code" }).click();
  await page.getByLabel("6-digit code").fill("123456");
  await page.getByRole("button", { name: "Verify" }).click();
  await expect(page).toHaveURL(/\/leagues\/w3-kpl\/join$/);
  await expect(page.getByRole("heading", { name: "Join as player" }).first()).toBeVisible();
});

test("visitor joins a paid league: UPI link, screenshot checklist, attach, Join → registered", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signIn(page, VISITOR);
  await page.goto("/leagues/w3-kpl");
  // Phone: no bottom tab bar on a pushed screen; rosters show names when signed in.
  await expect(page.locator(".navbar")).toHaveCount(0);
  await expect(page.getByText("Arjun Menon")).toBeVisible();
  await expect(page.getByText("Owner: Rahul Varghese")).toBeVisible();
  await noSidewaysScroll(page);
  await page.getByRole("link", { name: "Join as Player" }).click();

  await expect(page).toHaveURL(/\/leagues\/w3-kpl\/join$/);
  await expect(page.getByText("Player fee: ₹500")).toBeVisible();
  const pay = page.getByRole("link", { name: "Pay via UPI" });
  const href = (await pay.getAttribute("href"))!;
  const params = new URL(href.replace("upi://pay", "https://x/pay")).searchParams;
  expect(href.startsWith("upi://pay?")).toBe(true);
  expect(Object.fromEntries(params)).toEqual({
    pa: "kplkochi@okaxis",
    pn: "Kochi Premier League",
    am: "500",
    tn: "Player fee for Kochi Premier League",
    cu: "INR",
  });
  await expect(page.getByText("Role: All-rounder · Right-hand · Right-arm medium")).toBeVisible();
  await expect(page.getByText(/that's between you and the organizer directly/)).toBeVisible();
  const join = page.getByRole("button", { name: "Join", exact: true });
  await expect(join).toBeDisabled();

  await page.locator("input[type=file]").first().setInputFiles(IMAGE);
  await expect(page.getByText("Tick what you can see in the screenshot")).toBeVisible();
  const use = page.getByRole("button", { name: "Use this" });
  await expect(use).toBeDisabled();
  await page.getByText("Amount", { exact: true }).click();
  await page.getByText("UPI ID", { exact: true }).click();
  await expect(use).toBeDisabled();
  await page.getByText("Reference / UTR no.").click();
  await use.click();
  await expect(page.getByText("Attached")).toBeVisible();
  await expect(join).toBeEnabled();
  await noSidewaysScroll(page);
  await join.click();

  await expect(page).toHaveURL(/\/leagues\/w3-kpl$/);
  await expect(page.getByText("You're registered")).toBeVisible();
  await expect(page.getByText(/^Paid ₹500 · proof sent \d+ \w{3}$/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Request to leave" })).toBeVisible();
});

test("upload failure offers Retry; desktop shows the UPI QR and copies the UPI ID", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.setViewportSize({ width: 1280, height: 900 });
  await signIn(page, VISITOR);
  await page.goto("/leagues/w3-kpl/join");
  await expect(page.getByRole("link", { name: "Kochi Premier League" })).toBeVisible();
  const qr = page.getByRole("img", { name: "UPI QR code for kplkochi@okaxis" });
  await expect(qr).toBeVisible();
  expect(await qr.getAttribute("data-upi-link")).toContain("pa=kplkochi%40okaxis");
  await expect(page.getByText("Choose screenshot or drop it here")).toBeVisible();
  await page.getByRole("button", { name: "Copy UPI ID" }).click();
  await expect(page.getByText("UPI ID copied")).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("kplkochi@okaxis");

  await page.request.post(`${MOCK}/__mock/s3-fail?on=1&prefix=leagues/w3-`);
  await page.locator("input[type=file]").first().setInputFiles(IMAGE);
  for (const item of ["Amount", "UPI ID", "Reference / UTR no."]) await page.getByText(item, { exact: true }).click();
  await page.getByRole("button", { name: "Use this" }).click();
  await expect(page.getByText("Upload failed")).toBeVisible();
  await page.request.post(`${MOCK}/__mock/s3-fail?on=0&prefix=leagues/w3-`);
  await page.getByRole("button", { name: "Retry" }).click();
  await expect(page.getByText("Attached")).toBeVisible();
  await noSidewaysScroll(page);
});

test("free league joins straight away; no UPI ID shows the pay-directly notice", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signIn(page, VISITOR);
  await page.goto("/leagues/w3-noupi/join");
  await expect(page.getByText("The organizer hasn't added a UPI ID yet.")).toBeVisible();
  await expect(page.getByRole("link", { name: "Pay via UPI" })).toHaveCount(0);

  await page.goto("/leagues/w3-free/join");
  await expect(page.getByText("No entry fee")).toBeVisible();
  await page.getByRole("button", { name: "Join", exact: true }).click();
  await expect(page).toHaveURL(/\/leagues\/w3-free$/);
  await expect(page.getByText("Joined", { exact: false })).toBeVisible();
});

test("claim: name required, logo crop and upload, rate limit message, then success", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signIn(page, VISITOR);
  await page.goto("/leagues/w3-free/claim");
  await expect(page.getByText("No franchise fee")).toBeVisible();
  const claim = page.getByRole("button", { name: "Claim Franchise" });
  await expect(claim).toBeDisabled();
  const name = page.getByLabel("Franchise name");
  await name.fill("x");
  await name.fill("");
  await expect(page.getByText("Enter a franchise name")).toBeVisible();

  await name.fill("Too Many");
  await page.locator("input[type=file]").first().setInputFiles(IMAGE);
  await expect(page.getByText("Franchise logo · drag to reposition")).toBeVisible();
  await page.getByRole("button", { name: "Use logo" }).click();
  await expect(page.getByRole("button", { name: "Change logo" })).toBeVisible();
  await claim.click();
  await expect(page.getByText("Too many attempts.")).toBeVisible();

  await name.fill("Fort Kochi Strikers");
  await claim.click();
  await expect(page).toHaveURL(/\/leagues\/w3-free$/);
  await expect(page.getByText("You own Fort Kochi Strikers")).toBeVisible();
});

test("organizer: approve and dismiss leave, remove, payment screenshot lightbox", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 1000 });
  await signIn(page, ORGANIZER);
  await page.goto("/leagues/w3-kpl");
  await expect(page.getByRole("heading", { name: "Players · 4" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Franchises · 3" })).toBeVisible();
  // D20: only built items; Edit league arrived with W4 (WEB-W4 D26).
  await expect(page.getByRole("link", { name: "Edit league" })).toHaveAttribute("href", "/leagues/w3-kpl/edit");
  await expect(page.getByRole("button", { name: "Mark completed" })).toBeVisible();
  await expect(page.getByText("All-rounder · paid ₹500")).toBeVisible();
  await expect(page.getByRole("link", { name: "Join as Player" })).toHaveCount(0);

  // Lightbox: opens, zooms, closes with Esc.
  await page.getByRole("button", { name: "View payment screenshot" }).first().click();
  const box = page.getByRole("dialog", { name: "Payment screenshot · Arjun Menon" });
  await expect(box).toBeVisible();
  await expect(box.getByRole("img", { name: "Payment screenshot · Arjun Menon" })).toBeVisible();
  await box.getByRole("button", { name: "Zoom in" }).click();
  await expect(box.getByRole("button", { name: "Zoom out" })).toBeEnabled();
  await page.keyboard.press("Escape");
  await expect(box).toHaveCount(0);

  // A link that won't load: the couldn't-load state with Retry.
  await page.getByRole("button", { name: "View payment screenshot" }).nth(1).click(); // Deepak Joseph
  await expect(page.getByText("Couldn't load this screenshot.")).toBeVisible();
  await page.getByRole("button", { name: "Close" }).click();

  await expect(page.getByText("Requested to leave")).toBeVisible();
  await page.getByRole("button", { name: "Dismiss" }).click();
  await expect(page.getByText("Requested to leave")).toHaveCount(0);
  await expect(page.getByText("Sanju Krishnan")).toBeVisible();

  await page.getByRole("button", { name: "Remove" }).nth(2).click(); // Fahad Rahman
  await expect(page.getByText("Fahad Rahman")).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Players · 3" })).toBeVisible();
  await noSidewaysScroll(page);
});

test("organizer: Mark completed confirms; a running auction is explained; live auction waits", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signIn(page, ORGANIZER);

  await page.goto("/leagues/w3-live");
  await expect(page.getByText("Available once the auction has ended")).toBeVisible();
  await expect(page.getByRole("link", { name: "Live Auction · in progress" })).toBeVisible();

  await page.goto("/leagues/w3-race");
  await page.getByRole("button", { name: "Mark completed" }).click();
  const dialog = page.getByRole("dialog", { name: "Mark Kochi Premier League as completed?" });
  await expect(dialog.getByText("This can't be undone.", { exact: false })).toBeVisible();
  await dialog.getByRole("button", { name: "Mark completed" }).click();
  await expect(page.getByText("The auction is running. End it before marking the league completed.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Open auction" })).toBeVisible();

  await page.goto("/leagues/w3-kpl");
  await page.getByRole("button", { name: "Mark completed" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Mark completed" }).click();
  await expect(page.getByText("League marked completed")).toBeVisible();
  await expect(page.getByText("League completed. Rosters and awards stay visible.")).toBeVisible();
  await expect(page.getByRole("link", { name: "Auction results" })).toBeVisible();
  await expect(page.getByText("Completed", { exact: true })).toBeVisible();
});

test("member: follow, copy watch link, request to leave; block and undo from a row", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.setViewportSize({ width: 390, height: 844 });
  await signIn(page, MEMBER);
  await page.goto("/leagues/w3-kpl");
  await expect(page.getByText("You're registered")).toBeVisible();
  await expect(page.getByText("Arjun Menon (you)")).toBeVisible();
  await expect(page.getByRole("link", { name: "Join as Player" })).toHaveCount(0);

  await page.getByRole("button", { name: "Follow" }).click();
  await expect(page.getByRole("button", { name: "Following" })).toBeVisible();

  await page.getByRole("button", { name: "Copy watch link" }).click();
  await expect(page.getByText("Watch link copied")).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("https://crichere.com/leagues/w3-kpl/auction");

  await page.getByRole("button", { name: "Request to leave" }).click();
  const leave = page.getByRole("dialog", { name: "Request to leave?" });
  await expect(leave.getByText("Any refund is between you and the organizer", { exact: false })).toBeVisible();
  await leave.getByRole("button", { name: "Send request" }).click();
  await expect(page.getByText("You stay listed until the organizer approves or dismisses it.")).toBeVisible();

  await page.getByRole("button", { name: "More for Ernakulam Warriors" }).click();
  const menu = page.getByRole("menu", { name: "Joseph Mathew" });
  await expect(menu).toBeVisible();
  await menu.getByRole("menuitem", { name: "Block" }).click();
  const block = page.getByRole("dialog", { name: "Block Joseph Mathew?" });
  await expect(block.getByText("They aren't told.")).toBeVisible();
  await block.getByRole("button", { name: "Block" }).click();
  await expect(page.getByText("Joseph Mathew blocked")).toBeVisible();
  await expect(page.getByText("Owner: Joseph Mathew · Blocked")).toBeVisible();
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.getByText("Owner: Joseph Mathew · Blocked")).toHaveCount(0);
});

test("full league, couldn't load, and the moved live viewer", async ({ page }) => {
  await signIn(page, VISITOR);
  await page.goto("/leagues/w3-full");
  await expect(page.getByRole("button", { name: "Registration full" })).toBeDisabled();
  await expect(page.getByRole("link", { name: "Claim a Franchise" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Follow for updates" })).toBeVisible();

  const missing = await page.goto("/leagues/w3-nope");
  expect(missing?.status()).toBe(404);

  await page.goto("/leagues/league-live/auction");
  await expect(page.getByRole("heading", { name: "Live Auction League", level: 1 })).toBeVisible();
});

test("report a person from a row: reason, details, also block, sent; again → already reported", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signIn(page, VISITOR);
  await page.goto("/leagues/w3-kpl");
  await page.getByRole("button", { name: "More for Ernakulam Warriors" }).click();
  await page.getByRole("menuitem", { name: "Report" }).click();
  const sheet = page.getByRole("dialog", { name: "What's the problem?" });
  await expect(sheet.getByText("REPORT A PERSON")).toBeVisible();
  await expect(sheet.getByRole("button", { name: "Next" })).toBeDisabled();
  await sheet.getByRole("radio", { name: "Hate or harassment" }).click();
  await sheet.getByRole("button", { name: "Next" }).click();
  const details = page.getByRole("dialog", { name: "Report Joseph Mathew" });
  await expect(details.getByText("Optional")).toBeVisible();
  await details.getByLabel("Report details").fill("Abuse in the group");
  await expect(details.getByText("18 / 500")).toBeVisible();
  await details.getByText("Also block this person").click();
  await details.getByRole("button", { name: "Send report" }).click();
  await expect(page.getByRole("heading", { name: "Thanks. Our team will review this." })).toBeVisible();
  await expect(page.getByText("Joseph won't be told who reported them.", { exact: false })).toBeVisible();
  await page.getByRole("button", { name: "Done" }).click();
  await expect(page.getByText("Joseph Mathew blocked")).toBeVisible();
  await expect(page.getByText("Owner: Joseph Mathew · Blocked")).toBeVisible();

  await page.getByRole("button", { name: "More for Ernakulam Warriors" }).click();
  await page.getByRole("menuitem", { name: "Report" }).click();
  await page.getByRole("radio", { name: "Spam or misleading" }).click();
  await page.getByRole("button", { name: "Next" }).click();
  await page.getByLabel("Report details").fill("Still spamming");
  await page.getByRole("button", { name: "Send report" }).click();
  await expect(page.getByRole("heading", { name: "You've already reported this. Our team will review it." })).toBeVisible();
  await expect(page.getByText("WHAT YOU WROTE")).toBeVisible();
  await expect(page.getByText("Still spamming")).toBeVisible();
});

test("report a league on desktop: Something else needs text; a failed send keeps it for Retry", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await signIn(page, VISITOR);
  await page.goto("/leagues/w3-kpl");
  await page.getByRole("button", { name: "Report league" }).click();
  await expect(page.getByText("REPORT A LEAGUE")).toBeVisible();
  await page.getByRole("radio", { name: "Something else" }).click();
  await page.getByRole("button", { name: "Next" }).click();
  await expect(page.getByText("Tell us what's wrong")).toBeVisible();
  const send = page.getByRole("button", { name: "Send report" });
  await expect(send).toBeDisabled();
  await page.getByLabel("Report details").fill("FAIL");
  await send.click();
  await expect(page.getByText("Your report didn't send. Your text is still here.")).toBeVisible();
  await expect(page.getByLabel("Report details")).toHaveValue("FAIL");
  await page.getByLabel("Report details").fill("Fake prize money");
  await page.getByRole("button", { name: "Retry" }).click();
  await expect(page.getByText("The organizer won't be told who reported this league.", { exact: false })).toBeVisible();
});

test("block organizer hides the league from a visitor; members keep it without the organizer's uploads", async ({ page, browser }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signIn(page, VISITOR);
  await page.goto("/leagues/w3-kpl");
  await page.getByRole("button", { name: "Block organizer" }).click();
  await page.getByRole("dialog", { name: "Block Vivek Nair?" }).getByRole("button", { name: "Block" }).click();
  await expect(page.getByRole("heading", { name: "You blocked this league's organizer" })).toBeVisible();
  await expect(page.getByText("Vivek Nair organizes this league.", { exact: false })).toBeVisible();
  // The server renders the notice straight away: no flash of the league.
  await page.reload();
  await expect(page.getByRole("heading", { name: "You blocked this league's organizer" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Kochi Premier League" })).toHaveCount(0);
  await page.getByRole("button", { name: "Unblock Vivek Nair" }).click();
  await expect(page.getByRole("heading", { name: "Kochi Premier League", level: 1 })).toBeVisible();
  await expect(page.getByText("Vivek Nair unblocked")).toBeVisible();

  const member = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await signIn(member, MEMBER);
  await member.goto("/leagues/w3-kpl");
  await member.getByRole("button", { name: "Block organizer" }).click();
  await member.getByRole("dialog").getByRole("button", { name: "Block" }).click();
  await expect(member.getByText("You blocked Vivek Nair, who organizes this league.", { exact: false })).toBeVisible();
  await expect(member.getByText("Corporate and club teams", { exact: false })).toHaveCount(0);
  await expect(member.getByText("You're registered")).toBeVisible();
  await member.getByRole("button", { name: "Unblock", exact: true }).click();
  await expect(member.getByText("Corporate and club teams", { exact: false })).toBeVisible();
  await member.close();
});

test("handover notice: the new organizer dismisses it and it stays gone", async ({ page }) => {
  await signIn(page, ORGANIZER);
  await page.goto("/leagues/w3-handover");
  const notice = page.getByText("The previous organizer deleted their account.", { exact: false });
  await expect(notice).toBeVisible();
  await page.getByRole("button", { name: "Dismiss" }).click();
  await expect(notice).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Kochi Premier League", level: 1 })).toBeVisible();
  await expect(notice).toHaveCount(0);
  // Organizers get no Report league; Block organizer isn't offered to the organizer either.
  await expect(page.getByRole("button", { name: "Report league" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Block organizer" })).toHaveCount(0);
});

for (const width of [390, 834, 1280]) {
  test(`detail layout at ${width}: no sideways scroll, first Tab on the skip link`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/leagues/w3-kpl");
    await expect(page.getByRole("heading", { name: "Kochi Premier League", level: 1 })).toBeVisible();
    await noSidewaysScroll(page);
    await page.keyboard.press("Tab");
    await expect(page.getByRole("link", { name: "Skip to content" })).toBeFocused();
  });
}
