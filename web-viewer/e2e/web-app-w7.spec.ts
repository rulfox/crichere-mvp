import { expect, test, type Page } from "@playwright/test";
import path from "node:path";

/**
 * W7 account & trust (docs/WEB-W6.md): My profile, photo change, log out, Blocked people, Delete
 * account against the mock backend (`mock-app.mjs` profiles, `mock-w3.mjs` blocks, `mock-w7.mjs`
 * deletion). Serial: shared in-memory state.
 */
test.describe.configure({ mode: "serial" });

const MOCK = "http://localhost:4310";
const IMAGE = path.join(__dirname, "..", "public", "crichere-icon.png");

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

test.beforeEach(async ({ request }) => {
  for (const u of ["9876500073", "9876500074"]) await request.post(`${MOCK}/__mock/block-reset?user=user-%2B91${u}`);
  await request.post(`${MOCK}/__mock/w7-reset`);
});

test("My profile on a phone: details, blocked count, photo options, change photo, edit, log out", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const me = "9876500073";
  await page.request.post(`${MOCK}/__mock/reset-profile?user=user-%2B91${me}`);
  await page.request.post(`${MOCK}/__mock/block-seed?user=user-%2B91${me}&target=u-joseph&name=Joseph%20Mathew&at=2026-12-02T10:00:00Z`);
  await signIn(page, me);
  await page.goto("/profile");
  await expect(page.getByRole("heading", { name: "My profile", level: 1 })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Arjun Menon" })).toBeVisible();
  await expect(page.getByText("Ernakulam")).toBeVisible();
  await expect(page.getByText("All-rounder")).toBeVisible();
  await expect(page.getByText("Right-arm medium")).toBeVisible();
  await expect(page.getByRole("link", { name: /Blocked people/ })).toContainText("1");
  await expect(page.getByRole("link", { name: "Terms" })).toBeVisible();
  await expect(page.getByText("Notifications")).toHaveCount(0);
  await noSidewaysScroll(page);

  await page.getByRole("button", { name: "Profile photo options" }).click();
  const sheet = page.getByRole("dialog", { name: "Profile photo" });
  await expect(sheet.getByText("A photo is required for a complete profile, so it can be replaced but not removed.")).toBeVisible();
  const chooser = page.waitForEvent("filechooser");
  await sheet.getByRole("button", { name: "Choose new photo" }).click();
  await (await chooser).setFiles(IMAGE);
  await page.getByRole("button", { name: "Use photo" }).click();
  await expect(page.getByRole("button", { name: "Profile photo options" }).locator("img")).toHaveAttribute("src", /__s3\/users\//);

  await page.getByRole("link", { name: "Edit profile" }).click();
  await expect(page.getByRole("heading", { name: "Edit profile" })).toBeVisible();
  await page.getByLabel("Full name").fill("Arjun M");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page).toHaveURL(/\/profile$/);
  await expect(page.getByRole("heading", { name: "Arjun M" })).toBeVisible();

  await page.getByRole("button", { name: "Log out" }).click();
  const dialog = page.getByRole("dialog", { name: "Log out of Crichere?" });
  await expect(dialog.getByText("You'll need an SMS code to sign back in.")).toBeVisible();
  await dialog.getByRole("button", { name: "Log out" }).click();
  await expect(page).toHaveURL(/\/sign-in/);
});

test("Blocked people: unblock with Undo, then the empty state", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const me = "9876500074";
  await page.request.post(`${MOCK}/__mock/block-seed?user=user-%2B91${me}&target=u-joseph&name=Joseph%20Mathew&at=2026-12-02T10:00:00Z`);
  await signIn(page, me);
  await page.goto("/profile/blocked");
  await expect(page.getByRole("heading", { name: "Blocked people", level: 1 })).toBeVisible();
  await expect(page.getByText("Blocked 2 Dec")).toBeVisible();
  await expect(page.getByText("Their photo and uploads are hidden from you.", { exact: false })).toBeVisible();
  await page.getByRole("button", { name: "Unblock Joseph Mathew" }).click();
  await expect(page.getByText("Joseph Mathew unblocked")).toBeVisible();
  await expect(page.getByRole("heading", { name: "No one is blocked" })).toBeVisible();
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.getByRole("button", { name: "Unblock Joseph Mathew" })).toBeVisible();
  await noSidewaysScroll(page);
});

test("Delete account: what happens, typed DELETE, signed out with the sign-in notice", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await signIn(page, "9876500070");
  await page.goto("/profile");
  await page.getByRole("link", { name: "Delete account" }).click();
  await expect(page.getByRole("heading", { name: "Delete your account" })).toBeVisible();
  await expect(page.getByText("Nothing is erased until 19 Dec 2026. Sign in again before then and the deletion is cancelled.")).toBeVisible();
  await expect(page.getByText("Passes to Anil Kumar")).toBeVisible();
  await expect(page.getByText("Deleted user")).toBeVisible();
  await noSidewaysScroll(page);

  await page.getByRole("button", { name: "Delete account" }).click();
  const dialog = page.getByRole("dialog", { name: "Delete your account?" });
  const confirm = dialog.getByRole("button", { name: "Delete account" });
  await expect(confirm).toBeDisabled();
  await dialog.getByLabel("Type DELETE to confirm").fill("delete");
  await expect(dialog.getByText("Type it in capital letters: DELETE")).toBeVisible();
  await dialog.getByLabel("Type DELETE to confirm").fill("DELETE");
  await confirm.click();
  await expect(page).toHaveURL(/\/sign-in\?deleted=/);
  await expect(page.getByText("Your account will be deleted on 19 Dec 2026. Sign in before then to keep it.")).toBeVisible();
  expect(await (await page.request.get(`${MOCK}/__mock/w7-requested`)).json()).toEqual(["user-+919876500070"]);
});

test("Delete account: blocked by leagues, and a failed check", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signIn(page, "9876500071");
  await page.goto("/profile/delete");
  await expect(page.getByRole("heading", { name: "You can't delete your account yet" })).toBeVisible();
  await expect(page.getByText("Auction is live. Wait for it to end.")).toBeVisible();
  await expect(page.getByText("Add a co-organizer or mark the league completed.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Check again" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Delete account" })).toHaveCount(0);
  await noSidewaysScroll(page);

  await signIn(page, "9876500072");
  await page.goto("/profile/delete");
  await expect(page.getByRole("heading", { name: "Couldn't check your account" })).toBeVisible();
  await expect(page.getByText("Check your connection and try again. Nothing has been deleted.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Retry" })).toBeVisible();
});
