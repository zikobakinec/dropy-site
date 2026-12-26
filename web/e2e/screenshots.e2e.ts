import { test } from "@playwright/test";

// PR screenshots: SHOTS_DIR=../docs/webapp/<stage> npx playwright test screenshots
// Writes <name>-<desktop|phone>.jpg for each page below. Skipped otherwise.
const dir = process.env.SHOTS_DIR;
const pages: [string, string][] = (process.env.SHOTS_PAGES ?? "home=./")
  .split(",")
  .map((p) => p.split("=") as [string, string]);

for (const [name, path] of pages) {
  test(`screenshot ${name}`, async ({ page }, info) => {
    test.skip(!dir, "SHOTS_DIR not set");
    if (name.startsWith("yaddas")) {
      // A few saved deals and stores (fixture ids), as if saved earlier in this browser.
      await page.addInitScript(() => {
        const ids = [2, 5, 9, 14, 21, 33].map((n) => `${String(n).padStart(8, "0")}-0000-4000-8000-${String(n).padStart(12, "0")}`);
        localStorage.setItem("dropy-web-saved", JSON.stringify({ favorites: ids, follows: ["gilas-kosmetika", "nar-texno"] }));
      });
    }
    await page.goto(path.replace("#giris", ""));
    if (path.endsWith("#giris")) await page.getByRole("button", { name: "Daxil ol" }).click();
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(500);
    await page.screenshot({ path: `${dir}/${name}-${info.project.name}.jpg`, fullPage: true, type: "jpeg", quality: 72 });
  });
}
