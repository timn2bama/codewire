import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

function read(relativePath: string): string {
  return readFileSync(resolve(process.cwd(), relativePath), "utf8");
}

function robotsRulesFor(agent: string, robots: string): string[] {
  const rules: string[] = [];
  let current: string | null = null;
  for (const raw of robots.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const match = /^User-agent:\s*(.+)$/i.exec(line);
    if (match) {
      current = match[1];
      continue;
    }
    if (current === agent) rules.push(line);
  }
  return rules;
}

describe("PWA install assets", () => {
  it("ships the PNG icons installability requires", () => {
    for (const file of [
      "public/icon-192.png",
      "public/icon-512.png",
      "public/icon-512-maskable.png",
      "public/apple-touch-icon.png",
    ]) {
      expect(existsSync(resolve(process.cwd(), file)), file).toBe(true);
    }
  });

  it("lists PNG icons in the VitePWA manifest", () => {
    const config = read("vite.config.ts");
    expect(config).toContain('src: "icon-192.png"');
    expect(config).toContain('sizes: "192x192"');
    expect(config).toContain('src: "icon-512.png"');
    expect(config).toContain('src: "icon-512-maskable.png"');
    expect(config).toContain('purpose: "maskable"');
    expect(config).toContain("apple-touch-icon.png");
  });

  it("links the Apple touch icon from the HTML shell", () => {
    expect(read("index.html")).toContain(
      '<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />',
    );
  });
});

describe("robots.txt crawl rules", () => {
  const robots = read("public/robots.txt");

  it("lets every crawler fetch app-internal routes so noindex can be observed", () => {
    const star = robotsRulesFor("*", robots);
    expect(star).toContain("Allow: /");
    expect(star).not.toContain("Disallow: /account");
    expect(star).not.toContain("Disallow: /jobs");
    expect(star).not.toContain("Disallow: /login");
    expect(robots).not.toMatch(/Disallow:\s*\/account/);
    expect(robots).not.toMatch(/Disallow:\s*\/jobs/);
    expect(robots).not.toMatch(/Disallow:\s*\/login/);
  });

  it("keeps AI crawler Allow blocks and the sitemap", () => {
    for (const agent of [
      "GPTBot",
      "OAI-SearchBot",
      "ChatGPT-User",
      "ClaudeBot",
      "anthropic-ai",
      "Claude-Web",
      "PerplexityBot",
      "Google-Extended",
      "Applebot-Extended",
      "CCBot",
    ]) {
      expect(robotsRulesFor(agent, robots), agent).toContain("Allow: /");
      expect(robotsRulesFor(agent, robots), agent).not.toContain(
        "Disallow: /account",
      );
    }
    expect(robots).toContain("Sitemap: https://codewire.tools/sitemap.xml");
  });
});

describe("app-internal X-Robots-Tag headers", () => {
  const vercel = JSON.parse(read("vercel.json")) as {
    headers: { source: string; headers: { key: string; value: string }[] }[];
  };

  it("sends noindex, nofollow on account, login, jobs, and job detail routes", () => {
    for (const source of ["/account", "/login", "/jobs", "/jobs/(.*)"]) {
      const rule = vercel.headers.find((entry) => entry.source === source);
      expect(rule, source).toBeDefined();
      expect(rule?.headers).toContainEqual({
        key: "X-Robots-Tag",
        value: "noindex, nofollow",
      });
    }
  });

  it("keeps the site-wide CSP and security headers on the catch-all rule", () => {
    const catchAll = vercel.headers.find((entry) => entry.source === "/(.*)");
    expect(catchAll).toBeDefined();
    const keys = catchAll?.headers.map((header) => header.key) ?? [];
    expect(keys).toEqual(
      expect.arrayContaining([
        "Content-Security-Policy",
        "X-Frame-Options",
        "X-Content-Type-Options",
        "Referrer-Policy",
        "Permissions-Policy",
        "Strict-Transport-Security",
      ]),
    );
    const csp = catchAll?.headers.find(
      (header) => header.key === "Content-Security-Policy",
    )?.value;
    expect(csp).toContain("script-src 'self'");
    expect(csp).not.toContain("'unsafe-inline'");
    expect(csp).not.toContain("'unsafe-eval'");
  });
});
