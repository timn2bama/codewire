import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

interface Redirect {
  source: string;
  destination: string;
  statusCode?: number;
}

interface Rewrite {
  source: string;
  destination: string;
}

const vercel = JSON.parse(
  readFileSync(resolve(process.cwd(), "vercel.json"), "utf8"),
) as { redirects: Redirect[]; rewrites: Rewrite[] };

const VALID_STATIC = [
  "/",
  "/about",
  "/upgrade",
  "/login",
  "/account",
  "/jobs",
  "/terms",
  "/privacy",
  "/voltage-drop-calculator",
  "/conduit-fill-calculator",
  "/conduit-bending-calculator",
  "/box-fill-calculator",
  "/wire-ampacity-calculator",
  "/grounding-bonding-calculator",
  "/breaker-sizing-calculator",
  "/voltage-drop-guide",
  "/conduit-fill-guide",
  "/box-fill-guide",
  "/conduit-bending-guide",
  "/wire-size-chart",
  "/codewire-vs-uglys",
] as const;

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function rewriteMatches(source: string, path: string): boolean {
  if (source === path) return true;
  const pattern = source
    .split("/")
    .map((segment) =>
      segment.startsWith(":") ? "[^/]+" : escapeRegExp(segment),
    )
    .join("/");
  return new RegExp(`^${pattern}$`).test(path);
}

function isServed(path: string): boolean {
  if (path === "/") return true;
  return vercel.rewrites.some((rule) => rewriteMatches(rule.source, path));
}

describe("vercel routing", () => {
  it("does not rewrite unknown paths onto the SPA shell", () => {
    expect(vercel.rewrites.map((rule) => rule.source)).not.toContain(
      "/((?!api/).*)",
    );
    expect(isServed("/does-not-exist-xyz")).toBe(false);
  });

  it("301s the five legacy calculator URLs", () => {
    expect(vercel.redirects).toEqual([
      {
        source: "/voltage-drop",
        destination: "/voltage-drop-calculator",
        statusCode: 301,
      },
      {
        source: "/conduit-fill",
        destination: "/conduit-fill-calculator",
        statusCode: 301,
      },
      {
        source: "/conduit-bending",
        destination: "/conduit-bending-calculator",
        statusCode: 301,
      },
      { source: "/box-fill", destination: "/box-fill-calculator", statusCode: 301 },
      {
        source: "/ampacity",
        destination: "/wire-ampacity-calculator",
        statusCode: 301,
      },
    ]);
  });

  it("rewrites every valid static and dynamic app route", () => {
    for (const path of VALID_STATIC) {
      expect(isServed(path), path).toBe(true);
    }
    expect(isServed("/jobs/job-legacy")).toBe(true);
    expect(isServed("/jobs/job-legacy/report")).toBe(true);
  });
});
