import { expect, test } from "@playwright/test";

test("sign-in window: e-mail code, then saved items move to the account", async ({ page }, info) => {
  await page.goto("./");
  // Save a deal while signed out: it stays in this browser.
  const card = page.locator("section[aria-labelledby='row-biggest'] .deal-card").first();
  const title = (await card.locator(".deal-title").textContent())!;
  await card.getByRole("button", { name: /yadda saxlayın/ }).click();
  if (info.project.name === "desktop") await expect(page.locator(".nav-count")).toHaveText("1");

  await page.getByRole("button", { name: "Daxil ol" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("heading", { name: "Dropy.az-a daxil olun" })).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Google ilə davam edin" })).toBeVisible();
  await dialog.getByLabel("E-poçt").fill("test@numune.az");
  await dialog.getByRole("button", { name: "Kodu göndərin" }).click();
  await dialog.getByLabel("Kod").fill("000000");
  await dialog.getByRole("button", { name: "Daxil olun" }).click();
  await expect(dialog.getByRole("alert")).toContainText("Kod səhvdir");
  await dialog.getByLabel("Kod").fill("123456");
  await dialog.getByRole("button", { name: "Daxil olun" }).click();
  await expect(dialog).toBeHidden();

  await page.goto("./yaddas");
  await expect(page.locator(".deal-card .deal-title").first()).toHaveText(title);
  await expect(page.getByText("yalnız bu brauzerdə")).toHaveCount(0);
});

test("follow a store and see it in Yaddaş", async ({ page }) => {
  await page.goto("./magaza/gilas-kosmetika");
  await page.getByRole("button", { name: "Gilas Kosmetika: izləyin" }).click();
  await expect(page.getByRole("button", { name: "Gilas Kosmetika: izləməni dayandırın" })).toBeVisible();
  await page.goto("./yaddas?bolme=magazalar");
  await expect(page.locator(".store-card b")).toHaveText(["Gilas Kosmetika"]);
});

test("profile asks to sign in, and lists app-only features once signed in", async ({ page }) => {
  await page.goto("./profil");
  await page.getByRole("main").getByRole("button", { name: "Daxil olun" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("E-poçt").fill("a@b.az");
  await dialog.getByRole("button", { name: "Kodu göndərin" }).click();
  await dialog.getByLabel("Kod").fill("123456");
  await dialog.getByRole("button", { name: "Daxil olun" }).click();
  await expect(page.getByText("a@b.az").first()).toBeVisible();
  await expect(page.getByText("Dropy.az tətbiqindədir")).toBeVisible();
  await expect(page.getByRole("button", { name: "Hesabı sil" })).toBeVisible();
});
