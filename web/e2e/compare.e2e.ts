import { expect, test } from "@playwright/test";

// «Harada ucuzdur»: the line on a category, the list, one product at every store, and the deal page's block.
test("category line → the list → one product at every store → its deal", async ({ page }) => {
  await page.goto("./kateqoriya/elektronika");
  await page.locator("main .compare-link").click();
  await expect(page).toHaveURL(/muqayise\?/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Harada ucuzdur");
  const tile = page.locator(".deal-grid .deal-card").first();
  const name = (await tile.locator(".deal-title").textContent())!;
  await tile.locator("a.cover").click();
  await expect(page).toHaveURL(/harada-ucuzdur\?k=/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(name);
  const offers = page.locator(".compare-offers .offer-row");
  await expect(offers).toHaveCount(4);
  await expect(page.locator(".offer-row .best")).toHaveCount(1);
  // Another store's product opens the store, with our tags.
  await expect(offers.first()).toHaveAttribute("href", /utm_source=dropy\.az.*utm_campaign=qiymet-muqayisesi/);
  await page.getByRole("button", { name: "Yalnız stokda olanlar" }).click();
  await expect(offers).toHaveCount(2);
  await page.getByRole("button", { name: "Yalnız stokda olanlar" }).click();
  // The deal's own price opens the deal here.
  await page.locator(".compare-offers a.offer-row[href*='/kampaniya/']").click();
  await expect(page).toHaveURL(/kampaniya\//);
  await expect(page.locator(".offers-card").getByRole("heading", { name: "Başqa mağazalarda" })).toBeVisible();
  await expect(page.locator(".offers-card .offer-row")).toHaveCount(3);
});

test("a deal's card says how many stores have it, and its page agrees", async ({ page }) => {
  await page.goto("./kateqoriya/meiset-texnikasi");
  const card = page.locator(".deal-grid .deal-card", { has: page.locator(".compare-line") }).first();
  await expect(card.locator(".compare-line")).toHaveText(/^4 mağazada (ən ucuz|satılır)$/);
  await card.locator("a.cover").click();
  await expect(page.locator(".offers-card").getByRole("link", { name: "Hamısını müqayisə et (4)" })).toBeVisible();
});

test("a deal nobody else has shows the similar ones", async ({ page }) => {
  await page.goto("./kateqoriya/elektronika");
  await expect(page.locator(".deal-grid .compare-line").first()).toBeVisible();
  const alone = page.locator(".deal-grid .deal-card").filter({ hasNot: page.locator(".compare-line") }).first();
  await alone.locator("a.cover").click();
  await expect(page.getByRole("heading", { name: "Oxşar məhsullar" })).toBeVisible();
  await expect(page.locator(".offers-card")).not.toContainText("ucuz ·");
});

test("the list: by shelf and by name, kept in the address", async ({ page }) => {
  await page.goto("./muqayise");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Harada ucuzdur");
  const tiles = page.locator(".deal-grid .deal-card");
  const all = await tiles.count().then(async () => {
    await expect(tiles.first()).toBeVisible();
    return tiles.count();
  });
  await page.getByRole("button", { name: "Elektronika", exact: true }).click();
  await expect(page).toHaveURL(/shelf=elektronika/);
  await expect.poll(() => tiles.count()).toBeLessThan(all);
  await page.getByRole("searchbox", { name: "Məhsul adı yazın" }).fill("KALONKA");
  await expect(page).toHaveURL(/q=KALONKA/);
  await expect(tiles).toHaveCount(1);
  await page.reload();
  await expect(tiles).toHaveCount(1);
  await page.getByRole("searchbox", { name: "Məhsul adı yazın" }).fill("yoxdur belə");
  await expect(page.getByRole("heading", { name: "Müqayisə tapılmadı" })).toBeVisible();
});

test("search shows the products several stores sell above the deals", async ({ page }) => {
  await page.goto("./axtaris?q=soba");
  await expect(page.getByRole("heading", { name: "Harada ucuzdur" })).toBeVisible();
  await page.goto("./ru/muqayise");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Где дешевле");
});
