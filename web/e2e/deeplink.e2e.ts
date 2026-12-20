import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";

// GitHub Pages answers an unknown path with <repo>/404.html. Here that answer
// is played back for one deep link, to check the whole round trip.
const notFoundPage = readFileSync(new URL("../../404.html", import.meta.url), "utf8");

test("a deep link survives GitHub Pages' 404 page", async ({ page }) => {
  await page.route("**/app/kampaniya/00000000-0000-4000-8000-000000000004?ref=x", (route) =>
    route.fulfill({ status: 404, contentType: "text/html", body: notFoundPage }),
  );
  await page.route("**/assets/go.js", (route) => route.fulfill({ contentType: "text/javascript", body: "" }));
  await page.goto("./kampaniya/00000000-0000-4000-8000-000000000004?ref=x");
  await expect(page).toHaveURL(/\/app\/kampaniya\/00000000-0000-4000-8000-000000000004\?ref=x$/);
  await expect(page.getByRole("link", { name: "Mağazaya get" })).toBeVisible();
});

