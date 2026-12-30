import { expect, test } from "@playwright/test";

test("serves installable manifest icons and the Apple touch icon", async ({
  page,
  request,
}) => {
  await page.goto("/");
  await expect(
    page.locator('link[rel="apple-touch-icon"][href="/apple-touch-icon.png"]'),
  ).toHaveAttribute("sizes", "180x180");

  const manifestResponse = await request.get("/manifest.webmanifest");
  expect(manifestResponse.ok()).toBeTruthy();
  expect(manifestResponse.headers()["content-type"] ?? "").toMatch(
    /json|manifest/,
  );
  const manifest = (await manifestResponse.json()) as {
    icons: { src: string; sizes: string; type: string; purpose?: string }[];
  };
  const icons = manifest.icons;
  expect(icons).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        src: "icon-192.png",
        sizes: "192x192",
        type: "image/png",
      }),
      expect.objectContaining({
        src: "icon-512.png",
        sizes: "512x512",
        type: "image/png",
      }),
      expect.objectContaining({
        src: "icon-512-maskable.png",
        sizes: "512x512",
        purpose: "maskable",
      }),
    ]),
  );

  for (const path of [
    "/icon-192.png",
    "/icon-512.png",
    "/icon-512-maskable.png",
    "/apple-touch-icon.png",
  ]) {
    const response = await request.get(path);
    expect(response.status(), path).toBe(200);
    expect(response.headers()["content-type"], path).toMatch(/image\/png/);
  }
});

test("robots.txt lets crawlers fetch app-internal routes", async ({
  request,
}) => {
  const response = await request.get("/robots.txt");
  expect(response.status()).toBe(200);
  const body = await response.text();
  expect(body).not.toMatch(/Disallow:\s*\/account/);
  expect(body).not.toMatch(/Disallow:\s*\/jobs/);
  expect(body).not.toMatch(/Disallow:\s*\/login/);
  expect(body).toContain("Sitemap: https://codewire.tools/sitemap.xml");
  expect(body).toContain("User-agent: GPTBot");
});

test("sets noindex on app-internal pages and restores index on public pages", async ({
  page,
  request,
}) => {
  for (const path of ["/jobs", "/login", "/account", "/jobs/test-id"]) {
    const response = await request.get(path);
    expect(response.status(), path).toBe(200);
    const robotsHeader = response.headers()["x-robots-tag"];
    if (robotsHeader) {
      expect(robotsHeader, path).toMatch(/noindex,\s*nofollow/);
    }
    await page.goto(path);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
      "content",
      "noindex, nofollow",
    );
  }

  await page.goto("/jobs");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
    "content",
    "noindex, nofollow",
  );
  await page.getByRole("link", { name: "Back to calculators" }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
    "content",
    "index, follow",
  );
});

test("shows a sample PDF job report on upgrade and opens a keyboard-dismissible preview", async ({
  page,
}) => {
  await page.goto("/upgrade");
  const preview = page.getByRole("button", { name: /View sample report/i });
  await expect(preview).toBeVisible();
  await expect(
    page.getByRole("img", {
      name: /Sample Codewire PDF job report/i,
    }),
  ).toBeVisible();

  await preview.click();
  const dialog = page.getByRole("dialog", { name: "Sample PDF job report" });
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
});

test("shows the PDF report teaser beside a completed calculation", async ({
  page,
}) => {
  await page.goto("/voltage-drop-calculator");
  const teaser = page.getByRole("link", { name: "Export PDF report (Pro)" });
  await expect(teaser).toBeVisible();
  await expect(teaser).toHaveAttribute("href", "/upgrade");
});
