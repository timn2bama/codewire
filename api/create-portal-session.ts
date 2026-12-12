import type { VercelRequest, VercelResponse } from "../server/vercelTypes.js";
import type Stripe from "stripe";
import {
  appOrigin,
  getStripe,
  getSupabaseAdmin,
  getUser,
} from "../server/shared.js";

export interface PortalSessionDependencies {
  appOrigin: typeof appOrigin;
  getStripe: typeof getStripe;
  getSupabaseAdmin: typeof getSupabaseAdmin;
  getUser: typeof getUser;
}

const defaultDependencies: PortalSessionDependencies = {
  appOrigin,
  getStripe,
  getSupabaseAdmin,
  getUser,
};

function isMissingStripeResource(error: unknown): boolean {
  return Boolean(
    error &&
      typeof error === "object" &&
      "code" in error &&
      error.code === "resource_missing",
  );
}

/**
 * A stored customer id is safe to open only when Stripe still has that
 * customer and it is not tagged to a different Codewire account. Customers
 * created before owner metadata existed stay usable.
 */
async function customerPortalAllowed(
  stripe: Stripe,
  customerId: string,
  userId: string,
): Promise<"allowed" | "unavailable" | "mismatch"> {
  try {
    const customer = await stripe.customers.retrieve(customerId);
    if ("deleted" in customer && customer.deleted) return "unavailable";
    if (!("metadata" in customer)) return "unavailable";

    const owner = customer.metadata?.supabase_user_id;
    if (owner && owner !== userId) return "mismatch";
    return "allowed";
  } catch (error) {
    if (isMissingStripeResource(error)) return "unavailable";
    throw error;
  }
}

function httpsUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:" || parsed.username || parsed.password) {
      return null;
    }
    return parsed.href;
  } catch {
    return null;
  }
}

function respondInternal(res: VercelResponse, error: unknown): void {
  console.error("Billing portal session creation failed", error);
  res.status(500).json({ error: "Billing portal session creation failed" });
}

/**
 * Opens the Stripe Customer Portal so the signed-in user can manage or cancel
 * their plan. Failure details stay in the server log.
 */
export function createPortalSessionHandler(
  overrides: Partial<PortalSessionDependencies> = {},
) {
  const dependencies = { ...defaultDependencies, ...overrides };

  return async function portalSessionHandler(
    req: VercelRequest,
    res: VercelResponse,
  ): Promise<void> {
    if (req.method !== "POST") {
      res.status(405).json({ error: "Method not allowed" });
      return;
    }

    try {
      const user = await dependencies.getUser(req);
      if (!user) {
        res.status(401).json({ error: "Not signed in" });
        return;
      }

      const admin = dependencies.getSupabaseAdmin();
      const { data: profile, error: profileError } = await admin
        .from("profiles")
        .select("stripe_customer_id")
        .eq("id", user.id)
        .single();

      if (profileError) throw profileError;

      const customerId =
        typeof profile?.stripe_customer_id === "string"
          ? profile.stripe_customer_id.trim()
          : "";
      if (!customerId) {
        res.status(400).json({ error: "No billing account yet" });
        return;
      }

      const stripe = dependencies.getStripe();
      const ownership = await customerPortalAllowed(stripe, customerId, user.id);
      if (ownership === "mismatch") {
        res.status(403).json({
          error: "Billing account does not match this sign-in",
        });
        return;
      }
      if (ownership === "unavailable") {
        res.status(400).json({ error: "Billing account is unavailable" });
        return;
      }

      const session = await stripe.billingPortal.sessions.create({
        customer: customerId,
        return_url: `${dependencies.appOrigin(req)}/account`,
      });
      const url = httpsUrl(session.url);
      if (!url) {
        res.status(502).json({ error: "Billing portal session was unusable" });
        return;
      }

      res.status(200).json({ url });
    } catch (error) {
      respondInternal(res, error);
    }
  };
}

export default createPortalSessionHandler();
