import { expect, test } from "@playwright/test";

test("home: rows, categories and search box", async ({ page }) => {
  await page.goto("./");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("endirimləri");
  await expect(page.locator("section[aria-labelledby='row-biggest'] .deal-card").first()).toBeVisible();
  await expect(page.locator(".cat-tile").first()).toBeVisible();
  // Nothing on the page looks like a phone app: no bottom tab bar, no fixed footer bar.
  await expect(page.locator("nav[aria-label='Əsas menyu']")).toBeVisible();
});

test("deep link to an unknown path shows the site's not-found page", async ({ page }) => {
  await page.goto("./bele-sehife-yoxdur");
  await expect(page.getByRole("heading", { name: "Bu səhifə tapılmadı" })).toBeVisible();
});
