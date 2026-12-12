import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

interface Header {
  key: string;
  value: string;
}

const config = JSON.parse(readFileSync(new URL("../vercel.json", import.meta.url), "utf8")) as {
  headers: { headers: Header[] }[];
};

function header(name: string): string {
  const match = config.headers
    .flatMap((group) => group.headers)
    .find((item) => item.key === name);
  if (!match) throw new Error(`missing header ${name}`);
  return match.value;
}

describe("security headers", () => {
  it("enforces a CSP without unsafe-inline scripts", () => {
    const csp = header("Content-Security-Policy");

    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("script-src 'self' https://va.vercel-scripts.com");
    expect(csp).not.toContain("'unsafe-inline'");
    expect(csp).not.toContain("'unsafe-eval'");
    expect(csp).toContain("style-src 'self'");
    expect(csp).toContain("https://*.supabase.co");
    expect(csp).toContain("wss://*.supabase.co");
    expect(csp).toContain("worker-src 'self'");
    expect(csp).toContain("manifest-src 'self'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("frame-src 'none'");
    expect(csp).toContain("https://vitals.vercel-insights.com");
  });

  it("sends the other browser hardening headers", () => {
    expect(header("X-Frame-Options")).toBe("DENY");
    expect(header("X-Content-Type-Options")).toBe("nosniff");
    expect(header("Referrer-Policy")).toBe("strict-origin-when-cross-origin");
    expect(header("Permissions-Policy")).toContain("camera=()");
    expect(header("Strict-Transport-Security")).toContain("max-age=63072000");
  });
});
