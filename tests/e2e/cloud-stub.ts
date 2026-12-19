import { expect, type Page } from "@playwright/test";

/**
 * Stubbed Supabase for Playwright. The e2e build points at stub.supabase.co,
 * and these routes answer auth and profile reads so a test can sign in without
 * a live project.
 */

const CLOUD = "**://stub.supabase.co/**";
const USER_ID = "11111111-1111-4111-8111-111111111111";

export const STUB_EMAIL = "stub-pro@example.com";
export const CHECKOUT_URL = "https://checkout.stripe.com/c/pay/stub-session";

function fakeUser() {
  const now = new Date().toISOString();
  return {
    id: USER_ID,
    aud: "authenticated",
    role: "authenticated",
    email: STUB_EMAIL,
    email_confirmed_at: now,
    phone: "",
    confirmed_at: now,
    last_sign_in_at: now,
    app_metadata: { provider: "email", providers: ["email"] },
    user_metadata: {},
    identities: [],
    created_at: now,
    updated_at: now,
  };
}

function fakeSession() {
  const nowSeconds = Math.floor(Date.now() / 1000);
  return {
    access_token: "stub-access-token",
    token_type: "bearer",
    expires_in: 3600,
    expires_at: nowSeconds + 3600,
    refresh_token: "stub-refresh-token",
    user: fakeUser(),
  };
}

/** Answer every Supabase call a signed-in render can make. */
export async function stubCloud(
  page: Page,
  profile: Record<string, unknown> = {
    id: USER_ID,
    status: "free",
    plan: "free",
    current_period_end: null,
  },
) {
  await page.route(CLOUD, async (route) => {
    const url = route.request().url();
    const json = (body: unknown, status = 200) =>
      route.fulfill({
        status,
        contentType: "application/json",
        body: JSON.stringify(body),
      });

    if (url.includes("/auth/v1/token")) return json(fakeSession());
    if (url.includes("/auth/v1/user")) return json(fakeUser());
    if (url.includes("/auth/v1/logout")) return route.fulfill({ status: 204, body: "" });
    if (url.includes("/rest/v1/profiles")) {
      // supabase-js sends Accept: application/vnd.pgrst.object+json for
      // `.single()` and then expects a bare object, not a one-element array.
      const wantsObject = (route.request().headers()["accept"] || "").includes(
        "pgrst.object",
      );
      return json(wantsObject ? profile : [profile]);
    }
    if (url.includes("/rest/v1/")) return json([]);
    return json({});
  });
}

// Entitlement is derived, not read: hasValidEntitlement() requires an
// active/trialing status, a plan of exactly "monthly" or "yearly", and a period
// end still in the future. A row claiming plan "pro" is NOT Pro - it renders the
// billing-recovery state, which is how the first version of this fixture failed.
export const PRO_PROFILE = {
  id: USER_ID,
  status: "active",
  plan: "yearly",
  current_period_end: new Date(Date.now() + 86_400_000).toISOString(),
};

/** Sign in through the real form against the stubbed cloud. */
export async function signInViaForm(page: Page) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(STUB_EMAIL);
  await page.getByLabel("Password").fill("stub-password");
  // "Sign in" labels both the mode toggle and the submit button; the submit one
  // is last in the DOM.
  await page.getByRole("button", { name: "Sign in", exact: true }).last().click();
  await expect(page.getByText("Signed in as")).toBeVisible();
}

/** Save a calculation into a job so a report exists to export. */
export async function createJobWithCalculation(page: Page, name: string) {
  await page.goto("/wire-ampacity-calculator");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Save calculation" })).toBeVisible();
  await page.getByLabel("Job / project name *").fill(name);
  await page.getByRole("button", { name: "Save to job" }).click();
  await expect(page.getByRole("button", { name: "Saved" })).toBeVisible();
}
