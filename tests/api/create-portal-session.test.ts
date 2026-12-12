import type { SupabaseClient } from "@supabase/supabase-js";
import type { VercelRequest, VercelResponse } from "../../server/vercelTypes.js";
import type Stripe from "stripe";
import { describe, expect, it, vi } from "vitest";
import { createPortalSessionHandler } from "../../api/create-portal-session";

const USER = { id: "user_test", email: "user@example.com" };

function request(method = "POST"): VercelRequest {
  return {
    method,
    headers: { host: "codewire.tools" },
    body: {},
  } as VercelRequest;
}

function response() {
  const res = {} as VercelResponse;
  const status = vi.fn(() => res);
  const json = vi.fn(() => res);
  Object.assign(res, { status, json });
  return { res, status, json };
}

function profileResult(
  customerId: string | null,
  error: { message: string } | null = null,
) {
  return {
    data: error ? null : { stripe_customer_id: customerId },
    error,
  };
}

function handler(options: {
  user?: { id: string; email: string | null } | null;
  profile?: { data: unknown; error: { message: string } | null };
  customer?: Stripe.Customer | Stripe.DeletedCustomer | Error;
  sessionUrl?: string;
}) {
  const create = vi.fn(async () => ({ url: options.sessionUrl ?? "https://billing.stripe.com/p/session_test" }));
  const retrieve = vi.fn(async () => {
    if (options.customer instanceof Error) throw options.customer;
    return options.customer;
  });
  const single = vi.fn(async () => options.profile);
  const from = vi.fn(() => ({
    select: () => ({ eq: () => ({ single }) }),
  }));

  const portal = createPortalSessionHandler({
    appOrigin: () => "https://codewire.tools",
    getUser: async () => options.user ?? null,
    getSupabaseAdmin: () =>
      ({ from }) as unknown as SupabaseClient,
    getStripe: () =>
      ({
        customers: { retrieve },
        billingPortal: { sessions: { create } },
      }) as unknown as Stripe,
  });

  return { portal, create, retrieve };
}

describe("billing portal session", () => {
  it("rejects non-POST requests", async () => {
    const { portal } = handler({});
    const { res, status, json } = response();

    await portal(request("GET"), res);

    expect(status).toHaveBeenCalledWith(405);
    expect(json).toHaveBeenCalledWith({ error: "Method not allowed" });
  });

  it("requires a signed-in user", async () => {
    const { portal, create } = handler({ user: null });
    const { res, status } = response();

    await portal(request(), res);

    expect(status).toHaveBeenCalledWith(401);
    expect(create).not.toHaveBeenCalled();
  });

  it("does not open a portal when the profile has no customer", async () => {
    const { portal, create } = handler({
      user: USER,
      profile: profileResult(null),
    });
    const { res, status, json } = response();

    await portal(request(), res);

    expect(status).toHaveBeenCalledWith(400);
    expect(json).toHaveBeenCalledWith({ error: "No billing account yet" });
    expect(create).not.toHaveBeenCalled();
  });

  it("hides profile lookup failures from the client", async () => {
    const { portal, create } = handler({
      user: USER,
      profile: profileResult(null, {
        message: "SUPABASE_SERVICE_ROLE_KEY connection failed",
      }),
    });
    const { res, status, json } = response();

    await portal(request(), res);

    expect(status).toHaveBeenCalledWith(500);
    expect(json).toHaveBeenCalledWith({
      error: "Billing portal session creation failed",
    });
    expect(JSON.stringify(json.mock.calls)).not.toContain(
      "SUPABASE_SERVICE_ROLE_KEY",
    );
    expect(create).not.toHaveBeenCalled();
  });

  it("refuses a customer tagged to a different account", async () => {
    const { portal, create } = handler({
      user: USER,
      profile: profileResult("cus_other"),
      customer: {
        id: "cus_other",
        object: "customer",
        metadata: { supabase_user_id: "user_other" },
      } as Stripe.Customer,
    });
    const { res, status, json } = response();

    await portal(request(), res);

    expect(status).toHaveBeenCalledWith(403);
    expect(json).toHaveBeenCalledWith({
      error: "Billing account does not match this sign-in",
    });
    expect(create).not.toHaveBeenCalled();
  });

  it("returns a secure portal URL for the signed-in user's customer", async () => {
    const { portal, create } = handler({
      user: USER,
      profile: profileResult("cus_test"),
      customer: {
        id: "cus_test",
        object: "customer",
        metadata: { supabase_user_id: USER.id },
      } as Stripe.Customer,
    });
    const { res, status, json } = response();

    await portal(request(), res);

    expect(create).toHaveBeenCalledWith({
      customer: "cus_test",
      return_url: "https://codewire.tools/account",
    });
    expect(status).toHaveBeenCalledWith(200);
    expect(json).toHaveBeenCalledWith({
      url: "https://billing.stripe.com/p/session_test",
    });
  });

  it("still opens customers that predate owner metadata", async () => {
    const { portal, create } = handler({
      user: USER,
      profile: profileResult("cus_legacy"),
      customer: {
        id: "cus_legacy",
        object: "customer",
        metadata: {},
      } as Stripe.Customer,
    });
    const { res, status } = response();

    await portal(request(), res);

    expect(status).toHaveBeenCalledWith(200);
    expect(create).toHaveBeenCalled();
  });

  it("does not open a deleted customer", async () => {
    const { portal, create } = handler({
      user: USER,
      profile: profileResult("cus_deleted"),
      customer: {
        id: "cus_deleted",
        object: "customer",
        deleted: true,
      } as Stripe.DeletedCustomer,
    });
    const { res, status, json } = response();

    await portal(request(), res);

    expect(status).toHaveBeenCalledWith(400);
    expect(json).toHaveBeenCalledWith({
      error: "Billing account is unavailable",
    });
    expect(create).not.toHaveBeenCalled();
  });

  it("rejects a non-https portal URL", async () => {
    const { portal } = handler({
      user: USER,
      profile: profileResult("cus_test"),
      customer: {
        id: "cus_test",
        object: "customer",
        metadata: { supabase_user_id: USER.id },
      } as Stripe.Customer,
      sessionUrl: "http://billing.stripe.com/p/session_test",
    });
    const { res, status, json } = response();

    await portal(request(), res);

    expect(status).toHaveBeenCalledWith(502);
    expect(json).toHaveBeenCalledWith({
      error: "Billing portal session was unusable",
    });
  });
});
