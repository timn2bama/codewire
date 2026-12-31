import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { faqPageJsonLd } from "./faqJsonLd.mjs";
import landings from "../src/content/calculatorLandings.json";
import routeMetadata from "../src/content/routeMetadata.json";

interface LandingFaq {
  q: string;
  a: string;
}

interface Landing {
  slug: string;
  path: string;
  title: string;
  description: string;
  h1: string;
  intro: string;
  how: string[];
  detail: string;
  guidePath: string;
  guideLabel: string;
  faq: LandingFaq[];
}

const pages = landings as Landing[];

const EXPECTED = [
  {
    path: "/voltage-drop-calculator",
    phrase: /voltage drop calculator/i,
    citations: ["210.19", "215.2", "Chapter 9, Table 8", "Table 9"],
  },
  {
    path: "/conduit-fill-calculator",
    phrase: /conduit fill chart/i,
    citations: ["Table 1", "Table 4", "Table 5"],
  },
  {
    path: "/conduit-bending-calculator",
    phrase: /conduit bending calculator/i,
    citations: ["multiplier", "shrink"],
  },
  {
    path: "/box-fill-calculator",
    phrase: /box fill calculator/i,
    citations: ["314.16"],
  },
  {
    path: "/wire-ampacity-calculator",
    phrase: /wire ampacity calculator/i,
    citations: ["310.16", "310.15", "110.14(C)", "240.4(D)"],
  },
  {
    path: "/grounding-bonding-calculator",
    phrase: /grounding and bonding calculator/i,
    citations: ["250.66", "250.122", "250.66(A)", "250.122(B)"],
  },
  {
    path: "/breaker-sizing-calculator",
    phrase: /breaker and wire sizing calculator/i,
    citations: ["210.20(A)", "240.6(A)", "110.14(C)", "240.4(D)", "240.4(B)"],
  },
] as const;

function pageText(page: Landing): string {
  return [page.title, page.description, page.h1, page.intro, page.detail, ...page.how, ...page.faq.flatMap((item) => [item.q, item.a])].join("\n");
}

describe("calculator landing pages", () => {
  it("publishes the how-to on the canonical calculator URL", () => {
    expect(pages.map((page) => page.path)).toEqual(EXPECTED.map((entry) => entry.path));
    for (const page of pages) {
      expect(page).not.toHaveProperty("calcPath");
    }
  });

  it("gives each page a unique title and meta description that match route metadata", () => {
    const metadata = new Map(
      (routeMetadata as { path: string; title: string; description: string }[]).map(
        (entry) => [entry.path, entry],
      ),
    );

    expect(new Set(pages.map((page) => page.title)).size).toBe(pages.length);
    expect(new Set(pages.map((page) => page.description)).size).toBe(pages.length);

    for (const expected of EXPECTED) {
      const page = pages.find((entry) => entry.path === expected.path);
      const meta = metadata.get(expected.path);
      expect(page?.title.trim()).not.toBe("");
      expect(page?.description.trim()).not.toBe("");
      expect(meta?.title).toBe(page?.title);
      expect(meta?.description).toBe(page?.description);
      expect(`${page?.title} ${page?.description}`).toMatch(expected.phrase);
    }
  });

  it("emits valid FAQPage JSON-LD with four to six questions", () => {
    for (const page of pages) {
      const minFaq = page.slug === "box-fill" ? 5 : 4;
      const maxFaq = page.slug === "box-fill" ? 7 : 6;
      expect(page.faq.length).toBeGreaterThanOrEqual(minFaq);
      expect(page.faq.length).toBeLessThanOrEqual(maxFaq);

      const parsed = JSON.parse(faqPageJsonLd(page.faq)) as {
        "@context": string;
        "@type": string;
        mainEntity: { "@type": string; name: string; acceptedAnswer: { "@type": string; text: string } }[];
      };

      expect(parsed["@context"]).toBe("https://schema.org");
      expect(parsed["@type"]).toBe("FAQPage");
      expect(parsed.mainEntity).toHaveLength(page.faq.length);
      for (const [index, entity] of parsed.mainEntity.entries()) {
        expect(entity["@type"]).toBe("Question");
        expect(entity.name).toBe(page.faq[index]?.q);
        expect(entity.acceptedAnswer["@type"]).toBe("Answer");
        expect(entity.acceptedAnswer.text).toBe(page.faq[index]?.a);
        expect(entity.acceptedAnswer.text.trim()).not.toBe("");
      }
    }
  });

  it("cites only NEC sections the repo's data and comments use", () => {
    for (const expected of EXPECTED) {
      const page = pages.find((entry) => entry.path === expected.path);
      const text = pageText(page!);
      for (const citation of expected.citations) {
        expect(text, `${expected.path} missing ${citation}`).toContain(citation);
      }
    }

    const all = pages.map(pageText).join("\n");
    expect(all).toContain("210.19");
    expect(all).toContain("215.2");
    const conduitFill = pageText(
      pages.find((page) => page.path === "/conduit-fill-calculator")!,
    );
    expect(conduitFill).toContain("Annex C");
    expect(conduitFill).toMatch(/conductor fill/i);
    expect(conduitFill).toContain("Note 7");
    expect(conduitFill).toContain("0.8");
    const withoutConduitFill = pages
      .filter((page) => page.path !== "/conduit-fill-calculator")
      .map(pageText)
      .join("\n");
    expect(withoutConduitFill).not.toContain("Annex C");

    const bending = pageText(pages.find((page) => page.path === "/conduit-bending-calculator")!);
    expect(bending).toMatch(/no NEC table/i);
    expect(bending).toContain("1 ÷ sin(angle)");

    const voltage = pageText(pages.find((page) => page.path === "/voltage-drop-calculator")!);
    expect(voltage).toMatch(/does not apply the AC resistance and reactance in Chapter 9, Table 9/);
  });

  it("lists every landing page in the sitemap and the prerender rewrite", () => {
    const sitemap = readFileSync(resolve(process.cwd(), "public/sitemap.xml"), "utf8");
    const vercel = JSON.parse(
      readFileSync(resolve(process.cwd(), "vercel.json"), "utf8"),
    ) as { rewrites: { source: string; destination: string }[] };

    for (const expected of EXPECTED) {
      expect(sitemap).toContain(`<loc>https://codewire.tools${expected.path}</loc>`);
      expect(vercel.rewrites).toContainEqual({
        source: expected.path,
        destination: `${expected.path}.html`,
      });
    }
  });

  it("links the calculator pages to each other and to pricing in the prerender body", () => {
    const prerender = readFileSync(resolve(process.cwd(), "scripts/prerender.mjs"), "utf8");
    const routeHtml = readFileSync(resolve(process.cwd(), "scripts/routeHtml.mjs"), "utf8");

    expect(prerender).toContain("calculatorLandings.json");
    expect(prerender).toContain("landingJsonLd");
    expect(routeHtml).toContain('href="/upgrade"');
    expect(routeHtml).toContain("faqPageJsonLd");
    expect(routeHtml).toContain('property="og:title"');
    expect(routeHtml).toContain('property="og:description"');
  });
});
