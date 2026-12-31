import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import landings from "../src/content/calculatorLandings.json";
import routeMetadata from "../src/content/routeMetadata.json";
import { escapeHtmlText } from "./htmlEscape.mjs";
import { landingBody, landingJsonLd, renderPage } from "./routeHtml.mjs";

const LEGACY = [
  "/voltage-drop",
  "/conduit-fill",
  "/conduit-bending",
  "/box-fill",
  "/ampacity",
] as const;

const CANONICAL = [
  "/voltage-drop-calculator",
  "/conduit-fill-calculator",
  "/conduit-bending-calculator",
  "/box-fill-calculator",
  "/wire-ampacity-calculator",
  "/grounding-bonding-calculator",
  "/breaker-sizing-calculator",
] as const;

interface Redirect {
  source: string;
  destination: string;
  statusCode?: number;
  permanent?: boolean;
}

interface Rewrite {
  source: string;
  destination: string;
}

const vercel = JSON.parse(
  readFileSync(resolve(process.cwd(), "vercel.json"), "utf8"),
) as { redirects?: Redirect[]; rewrites: Rewrite[]; headers: unknown[] };

const sitemap = readFileSync(resolve(process.cwd(), "public/sitemap.xml"), "utf8");
const template = readFileSync(resolve(process.cwd(), "index.html"), "utf8");
const prerender = readFileSync(resolve(process.cwd(), "scripts/prerender.mjs"), "utf8");

describe("canonical calculator URLs", () => {
  it("301s each legacy calculator path and does not prerender it", () => {
    expect(vercel.redirects).toEqual([
      { source: "/voltage-drop", destination: "/voltage-drop-calculator", statusCode: 301 },
      { source: "/conduit-fill", destination: "/conduit-fill-calculator", statusCode: 301 },
      { source: "/conduit-bending", destination: "/conduit-bending-calculator", statusCode: 301 },
      { source: "/box-fill", destination: "/box-fill-calculator", statusCode: 301 },
      { source: "/ampacity", destination: "/wire-ampacity-calculator", statusCode: 301 },
    ]);
    for (const redirect of vercel.redirects ?? []) {
      expect(redirect.permanent).not.toBe(true);
      expect(redirect.statusCode).toBe(301);
    }
    for (const path of LEGACY) {
      expect(vercel.rewrites.map((rule) => rule.source)).not.toContain(path);
      expect(prerender).not.toContain(`path: "${path}"`);
    }
  });

  it("keeps prerender rewrites for the canonical calculator HTML", () => {
    for (const path of CANONICAL) {
      expect(vercel.rewrites).toContainEqual({
        source: path,
        destination: `${path}.html`,
      });
    }
    expect(vercel.rewrites).toContainEqual({
      source: "/wire-size-chart",
      destination: "/wire-size-chart.html",
    });
    expect(vercel.rewrites).toContainEqual({
      source: "/upgrade",
      destination: "/upgrade.html",
    });
  });

  it("lists only the canonical calculator URLs in the sitemap", () => {
    for (const path of CANONICAL) {
      expect(sitemap).toContain(`<loc>https://codewire.tools${path}</loc>`);
    }
    for (const path of LEGACY) {
      expect(sitemap).not.toContain(`<loc>https://codewire.tools${path}</loc>`);
    }
    expect(sitemap).toContain("<loc>https://codewire.tools/wire-size-chart</loc>");
    expect(sitemap).toContain("<loc>https://codewire.tools/voltage-drop-guide</loc>");
    expect(sitemap).toContain("<loc>https://codewire.tools/conduit-fill-guide</loc>");
    expect(sitemap).toContain("<loc>https://codewire.tools/box-fill-guide</loc>");
    expect(sitemap).toContain("<loc>https://codewire.tools/conduit-bending-guide</loc>");
    expect(sitemap).toContain("<loc>https://codewire.tools/codewire-vs-uglys</loc>");
    expect(sitemap).toContain("<loc>https://codewire.tools/upgrade</loc>");
    expect(sitemap).not.toContain("<loc>https://codewire.tools/pricing</loc>");
  });

  it("does not give the legacy paths their own canonical metadata", () => {
    const paths = (routeMetadata as { path: string }[]).map((entry) => entry.path);
    for (const path of LEGACY) expect(paths).not.toContain(path);
    for (const path of CANONICAL) expect(paths).toContain(path);
  });

  it("prerenders title, self-canonical, and FAQPage JSON-LD on each calculator", () => {
    for (const page of landings as {
      path: string;
      title: string;
      description: string;
      faq: { q: string; a: string }[];
    }[]) {
      const html = renderPage(template, {
        title: page.title,
        desc: page.description,
        path: page.path,
        ldStr: landingJsonLd(page),
        body: landingBody(page, landings, "<h2>NEC reference tables</h2><table><thead><tr><th>Size</th></tr></thead><tbody><tr><td>12</td></tr></tbody></table>"),
      });
      const jsonLd = JSON.parse(
        html.match(
          /<script type="application\/ld\+json">([\s\S]*?)<\/script>/,
        )?.[1] ?? "null",
      ) as { "@type": string; mainEntity?: { name: string }[] }[];

      expect(html).toContain(`<title>${escapeHtmlText(page.title)}</title>`);
      expect(html).toContain(
        `<link rel="canonical" href="https://codewire.tools${page.path}" />`,
      );
      expect(html).toContain(`<meta property="og:title" content="`);
      expect(html).toContain(`<meta property="og:url" content="https://codewire.tools${page.path}" />`);
      expect(jsonLd.map((entry) => entry["@type"])).toEqual([
        "WebApplication",
        "BreadcrumbList",
        "FAQPage",
      ]);
      expect(jsonLd[2]?.mainEntity?.map((item) => item.name)).toEqual(
        page.faq.map((item) => item.q),
      );
      const crumbs = jsonLd[1] as {
        itemListElement?: { item: string }[];
      };
      expect(crumbs.itemListElement?.map((item) => item.item)).toEqual([
        "https://codewire.tools/",
        `https://codewire.tools${page.path}`,
      ]);
      expect(html).not.toContain('href="/voltage-drop"');
      expect(html).not.toContain('href="/conduit-fill"');
      expect(html).not.toContain('href="/conduit-bending"');
      expect(html).not.toContain('href="/box-fill"');
      expect(html).not.toContain('href="/ampacity"');
    }
  });

  it("keeps the strict CSP", () => {
    const headers = vercel.headers as { headers: { key: string; value: string }[] }[];
    const csp = headers
      .flatMap((group) => group.headers)
      .find((header) => header.key === "Content-Security-Policy")?.value;
    expect(csp).toBeTruthy();
    expect(csp).not.toContain("unsafe-inline");
    expect(csp).not.toContain("unsafe-eval");
  });
});
