import { expect, test, type Page } from "@playwright/test";

/**
 * Web app foundation + sign in (docs/WEB-W1.md) against the mock backend's auth endpoints.
 * Serial: the mock's "revoke all" and "expire access" switches are shared state.
 */
test.describe.configure({ mode: "serial" });

const MOCK = "http://localhost:4310";
/** The default account below; token tricks are scoped to it so other specs keep their sessions. */
const ME = encodeURIComponent("user-+919876543210");

async function signIn(page: Page, phone = "9876543210") {
  await page.getByPlaceholder("10-digit mobile number").fill(phone);
  await page.getByRole("checkbox").click();
  await page.getByRole("button", { name: "Send code" }).click();
  await expect(page.getByRole("heading", { name: "Enter verification code" })).toBeVisible();
  await page.getByLabel("6-digit code").fill("123456");
  await page.getByRole("button", { name: "Verify" }).click();
}

test.beforeEach(async ({ request }) => {
  await request.post(`${MOCK}/__mock/expire-access?user=${ME}&lifetimeMs=${15 * 60 * 1000}`);
});

test("signed-out visit to an app page goes to sign in, and back after the code", async ({ page }) => {
  await page.goto("/my-leagues");
  await expect(page).toHaveURL(/\/sign-in\?next=%2Fmy-leagues$/);
  await signIn(page);
  await expect(page).toHaveURL(/\/my-leagues$/);
  await expect(page.getByRole("heading", { name: "My Leagues" })).toBeVisible();
});

test("session survives a reload, the landing page sends a signed-in visitor to Leagues, sign out ends it", async ({ page, context }) => {
  await page.goto("/sign-in");
  await signIn(page);
  await expect(page).toHaveURL(/\/leagues$/);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Leagues" })).toBeVisible();

  const cookie = (await context.cookies()).find((c) => c.name === "__Host-crichere_session");
  expect(cookie?.httpOnly).toBe(true);
  expect(cookie?.secure).toBe(true);
  expect(cookie?.sameSite).toBe("Lax");
  expect(cookie?.value).not.toContain("at-");

  await page.goto("/");
  await expect(page).toHaveURL(/\/leagues$/);

  await page.getByRole("link", { name: "My Profile" }).first().click();
  // My profile (WEB-W6): Log out asks first.
  await page.getByRole("button", { name: "Log out" }).click();
  await page.getByRole("dialog", { name: "Log out of Crichere?" }).getByRole("button", { name: "Log out" }).click();
  await expect(page).toHaveURL(/\/sign-in$/);
  await page.goto("/leagues");
  await expect(page).toHaveURL(/\/sign-in\?next=/);
});

test("an expired access token is refreshed without the person noticing", async ({ page, request }) => {
  await page.goto("/sign-in");
  await signIn(page);
  await expect(page).toHaveURL(/\/leagues$/);
  await request.post(`${MOCK}/__mock/expire-access?user=${ME}`);
  await page.goto("/my-leagues");
  await expect(page.getByRole("heading", { name: "My Leagues" })).toBeVisible();
  const me = await page.request.get("/api/v1/me");
  expect(me.status()).toBe(200);
});

test("a revoked session goes back to sign in and returns to the same page", async ({ page, request }) => {
  await page.goto("/sign-in");
  await signIn(page);
  await expect(page).toHaveURL(/\/leagues$/);
  await request.post(`${MOCK}/__mock/revoke-all?user=${ME}`);
  const me = await page.request.get("/api/v1/me");
  expect(me.status()).toBe(401);
  expect(await me.json()).toEqual({ code: "SESSION_ENDED" });
  await page.goto("/my-leagues");
  await expect(page).toHaveURL(/\/sign-in\?next=%2Fmy-leagues$/);
  await signIn(page);
  await expect(page).toHaveURL(/\/my-leagues$/);
});

test("wrong codes count down, then lock out back to sign in", async ({ page }) => {
  await page.goto("/sign-in");
  await page.getByPlaceholder("10-digit mobile number").fill("9876500000");
  await page.getByRole("checkbox").click();
  await page.getByRole("button", { name: "Send code" }).click();
  const code = page.getByLabel("6-digit code");
  for (let left = 4; left >= 1; left--) {
    await code.fill("000000");
    await page.getByRole("button", { name: "Verify" }).click();
    await expect(page.locator("#otp-error")).toHaveText(`Incorrect code. ${left} ${left === 1 ? "attempt" : "attempts"} remaining.`);
  }
  await code.fill("000000");
  await page.getByRole("button", { name: "Verify" }).click();
  await expect(page.getByText("Too many incorrect attempts")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
});

test("rate limit and invalid number show the app's messages", async ({ page }) => {
  await page.goto("/sign-in");
  await page.getByPlaceholder("10-digit mobile number").fill("12345");
  await page.getByRole("checkbox").click();
  await page.getByRole("button", { name: "Send code" }).click();
  await expect(page.locator("#phone-error")).toHaveText("Enter a valid 10-digit mobile number.");
  await page.getByPlaceholder("10-digit mobile number").fill("9999999999");
  await page.getByRole("button", { name: "Send code" }).click();
  await expect(page.locator("#phone-error")).toHaveText("Too many attempts. Please try again in 42 seconds.");
});

test("suspended account sees the Suspended screen with a masked number", async ({ page }) => {
  await page.goto("/sign-in");
  await signIn(page, "9000000001");
  await expect(page).toHaveURL(/\/suspended$/);
  await expect(page.getByRole("heading", { name: "Your account is suspended" })).toBeVisible();
  await expect(page.getByText("+91 ••••• ••001")).toBeVisible();
});

test("new account without a profile goes to profile setup", async ({ page }) => {
  await page.goto("/sign-in");
  await signIn(page, "9000000002");
  await expect(page).toHaveURL(/\/profile\/setup$/);
});

test("the web server forwards the visitor IP with the shared key", async ({ page, request }) => {
  await page.goto("/sign-in");
  await signIn(page, "9876511111");
  await expect(page).toHaveURL(/\/leagues$/);
  const seen: { path: string; key: string | null }[] = await (await request.get(`${MOCK}/__mock/auth-headers`)).json();
  const send = seen.filter((h) => h.path === "/api/v1/auth/otp/send").at(-1);
  expect(send?.key).toBe("local-dev-web-bff-secret");
});

test("cross-site POST to the OTP route is refused", async ({ request }) => {
  const res = await request.post("/api/auth/otp/send", {
    headers: { origin: "https://evil.example" },
    data: { phoneNumber: "+919876543210" },
  });
  expect(res.status()).toBe(403);
});

test("404, offline bar and keyboard skip link", async ({ page, context }) => {
  await page.goto("/no-such-page");
  await expect(page.getByRole("heading", { name: "This page isn't here" })).toBeVisible();

  await page.goto("/sign-in");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Skip to content" })).toBeFocused();

  await context.setOffline(true);
  await expect(page.getByText("You're offline. Showing what was loaded last; changes are paused.")).toBeVisible();
  await context.setOffline(false);
  await expect(page.getByText(/You're offline/)).toHaveCount(0);
});

for (const [name, width, height] of [
  ["phone", 390, 844],
  ["tablet", 834, 1112],
  ["desktop", 1280, 820],
] as const) {
  test(`shell and sign in render at ${name} width without sideways scroll`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/sign-in");
    await page.screenshot({ path: `test-results/w1-signin-${name}.png`, fullPage: true });
    await signIn(page, `98765${String(width).padStart(5, "0")}`);
    await expect(page).toHaveURL(/\/leagues$/);
    await page.screenshot({ path: `test-results/w1-shell-${name}.png`, fullPage: true });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
    const visibleNav = await page.evaluate(() =>
      Array.from(document.querySelectorAll("nav[aria-label=Main]"))
        .filter((n) => getComputedStyle(n).display !== "none")
        .map((n) => n.className),
    );
    expect(visibleNav).toEqual([name === "phone" ? "navbar mnav" : name === "tablet" ? "rail mrail" : "sidebar"]);
  });
}
