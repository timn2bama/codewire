import { expect, test } from "@playwright/test";

test("unknown routes show the branded 404 page", async ({ page }) => {
  await page.goto("/does-not-exist-xyz");
  await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
    "content",
    /noindex/,
  );
  await expect(
    page.getByRole("link", { name: "All Codewire calculators" }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Voltage Drop calculator" }),
  ).toBeVisible();
});
