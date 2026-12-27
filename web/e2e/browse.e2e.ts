import { expect, test, type Page } from "@playwright/test";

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

// "36 məhsul · 3 mağaza" → 36
const count = async (page: Page) => {
  const line = page.locator(".result-count");
  await expect(line).toHaveText(/məhsul/);
  await expect(page.locator(".deal-grid.updating")).toHaveCount(0);
  return Number(/([\d\s.]+) məhsul/.exec((await line.textContent())!)![1]!.replace(/\D/g, ""));
};

test("category: filters live in the URL and narrow the grid", async ({ page }, info) => {
  const phone = info.project.name === "phone";
  await page.goto("./kateqoriya/elektronika");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Elektronika");
  const all = await count(page);
  expect(all).toBeGreaterThan(0);
  if (phone) await page.getByRole("button", { name: /Filtrlər/ }).click();
  await page.getByRole("button", { name: "50% və yuxarı" }).click();
  await expect(page).toHaveURL(/endirim=50/);
  if (phone) await page.getByRole("button", { name: /məhsulu göstər/ }).click();
  await expect.poll(() => count(page)).toBeLessThan(all);
  await page.locator(".sort select").selectOption("price_asc");
  await expect(page).toHaveURL(/sort=priceAsc/);
  // What is chosen stands over the list and goes with one tap.
  await page.getByRole("group", { name: "Seçilmiş filtrlər" }).getByRole("button", { name: /^50%\+/ }).click();
  await expect(page).not.toHaveURL(/endirim=/);
  await expect.poll(() => count(page)).toBe(all);
});

test("three levels: the category, its shelf, a kind of thing in it, and back", async ({ page }) => {
  await page.goto("./");
  await page.goto("./kateqoriya/elektronika");
  const all = await count(page);
  await page.getByRole("navigation", { name: "Bölmə" }).getByRole("link", { name: "Televizorlar" }).click();
  await expect(page).toHaveURL(/alt=elektronika-televizor$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Televizorlar");
  const shelf = await count(page);
  expect(shelf).toBeLessThan(all);
  await page.getByRole("navigation", { name: "Məhsul növü" }).getByRole("link").first().click();
  await expect(page).toHaveURL(/alt=elektronika-televizor&nov=/);
  await expect.poll(() => count(page)).toBeLessThan(shelf);
  await page.goBack();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Televizorlar");
  await page.goBack();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Elektronika");
  await expect.poll(() => count(page)).toBe(all);
});

test("categories menu: from any page to the third level", async ({ page }) => {
  await page.goto("./magazalar");
  await page.getByRole("button", { name: "Kateqoriyalar" }).first().click();
  const menu = page.getByRole("dialog");
  await menu.getByRole("tab", { name: "Məişət texnikası" }).click();
  const shelf = menu.getByRole("region", { name: "Böyük məişət texnikası" });
  await expect(shelf).toBeVisible();
  await shelf.locator(".mega-tiles").getByRole("link").first().click();
  await expect(menu).toBeHidden();
  await expect(page).toHaveURL(/kateqoriya\/meiset-texnikasi\?alt=boyuk-meiset&nov=/);
});

test("search box: offers while typing, keys, words of before", async ({ page }) => {
  await page.goto("./");
  const box = page.locator("#hero-search");
  await box.fill("smart");
  const list = page.getByRole("listbox");
  await expect(list.getByRole("option", { name: /Smart televizor/ }).first()).toBeVisible();
  await box.press("ArrowDown");
  await box.press("ArrowDown");
  const second = list.getByRole("option", { selected: true });
  await expect(second).toHaveAccessibleName(/, Məhsul növü$/);
  await box.press("Enter");
  await expect(page).toHaveURL(/kateqoriya\/elektronika\?alt=[a-z-]+&nov=smart/);
  // The empty box remembers it.
  await page.goto("./");
  await box.click();
  await expect(list.getByRole("option").first()).toHaveAccessibleName(/^Smart/);
  await expect(list).toContainText("Populyar axtarışlar");
  await expect(list).toContainText("Ən çox baxılanlar");
  await list.getByRole("button", { name: /Smart/ }).first().click();
  await expect(list.getByRole("option", { name: /^Smart/ })).toHaveCount(0);
  await box.press("Escape");
  await expect(list).toBeHidden();
});

test("search: a slip is corrected, a kind narrows, nothing found offers words", async ({ page }) => {
  await page.goto("./axtaris?q=televizo");
  await expect(page.locator(".browse-main")).toContainText("televizor");
  expect(await count(page)).toBeGreaterThan(0);
  await page.goto("./axtaris?q=dəsti");
  const all = await count(page);
  await page.locator(".chip.kind").first().click();
  await expect(page).toHaveURL(/nov=/);
  await expect.poll(() => count(page)).toBeLessThan(all);
  await page.goto("./axtaris?q=yoxdurbele");
  await page.locator(".empty-words").getByRole("link", { name: "palto" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("«palto»");
});

test("a filter one tap away narrows the list, stands as a chip and comes off", async ({ page }) => {
  await page.goto("./kateqoriya/elektronika");
  const all = await count(page);
  await page.locator('[data-quick="drop"]').click();
  await expect(page).toHaveURL(/dusen=1/);
  await expect.poll(() => count(page)).toBeLessThan(all);
  await expect(page.locator('[data-quick="drop"]')).toHaveCount(0);
  await page.locator(".chip.on", { hasText: "Qiyməti düşənlər" }).click();
  await expect.poll(() => count(page)).toBe(all);
});

test("deep links open directly", async ({ page }) => {
  await page.goto("./kampaniya/00000003-0000-4000-8000-000000000003");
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
