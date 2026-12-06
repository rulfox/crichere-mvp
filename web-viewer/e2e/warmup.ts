import { chromium, type FullConfig } from "@playwright/test";

/**
 * Compiles every route on the dev server before the specs run. Without it, a route compiling for
 * the first time mid-run can make `next dev` fully reload another page that shares its modules,
 * which wipes that page's form state halfway through a test (seen on W2 profile setup, 2026-12-06).
 */
const ROUTES = [
  "/", "/sign-in", "/privacy", "/terms", "/unsupported", "/suspended", "/leagues", "/my-leagues", "/profile",
  "/profile/edit", "/profile/blocked", "/profile/notifications", "/profile/delete", "/leagues/new", "/leagues/w3-kpl", "/leagues/w3-kpl/join",
  "/leagues/w3-kpl/claim", "/leagues/w3-kpl/auction", "/leagues/w4-edit/edit", "/leagues/w5-set/auction-settings",
  "/leagues/w5-set/co-organizers", "/leagues/w6-room/auction", "/leagues/league-live", "/leagues/does-not-exist",
];

async function signIn(page: import("@playwright/test").Page, base: string, phone: string) {
  await page.goto(`${base}/sign-in`);
  await page.getByPlaceholder("10-digit mobile number").fill(phone);
  await page.getByRole("checkbox").click();
  await page.getByRole("button", { name: "Send code" }).click();
  await page.getByLabel("6-digit code").fill("123456");
  await page.getByRole("button", { name: "Verify" }).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/sign-in"), { timeout: 120_000 });
}

export default async function warmup(config: FullConfig) {
  const base = config.projects[0]?.use.baseURL ?? "http://localhost:3000";
  const browser = await chromium.launch();
  const page = await browser.newPage();
  page.setDefaultTimeout(120_000);
  try {
    // A new account sees profile setup; a complete one the rest.
    await signIn(page, base, "9000000099");
    await page.waitForLoadState("networkidle");
    await page.context().clearCookies();
    await signIn(page, base, "9876500099");
    for (const route of ROUTES) {
      await page.goto(`${base}${route}`, { waitUntil: "networkidle" }).catch(() => undefined);
    }
  } finally {
    await browser.close();
  }
}
