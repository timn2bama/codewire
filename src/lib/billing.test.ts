import { describe, expect, it } from "vitest";
import { secureBillingRedirect } from "./billing";

describe("secureBillingRedirect", () => {
  it("accepts an https Stripe URL", () => {
    expect(
      secureBillingRedirect("https://billing.stripe.com/p/session_test"),
    ).toBe("https://billing.stripe.com/p/session_test");
  });

  it("rejects non-https and credentialed URLs", () => {
    expect(() => secureBillingRedirect("javascript:alert(1)")).toThrow(
      /secure URL|valid URL/,
    );
    expect(() =>
      secureBillingRedirect("http://billing.stripe.com/p/session_test"),
    ).toThrow(/secure URL/);
    expect(() =>
      secureBillingRedirect("https://user:pw@billing.stripe.com/p/session"),
    ).toThrow(/secure URL/);
  });
});
