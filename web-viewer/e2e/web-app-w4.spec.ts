import { expect, test, type Page } from "@playwright/test";
import path from "node:path";

/**
 * W4: create / edit league, grounds and the map, logo + banner crop, "Use my location"
 * (docs/WEB-W4.md) against the mock backend (`e2e/mock-w4.mjs`). Google Maps is a stand-in
 * injected before the page loads (`fakeMaps`): the real one needs the browser key (WEB-W4 §6).
 * Serial: leagues and grounds are shared in-memory state, reset before each test.
 */
test.describe.configure({ mode: "serial" });

const MOCK = "http://localhost:4310";
const IMAGE = path.join(__dirname, "..", "public", "crichere-icon.png");
const ORGANIZER = "9876500040";
const VISITOR = "9876500041";
const KOCHI = { latitude: 10.0159, longitude: 76.3419 };

async function signIn(page: Page, phone: string, start = "/sign-in") {
  await page.context().clearCookies();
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

/**
 * A stand-in for Google Maps JS + Geocoding: a map that records its centre (tests "drag" it with
 * `window.__fakeMap.drag`) and a geocoder that knows Ernakulam, Infopark and nothing else.
 */
async function fakeMaps(page: Page) {
  await page.addInitScript(() => {
    type L = { lat: number; lng: number };
    const comps = [
      { long_name: "Kakkanad", short_name: "Kakkanad", types: ["sublocality_level_1", "sublocality", "political"] },
      { long_name: "Kochi", short_name: "Kochi", types: ["locality", "political"] },
      { long_name: "Ernakulam", short_name: "Ernakulam", types: ["administrative_area_level_3", "political"] },
      { long_name: "Kerala", short_name: "KL", types: ["administrative_area_level_1", "political"] },
      { long_name: "India", short_name: "IN", types: ["country", "political"] },
    ];
    const result = (address: string, p: L) => ({
      formatted_address: address,
      geometry: { location: { lat: () => p.lat, lng: () => p.lng } },
      address_components: comps,
    });
    class FakeMap {
      c: L;
      z: number;
      l: Record<string, (() => void)[]> = {};
      constructor(el: HTMLElement, opts: { center: L; zoom: number }) {
        this.c = opts.center;
        this.z = opts.zoom;
        el.dataset.fakeMap = "1";
        (window as unknown as { __fakeMap: FakeMap }).__fakeMap = this;
      }
      getCenter() {
        const c = this.c;
        return { lat: () => c.lat, lng: () => c.lng };
      }
      setCenter(p: L) {
        this.c = p;
      }
      setZoom(z: number) {
        this.z = z;
      }
      panTo(p: L) {
        this.c = p;
        this.fire("idle");
      }
      addListener(e: string, f: () => void) {
        (this.l[e] ??= []).push(f);
        return { remove() {} };
      }
      fire(e: string) {
        (this.l[e] ?? []).forEach((f) => f());
      }
      drag(lat: number, lng: number) {
        this.fire("dragstart");
        this.c = { lat, lng };
        this.fire("idle");
      }
    }
    class FakeGeocoder {
      async geocode(req: { address?: string; location?: L }) {
        if (req.location) return { results: [result("Kakkanad, Kochi, Kerala, India", req.location)] };
        const a = (req.address ?? "").toLowerCase();
        if (a.startsWith("infopark")) return { results: [result("Infopark Phase 1, Kakkanad, Kochi, Kerala 682042, India", { lat: 10.0098, lng: 76.3628 })] };
        if (a === "ernakulam, kerala") return { results: [result("Ernakulam, Kerala, India", { lat: 9.98, lng: 76.28 })] };
        return { results: [] };
      }
    }
    (window as unknown as { google: unknown }).google = {
      maps: { importLibrary: async (n: string) => (n === "maps" ? { Map: FakeMap } : { Geocoder: FakeGeocoder }) },
    };
  });
}

const stored = async (page: Page, id: string) => (await page.request.get(`${MOCK}/__mock/w4-league?id=${id}`)).json();
const callLog = async (page: Page): Promise<string[]> => (await page.request.get(`${MOCK}/__mock/w4-log`)).json();

test.beforeEach(async ({ request }) => {
  await request.post(`${MOCK}/__mock/w4-reset`);
  await request.post(`${MOCK}/__mock/s3-fail?on=0&prefix=leagues/w4-`);
});

test("entry points: Create a league (header and FAB), My leagues Create, organizer menu Edit league", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await signIn(page, ORGANIZER);
  await page.goto("/leagues");
  await expect(page.getByRole("link", { name: "Create a league" })).toHaveAttribute("href", "/leagues/new");
  await page.setViewportSize({ width: 390, height: 844 });
  const fab = page.locator(".dashfab");
  await expect(fab).toBeVisible();
  await expect(page.locator(".dashcreate")).toBeHidden();

  await page.goto("/leagues/w4-edit");
  await expect(page.getByRole("link", { name: "Edit league" })).toHaveAttribute("href", "/leagues/w4-edit/edit");
  await page.goto("/leagues/w4-done");
  await expect(page.getByRole("link", { name: "Edit league" })).toHaveCount(0);

  await signIn(page, "9876500001");
  await page.goto("/my-leagues");
  await expect(page.getByRole("link", { name: "Create", exact: true })).toHaveAttribute("href", "/leagues/new");
});

test("create on a phone: Save after an edit, gaps listed and focused, ground search, logo + banner, saved", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signIn(page, VISITOR);
  await page.goto("/leagues/new");
  await expect(page.getByRole("heading", { name: "Create a league", level: 1 })).toBeVisible();
  await expect(page.getByText("HOW IT WILL LOOK")).toBeVisible();
  await expect(page.getByText("Ground name · start date")).toBeVisible();
  // No Maps key and no stand-in: no map, no "Use my location", no register link.
  await expect(page.getByRole("button", { name: "Use my location" })).toHaveCount(0);
  const save = page.getByRole("button", { name: "Save", exact: true });
  await expect(save).toBeDisabled();
  await noSidewaysScroll(page);

  await page.getByLabel("League name").fill("Kochi Premier League");
  await expect(save).toBeEnabled();
  await save.click();
  await expect(page.getByText("4 fields need attention")).toBeVisible();
  await expect(page.getByText("Select a state")).toBeVisible();
  await expect(page.getByText("Select a district")).toBeVisible();
  await expect(page.getByText("Select a ground or register a new one")).toBeVisible();
  await expect(page.getByText("Pick a start date")).toBeVisible();
  await expect(page.getByLabel("State")).toBeFocused();
  await expect(page.getByText("Ground", { exact: true }).first()).toBeVisible();

  await page.getByLabel("State").selectOption("Kerala");
  await page.getByLabel("District").selectOption("Ernakulam");
  await expect(page.getByText("2 fields need attention")).toBeVisible();
  await page.getByLabel("Search grounds").fill("kakk");
  await expect(page.getByText("Can't find it? Register a new ground")).toHaveCount(0);
  await page.getByRole("button", { name: "Kakkanad Turf · Ernakulam" }).click();
  await expect(page.getByText("Selected · Ernakulam")).toBeVisible();
  await expect(page.getByRole("button", { name: "Clear" })).toBeVisible();
  await page.getByLabel("Starts on").fill("2027-01-12");
  await expect(page.getByText("Tue, 12 Jan 2027")).toBeVisible();
  await expect(page.getByText("Kakkanad Turf · 12 Jan")).toBeVisible();
  await page.getByLabel("Format", { exact: true }).selectOption("Other");
  await page.getByLabel("Format name").fill("8 overs");
  await page.getByLabel("Franchises").fill("8a");
  await expect(page.getByLabel("Franchises")).toHaveValue("8");
  await page.getByLabel("Player fee ₹").fill("500.50.1");
  await expect(page.getByLabel("Player fee ₹")).toHaveValue("500.501");
  await page.getByLabel("Player fee ₹").fill("");
  // Once shown, the gaps follow the form (app fieldErrors): a fee now needs the UPI ID.
  await page.getByLabel("Franchise fee ₹").fill("");
  await expect(page.getByText(/fields? needs? attention/)).toHaveCount(0);
  await page.getByLabel("Player fee ₹").fill("500");
  await expect(page.getByText("1 field needs attention")).toBeVisible();
  await expect(page.getByText("Required when a fee is set")).toBeVisible();
  await save.click();
  await expect(page.getByLabel("UPI ID for payments")).toBeFocused();
  await page.getByLabel("UPI ID for payments").fill(" kpl@okaxis ");
  await expect(page.getByLabel("UPI ID for payments")).toHaveValue("kpl@okaxis");

  // Awards: the three suggestions; blank one drops it.
  await expect(page.getByLabel("Award name")).toHaveCount(3);
  await page.getByLabel("Award name").nth(2).fill("");
  await page.getByRole("switch", { name: "Trophy" }).first().click();
  await expect(page.getByRole("switch", { name: "Trophy" }).first()).toHaveAttribute("aria-checked", "true");

  // Logo then banner, each through its crop.
  let chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Add logo" }).click();
  await (await chooser).setFiles(IMAGE);
  await expect(page.getByText("League logo · drag to reposition")).toBeVisible();
  await page.getByRole("button", { name: "Use logo" }).click();
  await expect(page.getByRole("button", { name: "Change logo" })).toBeVisible();
  chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Add banner" }).click();
  await (await chooser).setFiles(IMAGE);
  await expect(page.getByText("League banner · drag to reposition")).toBeVisible();
  await page.getByRole("button", { name: "Use banner" }).click();
  await expect(page.getByRole("button", { name: "Remove banner" })).toBeVisible();
  await noSidewaysScroll(page);

  await save.click();
  await expect(page).toHaveURL(/\/leagues\/w4-\d+$/);
  const id = new URL(page.url()).pathname.split("/").pop()!;
  await expect(page.getByRole("heading", { name: "Kochi Premier League", level: 1 })).toBeVisible();
  const saved = await stored(page, id);
  expect(saved).toMatchObject({
    name: "Kochi Premier League",
    state: "Kerala",
    district: "Ernakulam",
    groundId: "g-kakkanad",
    startsOn: "2027-01-12",
    format: "8 overs",
    franchisesRequired: 8,
    playerFee: 500,
    organizerUpiId: "kpl@okaxis",
  });
  expect(saved.logoUrl).toMatch(new RegExp(`^${MOCK}/__s3/leagues/${id}/logo-`));
  expect(saved.bannerUrl).toMatch(new RegExp(`^${MOCK}/__s3/leagues/${id}/banner-`));
  expect(saved.awards.map((a: { name: string; hasTrophy: boolean }) => [a.name, a.hasTrophy])).toEqual([
    ["First Prize", true],
    ["Second Prize", false],
  ]);
  // The 1280×720 banner and the logo crop really reached the fake S3.
  const banner = await page.request.get(saved.bannerUrl.split("?")[0]);
  expect(banner.status()).toBe(200);
});

test("a failed upload after create: the card, then Save again updates the same league", async ({ page, request }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await signIn(page, VISITOR);
  await page.goto("/leagues/new");
  await page.getByLabel("League name").fill("Aluva Super League");
  await page.getByLabel("State").selectOption("Kerala");
  await page.getByLabel("District").selectOption("Ernakulam");
  await page.getByLabel("Search grounds").fill("infopark");
  await page.getByRole("button", { name: "Infopark Cricket Ground · Ernakulam" }).click();
  await page.getByLabel("Starts on").fill("2027-03-01");
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Add logo" }).click();
  await (await chooser).setFiles(IMAGE);
  await page.getByRole("button", { name: "Use logo" }).click();

  await request.post(`${MOCK}/__mock/s3-fail?on=1&prefix=leagues/w4-`);
  const save = page.getByRole("button", { name: "Save", exact: true });
  await save.click();
  await expect(page.getByText("Couldn't save the league")).toBeVisible();
  await expect(page.getByText("Check your connection and try again. Your changes are still here.")).toBeVisible();
  await expect(page).toHaveURL(/\/leagues\/new$/);

  await request.post(`${MOCK}/__mock/s3-fail?on=0&prefix=leagues/w4-`);
  await save.click();
  await expect(page).toHaveURL(/\/leagues\/w4-\d+$/);
  const log = await callLog(page);
  expect(log.filter((l) => l.startsWith("POST /leagues "))).toHaveLength(1);
  const id = new URL(page.url()).pathname.split("/").pop()!;
  expect((await stored(page, id)).logoUrl).toContain(`/leagues/${id}/logo-`);
});

test("edit on desktop: Change ground, register one on the map, awards reconciled, saved", async ({ page }) => {
  await fakeMaps(page);
  await page.setViewportSize({ width: 1280, height: 900 });
  await signIn(page, ORGANIZER);
  await page.goto("/leagues/w4-edit/edit");
  await expect(page.getByRole("heading", { name: "Edit league", level: 1 })).toBeVisible();
  await expect(page.getByText("HOW IT WILL LOOK")).toBeVisible();
  await expect(page.getByText("This is the card players see on the dashboard and at the top of the league page.")).toBeVisible();
  await expect(page.getByLabel("League name")).toHaveValue("Kochi Premier League");
  await expect(page.getByLabel("Format", { exact: true })).toHaveValue("Other");
  await expect(page.getByLabel("Format name")).toHaveValue("8 overs");
  const save = page.getByRole("button", { name: "Save", exact: true });
  await expect(save).toBeDisabled();
  // Edit: Change only, no Clear.
  await expect(page.getByText("Selected · Ernakulam")).toBeVisible();
  await expect(page.getByRole("button", { name: "Clear" })).toHaveCount(0);
  await noSidewaysScroll(page);

  await page.getByRole("button", { name: "Change" }).click();
  await expect(page.getByLabel("Search grounds")).toBeFocused();
  await page.getByLabel("Search grounds").fill("zz");
  await page.getByRole("button", { name: "Can't find it? Register a new ground" }).click();
  const dialog = page.getByRole("dialog", { name: "Register a new ground" });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByText("Move the map to put the pin on the ground")).toBeVisible();
  await expect(dialog.getByText("Pin not placed yet")).toBeVisible();
  const register = dialog.getByRole("button", { name: "Register ground" });
  await register.click();
  await expect(dialog.getByText("Enter the ground name")).toBeVisible();
  await dialog.getByLabel("New ground name").fill("Infopark Nets");
  await register.click();
  await expect(dialog.getByText("Place the pin first. Move the map until the pin sits on the ground.")).toBeVisible();

  const search = dialog.getByLabel("Search a ground, college or area");
  await search.fill("nowhere at all");
  await search.press("Enter");
  await expect(dialog.getByText("No match. Try a nearby landmark, or move the map by hand.")).toBeVisible();
  await search.fill("infopark");
  await search.press("Enter");
  await dialog.getByRole("button", { name: /^Infopark Phase 1/ }).click();
  await expect(dialog.getByText("Ernakulam, Kerala · pin placed")).toBeVisible();
  await page.evaluate(() => (window as unknown as { __fakeMap: { drag(a: number, b: number): void } }).__fakeMap.drag(10.011, 76.364));
  await register.click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByText("Infopark Nets", { exact: true })).toBeVisible();
  const ground = (await callLog(page)).find((l) => l.startsWith("POST /grounds"));
  expect(ground).toBe("POST /grounds Infopark Nets");

  // Awards: rename the first, remove the second, add one.
  await page.getByLabel("Award name").first().fill("Champion");
  await page.getByRole("button", { name: "Remove Runner-up" }).click();
  await page.getByRole("button", { name: "Add another award" }).click();
  await page.getByLabel("Award name").last().fill("Best bowler");
  await page.getByLabel("Cash (optional)").last().fill("1000");
  await save.click();
  await expect(page).toHaveURL(/\/leagues\/w4-edit$/);

  const saved = await stored(page, "w4-edit");
  expect(saved.groundName).toBe("Infopark Nets");
  expect(saved.awards.map((a: { name: string; cashAmount: number | null }) => [a.name, a.cashAmount])).toEqual([
    ["Champion", 25000],
    ["Man of the Series", 2500],
    ["Best bowler", 1000],
  ]);
  const log = await callLog(page);
  expect(log).toContain("PUT /awards/a1 Champion");
  expect(log).toContain("DELETE /awards/a2");
  expect(log).toContain("POST /awards Best bowler");
  expect(log.some((l) => l.startsWith("PUT /awards/a3"))).toBe(false);
});

test("edit: a failed save keeps the edits; an award that went through isn't added twice on retry", async ({ page }) => {
  await page.setViewportSize({ width: 834, height: 1100 });
  await signIn(page, ORGANIZER);
  await page.goto("/leagues/w4-edit/edit");
  await page.getByRole("button", { name: "Add another award" }).click();
  await page.getByLabel("Award name").last().fill("Best bowler");
  await page.getByRole("button", { name: "Add another award" }).click();
  await page.getByLabel("Award name").last().fill("FAIL AWARD");
  const save = page.getByRole("button", { name: "Save", exact: true });
  await save.click();
  await expect(page.getByText("Couldn't save the league")).toBeVisible();
  await expect(page.getByLabel("Award name").last()).toHaveValue("FAIL AWARD");
  await page.getByLabel("Award name").last().fill("Best batter");
  await expect(page.getByText("Couldn't save the league")).toHaveCount(0);
  await save.click();
  await expect(page).toHaveURL(/\/leagues\/w4-edit$/);
  const log = await callLog(page);
  expect(log.filter((l) => l === "POST /awards Best bowler")).toHaveLength(1);
  const names = (await stored(page, "w4-edit")).awards.map((a: { name: string }) => a.name);
  expect(names).toEqual(["Winner", "Runner-up", "Man of the Series", "Best bowler", "Best batter"]);
});

test("discard: Close with edits asks first; Keep editing stays, Discard leaves", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signIn(page, ORGANIZER);
  await page.goto("/leagues/w4-edit/edit");
  await page.getByLabel("League name").fill("Kochi Premier League 2027");
  await page.getByRole("button", { name: "Close" }).click();
  const dialog = page.getByRole("dialog", { name: "Discard changes?" });
  await expect(dialog.getByText("Your edits won't be saved. The league stays as it was.")).toBeVisible();
  await dialog.getByRole("button", { name: "Keep editing" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByLabel("League name")).toHaveValue("Kochi Premier League 2027");
  await page.getByRole("button", { name: "Close" }).click();
  await page.getByRole("dialog", { name: "Discard changes?" }).getByRole("button", { name: "Discard" }).click();
  await expect(page).toHaveURL(/\/leagues\/w4-edit$/);
  expect((await stored(page, "w4-edit")).name).toBe("Kochi Premier League");

  // Untouched: Close leaves straight away.
  await page.goto("/leagues/w4-edit/edit");
  await page.getByRole("button", { name: "Close" }).click();
  await expect(page).toHaveURL(/\/leagues\/w4-edit$/);
});

test("Use my location fills State and District on the league form and on profile setup", async ({ page, context }) => {
  await fakeMaps(page);
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation(KOCHI);
  await page.setViewportSize({ width: 390, height: 844 });
  await signIn(page, VISITOR);
  await page.goto("/leagues/new");
  await page.getByRole("button", { name: "Use my location" }).click();
  await expect(page.getByLabel("State")).toHaveValue("Kerala");
  await expect(page.getByLabel("District")).toHaveValue("Ernakulam");

  await page.request.post(`${MOCK}/__mock/reset-profile?user=user-+919000000041`);
  await signIn(page, "9000000041");
  await expect(page).toHaveURL(/\/profile\/setup/);
  await page.getByRole("button", { name: "Use my location" }).click();
  await expect(page.getByLabel("State")).toHaveValue("Kerala");
  await expect(page.getByLabel("District")).toHaveValue("Ernakulam");
});

test("only the organizer of a league still running can open Edit", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await signIn(page, VISITOR);
  await page.goto("/leagues/w4-edit/edit");
  await expect(page).toHaveURL(/\/leagues\/w4-edit$/);
  await signIn(page, ORGANIZER);
  await page.goto("/leagues/w4-done/edit");
  await expect(page).toHaveURL(/\/leagues\/w4-done$/);
  const response = await page.goto("/leagues/w4-edit/edit");
  expect(response?.headers()["cache-control"]).toContain("no-store");
  for (const width of [390, 834, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    await noSidewaysScroll(page);
  }
});
