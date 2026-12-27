import { expect, test } from "@playwright/test";

const DEAL = "00000003-0000-4000-8000-000000000003";
const PAGES = ["./", "./yaddas", "./axtaris?q=d%C9%99sti", "./kateqoriya/market", "./kateqoriya/elektronika?alt=elektronika-telefon", `./kampaniya/${DEAL}`, "./magazalar", "./profil"];

// Audit A6-01: the header was 445 px wide on every phone.
for (const width of [320, 360, 390]) {
  test(`nothing sticks out at ${width}px`, async ({ page }, info) => {
    test.skip(info.project.name !== "phone", "phones only");
    await page.setViewportSize({ width, height: 800 });
    for (const path of PAGES) {
      await page.goto(path);
      await expect(page.locator(".site-header")).toBeVisible();
      await page.waitForLoadState("networkidle");
      const wide = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(wide, `${path} at ${width}px`).toBeLessThanOrEqual(0);
    }
  });
}

test("the language can be changed on a phone", async ({ page }, info) => {
  test.skip(info.project.name !== "phone", "phones only");
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("./yaddas");
  await page.getByRole("button", { name: "Dil" }).click();
  await page.getByRole("menuitem", { name: "Русский" }).click();
  await expect(page).toHaveURL(/\/app\/ru\/yaddas$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "ru");
});

// Audit A6-02: /app/kampaniya/<id> answers 404 without a picture in a chat.
test("a deal is shared by its page with a picture", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "share", { value: async (data: ShareData) => void ((window as unknown as { shared: ShareData }).shared = data) });
  });
  await page.goto(`./kampaniya/${DEAL}`);
  await page.getByRole("button", { name: "Paylaş" }).click();
  expect(await page.evaluate(() => (window as unknown as { shared: ShareData }).shared.url)).toBe(`https://dropy.az/a/k/${DEAL}/`);
});

// Audit A6-04
test("a category that does not exist says so and keeps the menu", async ({ page }) => {
  await page.goto("./kateqoriya/yoxdur-bele");
  await expect(page.getByRole("heading", { name: "Bu səhifə tapılmadı" })).toBeVisible();
  await expect(page.locator(".site-header")).toBeVisible();
});

// Audit A6-05
test("works with storage blocked", async ({ page }) => {
  await page.addInitScript(() => {
    for (const name of ["localStorage", "sessionStorage"])
      Object.defineProperty(window, name, {
        get() {
          throw new DOMException("denied", "SecurityError");
        },
      });
  });
  await page.goto("./");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.goto(`./kampaniya/${DEAL}`);
  await page.getByRole("button", { name: /Yadda saxla/ }).first().click();
  await page.locator(".site-header a[href$='/yaddas']").click();
  await expect(page.locator(".deal-card")).toHaveCount(1);
});
