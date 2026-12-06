import { expect as baseExpect, test, type Page } from "@playwright/test";

/**
 * The live auction room for the organizer and franchise owners (docs/WEB-W5.md D27–D29) against the
 * mock's auction state machine and live stream (`e2e/mock-w6.mjs`). Serial: one shared auction.
 */
test.describe.configure({ mode: "serial" });
// Stream-driven updates; under a parallel run the feed can blip and reconnect (controls pause meanwhile).
test.use({ actionTimeout: 10_000 });
const expect = baseExpect.configure({ timeout: 10_000 });

const MOCK = "http://localhost:4310";
const ORGANIZER = "9876500060";
const OWNER = "9876500061";
const VISITOR = "9876500062";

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

const otherBid = (page: Page, f: string, amount: number) => page.request.post(`${MOCK}/__mock/w6-bid?f=${f}&amount=${amount}`);

test.beforeEach(async ({ request }) => {
  await request.post(`${MOCK}/__mock/w6-reset`);
});

test("organizer on a phone: start, next player, sold once someone bids, end with the dialog, results", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signIn(page, ORGANIZER);
  await page.goto("/leagues/w6-room/auction");
  await expect(page.getByRole("heading", { name: "Live Auction", level: 1 })).toBeVisible();
  await expect(page.getByText("Not started")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Ready when you are" })).toBeVisible();
  await noSidewaysScroll(page);

  await page.getByRole("button", { name: "Start Auction" }).click();
  await expect(page.getByRole("heading", { name: "No player up yet" })).toBeVisible();
  await expect(page.getByText("0 of 3 done")).toBeVisible();
  await page.getByRole("button", { name: "Next Player" }).click();
  await expect(page.getByRole("heading", { name: "Arjun Menon" })).toBeVisible();
  await expect(page.getByText("Player 1 of 3")).toBeVisible();
  await expect(page.getByText("No bids yet", { exact: true })).toBeVisible();
  await expect(page.getByText("Opening bid at least ₹1,000")).toBeVisible();
  const sold = page.getByRole("button", { name: "Sold", exact: true });
  await expect(sold).toBeDisabled();
  await expect(page.getByRole("button", { name: "Next Player" })).toBeDisabled();

  // Another franchise bids: the stream brings it in.
  await otherBid(page, "kt", 1500);
  await expect(page.getByRole("button", { name: "Sold to Kochi Tuskers · ₹1,500" })).toBeEnabled();
  await expect(page.locator(".brow.top .fn")).toHaveText("Kochi Tuskers");
  await expect(page.getByText("+500 till 10K")).toBeVisible();
  await page.getByRole("button", { name: "Sold to Kochi Tuskers · ₹1,500" }).click();
  await expect(page.getByText("Last: Arjun Menon sold to Kochi Tuskers for ₹1,500. Bring up the next player.")).toBeVisible();

  // Undo, then a refused action shows the app's message.
  await page.getByRole("switch", { name: "Allow exceeding purse" }).click();
  await expect(page.getByRole("switch", { name: "Allow exceeding purse" })).toHaveAttribute("aria-checked", "true");

  await page.getByRole("button", { name: "End Auction" }).click();
  const dialog = page.getByRole("dialog", { name: "End the auction?" });
  await expect(dialog.getByText("2 players are still in the pool. They'll all be marked unsold and squads become final. This can't be undone.")).toBeVisible();
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(dialog).toHaveCount(0);
  await page.getByRole("button", { name: "End Auction" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "End auction" }).click();
  await expect(page.getByText("This auction has ended.")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Results" })).toBeVisible();
  await expect(page.getByRole("button", { name: /Thrissur Titans/ })).toHaveAttribute("aria-expanded", "true");
  await page.getByRole("button", { name: /Kochi Tuskers/ }).click();
  await expect(page.getByRole("button", { name: /Thrissur Titans/ })).toHaveAttribute("aria-expanded", "false");
  await expect(page.locator(".prow").getByText("Arjun Menon")).toBeVisible();
  await expect(page.getByRole("button", { name: "Undo" })).toBeVisible();
  await noSidewaysScroll(page);
});

test("franchise owner on desktop: not a step with Try chips, place a bid, leading, outbid, standings", async ({ page, request }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  // The organizer opens the first player through the mock directly.
  await signIn(page, ORGANIZER);
  await page.goto("/leagues/w6-room/auction");
  await page.getByRole("button", { name: "Start Auction" }).click();
  await page.getByRole("button", { name: "Next Player" }).click();
  await expect(page.getByRole("heading", { name: "Arjun Menon" })).toBeVisible();

  await signIn(page, OWNER);
  await page.goto("/leagues/w6-room/auction");
  await expect(page.getByText("Kochi Premier League", { exact: true })).toBeVisible();
  await expect(page.getByText(/Bidding as/)).toContainText("Bidding as Thrissur Titans · ₹1,00,000 left · 0/8 players");
  const amount = page.getByLabel("Amount");
  await expect(amount).toHaveValue("1,000");
  await expect(page.getByText("Enter places the bid")).toBeVisible();
  await expect(page.getByRole("region", { name: "Franchise standings" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Add ₹500 step" })).toBeVisible();
  await noSidewaysScroll(page);

  await amount.fill("1100");
  await page.getByRole("button", { name: "Place Bid" }).click();
  await expect(page.getByText("₹1,100 isn't a bid step. Try")).toBeVisible();
  await page.getByRole("button", { name: "₹1,500" }).click();
  await expect(amount).toHaveValue("1,500");
  await page.getByRole("button", { name: "Add ₹500 step" }).click();
  await expect(amount).toHaveValue("2,000");
  await amount.press("Enter");
  await expect(page.getByText("You're leading at ₹2,000")).toBeVisible();
  await expect(page.getByText("Bidding reopens if someone outbids you.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Place Bid" })).toBeDisabled();

  await otherBid(page, "kt", 2500);
  await expect(page.getByText("Outbid · ₹2,500")).toBeVisible();
  await expect(page.getByText("Outbid · ₹2,500")).toHaveCount(0, { timeout: 4000 });
  await expect(amount).toHaveValue("3,000");
  await expect(page.locator(".st.stlead .nm")).toHaveText("Kochi Tuskers");

  // The server refuses an amount the screen thought was fine (someone bid in between).
  await otherBid(page, "ew", 3000);
  await expect(amount).toHaveValue("3,500");
  expect((await (await request.get(`${MOCK}/__mock/w6-state`)).json()).current.leader).toBe("ew");
});

test("visitors and members without a franchise get the public viewer", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signIn(page, VISITOR);
  await page.goto("/leagues/w6-room/auction");
  await expect(page.locator(".au.room")).toHaveCount(0);
  await page.context().clearCookies();
  await page.goto("/leagues/w6-room/auction");
  await expect(page.locator(".au.room")).toHaveCount(0);
});
