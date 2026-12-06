import { expect, test, type Page } from "@playwright/test";
import path from "node:path";

/**
 * W2: profile setup, Leagues dashboard, My leagues (docs/WEB-W2.md) against the mock backend
 * (`e2e/mock-app.mjs`). Each test signs in as its own user, so they don't share profile state;
 * serial anyway because the fake-S3 failure switch is global.
 */
test.describe.configure({ mode: "serial" });

const MOCK = "http://localhost:4310";
const PHOTO = path.join(__dirname, "..", "public", "crichere-icon.png");

async function signIn(page: Page, phone: string, start = "/sign-in") {
  await page.goto(start);
  await page.getByPlaceholder("10-digit mobile number").fill(phone);
  await page.getByRole("checkbox").click();
  await page.getByRole("button", { name: "Send code" }).click();
  await page.getByLabel("6-digit code").fill("123456");
  await page.getByRole("button", { name: "Verify" }).click();
}

async function sessionCookie(page: Page) {
  return (await page.context().cookies()).find((c) => c.name === "__Host-crichere_session")?.value;
}

test.afterEach(async ({ request }) => {
  await request.post(`${MOCK}/__mock/s3-fail?on=0&prefix=users/user-%2B919000000011/`);
});

test("new account: profile setup, photo crop and upload, save lands on Leagues", async ({ page }) => {
  // A reused mock server remembers the profile this test saved last time.
  await page.request.post(`${MOCK}/__mock/reset-profile?user=user-%2B919000000011`);
  await signIn(page, "9000000011");
  await expect(page).toHaveURL(/\/profile\/setup$/);
  // Incomplete profiles can't reach the tabs yet.
  await page.goto("/my-leagues");
  await expect(page).toHaveURL(/\/profile\/setup$/);

  const save = page.getByRole("button", { name: "Save" });
  await expect(save).toBeDisabled();
  await expect(page.getByText("Add a profile photo")).toBeVisible();
  await expect(page.getByText("Choose a photo or drop one here · JPEG, PNG or WebP, up to 5 MB")).toBeVisible();

  await page.getByLabel("Full name").fill("A");
  await page.getByLabel("State").selectOption("Kerala");
  await page.getByLabel("District").selectOption("Ernakulam");
  await page.getByLabel("Playing role").selectOption("BATSMAN");
  await expect(page.getByLabel("Bowling style")).toHaveCount(0);
  await page.getByLabel("Playing role").selectOption("ALL_ROUNDER");
  await expect(page.getByLabel("Bowling style")).toBeVisible();
  await page.getByLabel("Batting style").selectOption("RIGHT_HAND");
  await page.getByLabel("Bowling style").selectOption("RIGHT_ARM_MEDIUM");
  await expect(save).toBeDisabled(); // still no photo

  // Fake S3 refuses the first upload: the failed row offers Retry.
  await page.request.post(`${MOCK}/__mock/s3-fail?on=1&prefix=users/user-%2B919000000011/`);
  await page.locator("input[type=file]").setInputFiles(PHOTO);
  await expect(page.getByRole("heading", { name: "Preview" })).toBeVisible();
  await page.getByRole("button", { name: "Use photo" }).click();
  await expect(page.getByText("Couldn't upload the photo")).toBeVisible();
  await page.request.post(`${MOCK}/__mock/s3-fail?on=0&prefix=users/user-%2B919000000011/`);
  await page.getByRole("button", { name: "Retry" }).click();
  await expect(page.getByText("Profile photo", { exact: true })).toBeVisible();
  await expect(save).toBeEnabled();

  // A one-letter name is refused before anything is sent.
  await save.click();
  await expect(page.getByText("Enter your full name.")).toBeVisible();
  await page.getByLabel("Full name").fill("Arjun Menon");
  await expect(page.getByText("Enter your full name.")).toHaveCount(0);

  const before = await sessionCookie(page);
  await save.click();
  await expect(page).toHaveURL(/\/leagues$/);
  expect(await sessionCookie(page)).not.toBe(before);
  // Complete now: setup sends you on, the tabs open.
  await page.goto("/profile/setup");
  await expect(page).toHaveURL(/\/leagues$/);
  await page.goto("/my-leagues");
  await expect(page).toHaveURL(/\/my-leagues$/);
});

test("photo upload unavailable shows the failed row", async ({ page }) => {
  await signIn(page, "9000000013");
  await expect(page).toHaveURL(/\/profile\/setup$/);
  await page.locator("input[type=file]").setInputFiles(PHOTO);
  await page.getByRole("button", { name: "Use photo" }).click();
  await expect(page.getByText("Couldn't upload the photo")).toBeVisible();
  await expect(page.getByRole("button", { name: "Choose another" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Save" })).toBeDisabled();
});

test("a file that isn't an image is refused before cropping", async ({ page }) => {
  await signIn(page, "9000000012");
  await expect(page).toHaveURL(/\/profile\/setup$/);
  await page.locator("input[type=file]").setInputFiles({ name: "notes.txt", mimeType: "text/plain", buffer: Buffer.from("hi") });
  await expect(page.getByText("Choose a JPEG, PNG or WebP photo up to 5 MB.")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Preview" })).toHaveCount(0);
});

test("dashboard: cards, area filter, clear, no results", async ({ page }) => {
  await signIn(page, "9876500010");
  await expect(page).toHaveURL(/\/leagues$/);
  const cards = page.locator("a.lcard");
  await expect(cards).toHaveCount(4);
  const first = cards.first();
  await expect(first).toContainText("Kochi Premier League");
  await expect(first).toContainText("Kakkanad Turf · Ernakulam");
  await expect(first).toContainText("Starts 12 Jan");
  await expect(first).toContainText("₹500 entry");
  await expect(first).toContainText("18/40");
  await expect(cards.nth(1)).toContainText("Free");
  await expect(cards.nth(3)).toContainText("5 joined");
  await expect(first).toHaveAttribute("href", "/leagues/league-live");

  await expect(page.getByRole("button", { name: "District" })).toBeDisabled();
  await page.getByRole("button", { name: "State" }).click();
  await page.getByLabel("Search states").fill("ker");
  await expect(page.getByRole("option")).toHaveCount(1);
  await page.getByRole("option", { name: "Kerala" }).click();
  await page.getByRole("button", { name: "District" }).click();
  await page.getByRole("option", { name: "Wayanad" }).click();
  await expect(page.getByText("No leagues found.")).toBeVisible();
  await page.locator(".dashempty").getByRole("button", { name: "Clear filters" }).click();
  await expect(cards).toHaveCount(4);

  await page.getByRole("button", { name: "State" }).click();
  await page.getByRole("option", { name: "Kerala" }).click();
  await page.getByRole("button", { name: "District" }).click();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("option")).toHaveCount(0);
  await page.getByRole("button", { name: "District" }).click();
  await page.getByRole("option", { name: "Thrissur" }).click();
  await expect(cards).toHaveCount(1);
  await expect(cards.first()).toContainText("Thrissur Champions Trophy");
});

test("near me: granted lists nearest first; denied shows the location-off card", async ({ browser }) => {
  const granted = await browser.newContext({ permissions: ["geolocation"], geolocation: { latitude: 9.98, longitude: 76.28 } });
  const page = await granted.newPage();
  await signIn(page, "9876500011");
  await expect(page).toHaveURL(/\/leagues$/);
  // The list is client-rendered: once it is there, the page is hydrated and the pill responds.
  await expect(page.locator("a.lcard")).toHaveCount(4);
  await page.getByRole("button", { name: "Show nearest to me" }).click();
  await expect(page.getByRole("button", { name: "Showing nearest leagues — tap to clear" })).toBeVisible();
  await expect(page.locator("a.lcard").first()).toContainText("Thrissur Champions Trophy");
  await expect(page.getByRole("button", { name: "State" })).toBeDisabled();
  await page.getByRole("button", { name: "Showing nearest leagues — tap to clear" }).click();
  await expect(page.locator("a.lcard").first()).toContainText("Kochi Premier League");
  await granted.close();

  const denied = await browser.newContext({ permissions: [] });
  const page2 = await denied.newPage();
  await signIn(page2, "9876500012");
  await expect(page2).toHaveURL(/\/leagues$/);
  await expect(page2.locator("a.lcard")).toHaveCount(4);
  await page2.getByRole("button", { name: "Show nearest to me" }).click();
  await expect(page2.getByText("Location is off for Crichere")).toBeVisible();
  await page2.getByRole("button", { name: "Not now" }).click();
  await expect(page2.getByText("Location is off for Crichere")).toHaveCount(0);
  await denied.close();
});

test("My leagues: sections, long names keep the date, empty and couldn't-load states", async ({ page, browser }) => {
  await signIn(page, "9876500013", "/sign-in?next=/my-leagues");
  await expect(page).toHaveURL(/\/my-leagues$/);
  for (const title of ["Organizing", "Playing", "Franchise owner", "Following"]) {
    await expect(page.getByRole("heading", { name: title, exact: true })).toBeVisible();
  }
  const long = page.locator("a.mrow", { hasText: "Corporate Cricket League 2027" });
  await expect(long.locator(".date")).toBeVisible();
  await expect(long.locator(".date")).toHaveText(" · 3 Feb 2027");

  const emptyCtx = await browser.newContext();
  const empty = await emptyCtx.newPage();
  await signIn(empty, "9876500001", "/sign-in?next=/my-leagues");
  await expect(empty.getByRole("heading", { name: "No leagues yet" })).toBeVisible();
  await empty.getByRole("link", { name: "Browse leagues" }).click();
  await expect(empty).toHaveURL(/\/leagues$/);
  await emptyCtx.close();

  const failCtx = await browser.newContext();
  const fail = await failCtx.newPage();
  await signIn(fail, "9876500002", "/sign-in?next=/my-leagues");
  await expect(fail.getByText("Couldn't load your leagues.")).toBeVisible();
  await expect(fail.getByRole("button", { name: "Retry" })).toBeVisible();
  await failCtx.close();
});

for (const [name, width, height] of [
  ["phone", 390, 844],
  ["tablet", 834, 1112],
  ["desktop", 1280, 820],
] as const) {
  test(`W2 screens fit ${name} width without sideways scroll`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    // Sign in fills the window (hero full height, form centred), as on the W1 boards.
    await page.goto("/sign-in");
    const splitHeight = await page.locator(".split").evaluate((e) => e.getBoundingClientRect().height);
    expect(splitHeight).toBeGreaterThanOrEqual(height);
    await page.screenshot({ path: `test-results/w2-signin-${name}.png` });
    await signIn(page, `90000000${{ phone: "31", tablet: "32", desktop: "33" }[name]}`);
    await expect(page).toHaveURL(/\/profile\/setup$/);
    await page.getByLabel("Playing role").selectOption("BOWLER");
    await page.screenshot({ path: `test-results/w2-profile-${name}.png`, fullPage: true });
    const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(await overflow()).toBeLessThanOrEqual(0);

    await page.locator("input[type=file]").setInputFiles(PHOTO);
    await expect(page.getByRole("heading", { name: "Preview" })).toBeVisible();
    await page.screenshot({ path: `test-results/w2-crop-${name}.png` });
    await page.getByRole("button", { name: "Use photo" }).click();
    await expect(page.getByText("Profile photo", { exact: true })).toBeVisible();

    await page.goto("/sign-in");
    const ctx = page.context();
    await ctx.clearCookies();
    await signIn(page, `98765200${String(width).slice(0, 2)}`);
    await expect(page).toHaveURL(/\/leagues$/);
    await expect(page.locator("a.lcard")).toHaveCount(4);
    await page.screenshot({ path: `test-results/w2-dash-${name}.png`, fullPage: true });
    expect(await overflow()).toBeLessThanOrEqual(0);
    await page.getByRole("button", { name: "State" }).click();
    await page.screenshot({ path: `test-results/w2-area-${name}.png` });
    await page.keyboard.press("Escape");

    await page.goto("/my-leagues");
    await expect(page.getByRole("heading", { name: "Organizing" })).toBeVisible();
    await page.screenshot({ path: `test-results/w2-my-${name}.png`, fullPage: true });
    expect(await overflow()).toBeLessThanOrEqual(0);

    // First Tab still reaches "Skip to content" on the new pages.
    await page.goto("/leagues");
    await page.keyboard.press("Tab");
    await expect(page.getByRole("link", { name: "Skip to content" })).toBeFocused();
  });
}
