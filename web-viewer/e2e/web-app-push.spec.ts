import { expect, test, type Page } from "@playwright/test";

/**
 * Web Push (docs/WEB-PUSH.md D35–D37) against the mock backend (`mock-push.mjs`). The browser's
 * notification permission and the Firebase messaging client are stand-ins injected before the page
 * loads: `Notification.permission` / `requestPermission` answer from localStorage `__perm` / `__answer`,
 * and `window.__crichereMessaging` hands out a fixed token. Serial: shared in-memory token table.
 */
test.describe.configure({ mode: "serial" });

const MOCK = "http://localhost:4310";
const A = "9876500080";
const B = "9876500081";
const TOKEN = "web-token-e2e";

async function fakeBrowser(page: Page, answer: "granted" | "denied" = "granted") {
  await page.addInitScript(
    ({ answer, token }) => {
      const get = (k: string) => window.localStorage.getItem(k);
      if (!get("__answer")) window.localStorage.setItem("__answer", answer);
      Object.defineProperty(Notification, "permission", { configurable: true, get: () => get("__perm") ?? "default" });
      Notification.requestPermission = async () => {
        const a = (get("__answer") ?? "granted") as NotificationPermission;
        window.localStorage.setItem("__perm", a);
        return a;
      };
      window.__crichereMessaging = {
        getToken: async () => token,
        deleteToken: async () => {
          window.localStorage.setItem("__deleted", "1");
        },
      };
    },
    { answer, token: TOKEN },
  );
}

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

const tokens = async (page: Page) =>
  (await (await page.request.get(`${MOCK}/__mock/push-tokens`)).json()) as Record<string, { userId: string; platform: string }>;

test.beforeEach(async ({ request }) => {
  await request.post(`${MOCK}/__mock/push-reset`);
  for (const u of [A, B]) await request.post(`${MOCK}/__mock/reset-profile?user=user-%2B91${u}`);
});

test("phone: ask on My leagues, Turn on saves the token, settings switch off and on, log out forgets it", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await fakeBrowser(page);
  await signIn(page, A);
  await page.goto("/my-leagues");
  const ask = page.getByRole("region", { name: "Turn on notifications" });
  await expect(ask).toBeVisible();
  await expect(ask).toContainText("Get told when your league's auction starts and about your leagues, even with this tab closed.");
  const box = await ask.boundingBox();
  expect(box?.width).toBeGreaterThan(340);

  await ask.getByRole("button", { name: "Turn on" }).click();
  await expect(ask).toHaveCount(0);
  await expect.poll(async () => (await tokens(page))[TOKEN]).toEqual({ userId: `user-+91${A}`, platform: "WEB" });
  expect(await page.evaluate(() => navigator.serviceWorker.getRegistration("/").then((r) => r?.active?.scriptURL ?? r?.installing?.scriptURL ?? r?.waiting?.scriptURL))).toContain("/push-sw.js");

  await page.goto("/profile");
  const row = page.getByRole("link", { name: /Notifications/ });
  await expect(row).toContainText("On");
  await row.click();
  await expect(page.getByRole("heading", { name: "Notifications", level: 1 }).first()).toBeVisible();
  await expect(page.getByText("Auctions starting, sales and league updates.")).toBeVisible();
  await expect(page.getByText("Each browser and phone has its own setting. Turning this off doesn't change the Crichere app.")).toBeVisible();
  const toggle = page.getByRole("switch", { name: "Notifications on this browser" });
  await expect(toggle).toHaveAttribute("aria-checked", "true");

  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-checked", "false");
  await expect.poll(async () => (await tokens(page))[TOKEN]).toBeUndefined();
  expect(await page.evaluate(() => window.localStorage.getItem("__deleted"))).toBe("1");
  await page.getByRole("link", { name: "Back" }).click();
  await expect(page.getByRole("link", { name: /Notifications/ })).toContainText("Off");
  // Off on this browser: no ask on My leagues and no refresh.
  await page.goto("/my-leagues");
  await expect(page.getByRole("heading", { name: "Organizing" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Turn on notifications" })).toHaveCount(0);
  expect((await tokens(page))[TOKEN]).toBeUndefined();

  await page.goto("/profile/notifications");
  await page.getByRole("switch", { name: "Notifications on this browser" }).click();
  await expect(page.getByRole("switch", { name: "Notifications on this browser" })).toHaveAttribute("aria-checked", "true");
  await expect.poll(async () => (await tokens(page))[TOKEN]?.userId).toBe(`user-+91${A}`);

  // Log out: the next person on this browser mustn't get A's pushes.
  await page.goto("/profile");
  await page.evaluate(() => window.localStorage.removeItem("__deleted"));
  await page.getByRole("button", { name: "Log out" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Log out" }).click();
  await page.waitForURL(/\/sign-in/);
  expect((await tokens(page))[TOKEN]).toBeUndefined();
  expect(await page.evaluate(() => window.localStorage.getItem("__deleted"))).toBe("1");

  // B signs in on the same browser: the visit re-registers the token to B.
  await signIn(page, B);
  await page.goto("/my-leagues");
  await expect.poll(async () => (await tokens(page))[TOKEN]?.userId).toBe(`user-+91${B}`);
});

test("Not now hides the ask on this browser; settings still turn it on", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await fakeBrowser(page);
  await signIn(page, A);
  await page.goto("/my-leagues");
  const ask = page.getByRole("region", { name: "Turn on notifications" });
  await expect(ask).toBeVisible();
  expect((await ask.boundingBox())?.width).toBeLessThanOrEqual(560);
  await ask.getByRole("button", { name: "Not now" }).click();
  await expect(ask).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Organizing" })).toBeVisible();
  await expect(ask).toHaveCount(0);

  await page.goto("/profile/notifications");
  const toggle = page.getByRole("switch", { name: "Notifications on this browser" });
  await expect(toggle).toHaveAttribute("aria-checked", "false");
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-checked", "true");
  await expect.poll(async () => (await tokens(page))[TOKEN]?.platform).toBe("WEB");
});

test("Block in the browser: blocked card on My leagues and on the settings page", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await fakeBrowser(page, "denied");
  await signIn(page, A);
  await page.goto("/my-leagues");
  await page.getByRole("region", { name: "Turn on notifications" }).getByRole("button", { name: "Turn on" }).click();
  await expect(page.getByText("Notifications are blocked")).toBeVisible();
  await expect(
    page.getByText("To turn them on, allow notifications for crichere.com in your browser's site settings, then reload."),
  ).toBeVisible();
  expect(Object.keys(await tokens(page))).toHaveLength(0);
  // A later visit: no ask, no card (it was only the answer to Turn on).
  await page.reload();
  await expect(page.getByRole("heading", { name: "Organizing" })).toBeVisible();
  await expect(page.getByText("Notifications are blocked")).toHaveCount(0);

  await page.goto("/profile");
  await expect(page.getByRole("link", { name: /Notifications/ })).toContainText("Off");
  await page.goto("/profile/notifications");
  await expect(page.getByText("Notifications are blocked")).toBeVisible();
  await expect(page.getByRole("switch")).toHaveCount(0);
});

test("no push support: no ask, no row, settings page goes back to My profile", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signIn(page, A);
  await page.goto("/my-leagues");
  await expect(page.getByRole("heading", { name: "Organizing" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Turn on notifications" })).toHaveCount(0);
  await page.goto("/profile");
  await expect(page.getByRole("heading", { name: "My profile", level: 1 })).toBeVisible();
  await expect(page.getByRole("link", { name: /Notifications/ })).toHaveCount(0);
  await page.goto("/profile/notifications");
  await page.waitForURL((u) => u.pathname === "/profile");
});

test("iPhone Safari tab: the ask explains Add to Home Screen (D39); the manifest makes that a web app", async ({ browser }) => {
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    userAgent:
      "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1",
    hasTouch: true,
  });
  const page = await ctx.newPage();
  // Safari outside the Home Screen app: no Push API at all.
  await page.addInitScript(() => {
    delete (window as { PushManager?: unknown }).PushManager;
    window.__crichereMessaging = { getToken: async () => "never", deleteToken: async () => {} };
  });
  await signIn(page, A);
  await page.goto("/my-leagues");
  const ask = page.getByRole("region", { name: "Turn on notifications" });
  await expect(ask).toBeVisible();
  await ask.getByRole("button", { name: "Turn on" }).click();
  const sheet = page.getByRole("dialog", { name: "Get notifications on iPhone" });
  await expect(sheet).toBeVisible();
  await expect(sheet.getByRole("listitem")).toHaveText([
    "Tap Share in Safari's toolbar.",
    "Choose Add to Home Screen.",
    "Open Crichere from your Home Screen and tap Turn on.",
  ]);
  await sheet.getByRole("button", { name: "Got it" }).click();
  await expect(sheet).toHaveCount(0);
  await expect(ask).toBeVisible();
  expect(Object.keys(await tokens(page))).toHaveLength(0);
  // No settings row: there is nothing to switch until it's on the Home Screen.
  await page.goto("/profile");
  await expect(page.getByRole("heading", { name: "My profile", level: 1 })).toBeVisible();
  await expect(page.getByRole("link", { name: /Notifications/ })).toHaveCount(0);

  const manifest = await (await page.request.get("/manifest.webmanifest")).json();
  expect(manifest).toMatchObject({ name: "Crichere", display: "standalone", start_url: "/leagues", scope: "/" });
  await expect(page.locator('link[rel="manifest"]')).toHaveCount(1);
  await ctx.close();
});
