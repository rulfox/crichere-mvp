import { expect, test } from "@playwright/test";

// Design update #5 B3: the legal pages share one template, kept out of search (docs/PHASE16.md:
// noindex until a lawyer has reviewed the text; /delete-account is the Play Data safety deletion URL).
for (const { path, title, updated } of [
  { path: "/privacy", title: "Privacy Policy", updated: "21 November 2026" },
  { path: "/terms", title: "Terms of Service", updated: "9 November 2026" },
  { path: "/delete-account", title: "Delete your Crichere account", updated: "11 October 2026" },
]) {
  test(`${path} renders the legal template, noindex`, async ({ page }) => {
    await page.goto(path);

    await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
    await expect(page.getByText(`Last updated ${updated}`)).toBeVisible();
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
    await expect(page.getByRole("link", { name: "Back to home" })).toHaveAttribute("href", "/");
  });
}

test("contents: sticky sidebar at 1280, disclosure at 360", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/terms");
  const sidebar = page.getByRole("navigation", { name: "On this page" }).first();
  await expect(sidebar).toBeVisible();
  await sidebar.getByRole("link", { name: "5. Organisers and league fees" }).click();
  await expect(page).toHaveURL(/#leagues-and-fees$/);
  await expect(sidebar.getByRole("link", { name: "5. Organisers and league fees" })).toHaveAttribute("aria-current", "location");

  await page.setViewportSize({ width: 360, height: 800 });
  await expect(sidebar).toBeHidden();
  await page.locator("summary", { hasText: "On this page" }).click();
  await expect(page.getByRole("navigation", { name: "On this page" }).last().getByRole("link", { name: "2. Eligibility and account" })).toBeVisible();
});
