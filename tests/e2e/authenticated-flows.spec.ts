import { expect, test } from "@playwright/test";
import {
  CHECKOUT_URL,
  PRO_PROFILE,
  STUB_EMAIL,
  createJobWithCalculation,
  signInViaForm,
  stubCloud,
} from "./cloud-stub";

/**
 * Coverage for the surfaces that the audit could never verify: the sign-in
 * redirect, the signed-in account shell, the entitlement the upgrade page
 * derives from it, the Stripe Checkout hand-off, and the PDF/print export.
 *
 * Two things made these unreachable before. The shipped build carries no
 * Supabase config in CI, so `useAuth().cloudEnabled` was false and the app
 * rendered "Accounts aren't set up in this build yet" instead of the form; and
 * there was no way to obtain a session without a real project and real users.
 *
 * playwright.config.ts therefore builds the e2e artifact with placeholder
 * VITE_SUPABASE_* values, and every cloud call is stubbed here. That exercises
 * the application's own wiring - form -> supabase-js -> session -> entitlement
 * -> checkout request - without credentials, secrets, or a live backend. The
 * real backend is still covered by `npm run test:staging` against staging.
 */

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => localStorage.clear());
});

test("sends a signed-out visitor from /account to sign-in and keeps the return path", async ({
  page,
}) => {
  await page.goto("/account");

  await expect(page).toHaveURL(/\/login\?next=%2Faccount$/);
  await expect(page.getByRole("heading", { level: 1, name: "Account" })).toBeVisible();
  await expect(page.getByLabel("Email")).toBeVisible();
});

test("signs in against a stubbed cloud and renders the signed-in account shell", async ({
  page,
}) => {
  await stubCloud(page);
  await signInViaForm(page);

  await expect(page.getByText(STUB_EMAIL)).toBeVisible();
  await expect(page.getByRole("button", { name: "Sign out" })).toBeVisible();
  // The signed-out call to action must be gone once a session exists.
  await expect(page.getByRole("button", { name: "Continue with Google" })).toHaveCount(0);
});

test("a Pro profile unlocks the manage-plan state instead of checkout", async ({ page }) => {
  await stubCloud(page, PRO_PROFILE);
  await signInViaForm(page);

  await page.goto("/upgrade");

  // A Pro account gets the "you're on Pro" state with a route to manage it, and
  // never the checkout CTA a free account sees.
  await expect(page.getByText("You're on Pro")).toBeVisible();
  await expect(page.getByRole("link", { name: /Manage your plan/ })).toHaveAttribute(
    "href",
    "/account",
  );
  await expect(
    page.getByRole("button", { name: "Continue to secure checkout" }),
  ).toHaveCount(0);
});

test("starts Stripe Checkout for the chosen plan and follows the returned URL", async ({
  page,
}) => {
  await stubCloud(page);
  await signInViaForm(page);

  const checkoutRequest: { plan?: string; authorization?: string } = {};
  await page.route("**/api/create-checkout-session", async (route) => {
    const request = route.request();
    const body = request.postDataJSON() as { plan?: string };
    checkoutRequest.plan = body?.plan;
    checkoutRequest.authorization = request.headers()["authorization"];
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ url: CHECKOUT_URL }),
    });
  });
  // Keep the assertion on the request; the redirect target itself is stubbed so
  // the suite never depends on Stripe being reachable.
  await page.route(CHECKOUT_URL, (route) =>
    route.fulfill({ status: 200, contentType: "text/html", body: "<h1>Stub Stripe Checkout</h1>" }),
  );

  await page.goto("/upgrade");
  await page.getByRole("button", { name: /Yearly/ }).click();
  await page.getByRole("button", { name: "Continue to secure checkout" }).click();

  await expect.poll(() => checkoutRequest?.plan).toBe("yearly");
  expect(checkoutRequest?.authorization).toBe("Bearer stub-access-token");
  await expect(page).toHaveURL(CHECKOUT_URL);
});

test("gates the report export behind Pro and points a free account at checkout", async ({
  page,
}) => {
  await stubCloud(page);
  await signInViaForm(page);
  await createJobWithCalculation(page, "Report Export Probe");

  await page.goto("/jobs");
  await page.getByRole("link", { name: /Report Export Probe/ }).click();

  const gate = page.getByRole("link", { name: /Export PDF/ });
  await expect(gate).toHaveText(/Pro/);
  await expect(gate).toHaveAttribute("href", "/upgrade");
});

test("a free account that opens the report URL sees the upgrade path, not the print view", async ({
  page,
}) => {
  await stubCloud(page);
  await signInViaForm(page);
  await createJobWithCalculation(page, "Direct Report Probe");

  await page.goto("/jobs");
  await page.getByRole("link", { name: /Direct Report Probe/ }).click();
  const jobUrl = page.url();
  await page.goto(`${jobUrl}/report`);

  await expect(page.getByText("PDF export is a Pro feature.")).toBeVisible();
  await expect(page.getByRole("link", { name: /Export PDF \(Pro\)/ })).toHaveAttribute(
    "href",
    "/upgrade",
  );
  await expect(page.getByRole("button", { name: /Print \/ Save as PDF/ })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Codewire — Job Report" })).toHaveCount(0);
});

test("exports a Pro job report through the print dialog", async ({ page }) => {
  await stubCloud(page, PRO_PROFILE);
  await signInViaForm(page);
  await createJobWithCalculation(page, "Report Export Probe");

  await page.goto("/jobs");
  await page.getByRole("link", { name: /Report Export Probe/ }).click();
  await page.getByRole("link", { name: "Export PDF report" }).click();

  await expect(page).toHaveURL(/\/jobs\/.+\/report$/);
  await expect(page.getByRole("heading", { name: "Codewire — Job Report" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Report Export Probe" })).toBeVisible();

  // The export is the browser's print pipeline, so the only thing worth
  // asserting is that the button reaches window.print() - headless Chromium can
  // never produce the PDF itself. The report's own contents are asserted above.
  await page.evaluate(() => {
    (window as unknown as { __prints: number }).__prints = 0;
    window.print = () => {
      (window as unknown as { __prints: number }).__prints += 1;
    };
  });
  await page.getByRole("button", { name: /Print \/ Save as PDF/ }).click();
  expect(
    await page.evaluate(() => (window as unknown as { __prints: number }).__prints),
  ).toBe(1);
});
