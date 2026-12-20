import { expect, test } from "@playwright/test";

test("home → search → deal → store link", async ({ page }) => {
  await page.goto("./");
  const box = page.locator("#hero-search");
  await box.fill("qulaqlıq");
  await box.press("Enter");
  await expect(page).toHaveURL(/axtaris\?q=qulaql/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("«qulaqlıq»");
  const first = page.locator(".deal-grid .deal-card").first();
  await expect(first).toBeVisible();
  const title = (await first.locator(".deal-title").textContent())!;
  await first.locator("a.cover").click();
  await expect(page).toHaveURL(/kampaniya\//);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
  const go = page.getByRole("link", { name: "Mağazaya get" });
  await expect(go).toHaveAttribute("href", /utm_source=dropy\.az&utm_medium=web/);
  await expect(go).toHaveAttribute("target", "_blank");
});

test("category: filters live in the URL and narrow the grid", async ({ page }, info) => {
  await page.goto("./kateqoriya/elektronika");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Elektronika");
  const count = async () => Number((await page.locator(".result-count b").textContent())!.replace(/\D/g, ""));
  const all = await count();
  expect(all).toBeGreaterThan(0);
  if (info.project.name === "phone") await page.getByRole("button", { name: /Filtrlər/ }).click();
  await page.getByRole("radio", { name: "50%+" }).first().click();
  await expect(page).toHaveURL(/endirim=50/);
  if (info.project.name === "phone") await page.getByRole("button", { name: /endirimi göstər/ }).click();
  expect(await count()).toBeLessThan(all);
  await page.locator(".sort select").selectOption("priceAsc");
  await expect(page).toHaveURL(/sort=priceAsc/);
});

test("deep links open directly", async ({ page }) => {
  await page.goto("./kampaniya/00000000-0000-4000-8000-000000000003");
  await expect(page.getByRole("link", { name: "Mağazaya get" })).toBeVisible();
  await page.goto("./magaza/xezer-elektronika");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Xəzər Elektronika");
  await page.goto("./axtaris?q=palto&sort=discount");
  await expect(page.locator(".sort select")).toHaveValue("discount");
  await page.goto("./kampaniya/yoxdur");
  await expect(page.getByRole("heading", { name: "Bu endirim tapılmadı" })).toBeVisible();
});

test("stores directory: search narrows the list", async ({ page }) => {
  await page.goto("./magazalar");
  await page.getByRole("searchbox", { name: "Mağaza axtarın" }).fill("market");
  await expect(page.locator(".store-card")).toHaveCount(2);
});
