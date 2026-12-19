import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";

interface RouteMetadataEntry {
  path: string;
  title: string;
  description: string;
}

const routeMetadata = JSON.parse(
  readFileSync(
    new URL("../../src/content/routeMetadata.json", import.meta.url),
    "utf8",
  ),
) as RouteMetadataEntry[];

// /account is wrapped in RequireAuth: a signed-out visitor is redirected to
// /login, so /account's own title is never rendered directly. The loop below
// skips it rather than asserting a title the page cannot show.
const AUTH_GATED_PATHS = new Set(["/account"]);

async function expectMetadata(
  page: import("@playwright/test").Page,
  expected: { title: string; description: string; canonical: string },
) {
  await expect(page).toHaveTitle(expected.title);
  await expect(page.locator('meta[name="description"]')).toHaveAttribute(
    "content",
    expected.description,
  );
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    "href",
    expected.canonical,
  );
}

test("syncs all public route metadata after client navigation", async ({
  page,
}) => {
  await page.goto("/");

  for (const metadata of routeMetadata) {
    if (AUTH_GATED_PATHS.has(metadata.path)) continue;
    await page.evaluate((path) => {
      window.history.pushState({}, "", path);
      window.dispatchEvent(new PopStateEvent("popstate"));
    }, metadata.path);
    await expectMetadata(page, {
      title: metadata.title,
      description: metadata.description,
      canonical: `https://codewire.tools${metadata.path}`,
    });
  }
});

test("keeps route metadata synchronized through client and offline PWA navigation", async ({
  context,
  page,
}) => {
  await page.goto("/");
  await page.getByRole("link", { name: /^Voltage Drop/ }).click();
  await expect(page).toHaveURL(/\/voltage-drop-calculator$/);
  await expectMetadata(page, {
    title: "Voltage Drop Calculator NEC — Codewire",
    description:
      "Voltage drop calculator for the NEC. Check percent drop with the circular-mil method and Chapter 9 Table 8, against the 3% and 5% informational notes to 210.19 and 215.2.",
    canonical: "https://codewire.tools/voltage-drop-calculator",
  });

  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await expect
    .poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller)))
    .toBe(true);

  await context.setOffline(true);
  try {
    await page.goto("/ampacity?load=offline-job", { waitUntil: "domcontentloaded" });
    await expect(page).toHaveURL(/\/wire-ampacity-calculator\?load=offline-job$/);
    await expectMetadata(page, {
      title: "Wire Ampacity Calculator — NEC 310.16 — Codewire",
      description:
        "Wire ampacity calculator for NEC Table 310.16 with 310.15 temperature and bundling adjustments, 110.14(C) termination limits, and 240.4(D) small-conductor caps.",
      canonical: "https://codewire.tools/wire-ampacity-calculator",
    });
  } finally {
    await context.setOffline(false);
  }
});
