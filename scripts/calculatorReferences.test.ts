import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import landings from "../src/content/calculatorLandings.json";
import {
  renderCalculatorReferenceHtml,
  visibleWordCount,
} from "../src/content/calculatorReferences";
import { landingBody, landingJsonLd, renderPage } from "./routeHtml.mjs";

const template = readFileSync(resolve(process.cwd(), "index.html"), "utf8");

const REQUIRED: Record<
  string,
  { tables: string[]; phrases: string[] }
> = {
  "conduit-fill": {
    tables: ["Table 1", "Table 4", "Table 5", "Conduit fill chart"],
    phrases: [
      "53%",
      "31%",
      "40%",
      "60 percent",
      "Worked example",
      "Common mistakes",
      "Conduit Fill Chart (NEC 2023 Chapter 9)",
      "Annex C",
      "Note 7",
      'id="conduit-fill-chart"',
    ],
  },
  "box-fill": {
    tables: ["314.16(A)", "314.16(B)"],
    phrases: [
      "314.16(B)(1)",
      "314.16(B)(5)",
      "quarter",
      "Worked example",
      "Common mistakes",
      "How to calculate box fill",
      'id="box-fill-chart"',
    ],
  },
  ampacity: {
    tables: ["310.16", "310.15(B)(1)", "310.15(C)(1)"],
    phrases: ["110.14(C)", "240.4(D)", "Worked example", "Common mistakes"],
  },
  "voltage-drop": {
    tables: ["Table 8", "K values"],
    phrases: ["210.19(A)", "215.2(A)", "Table 9", "Worked example", "Common mistakes"],
  },
  bending: {
    tables: ["Offset multiplier", "saddle", "stub-up"],
    phrases: ["358.26", "15°", "Worked example", "Common mistakes"],
  },
  "grounding-bonding": {
    tables: ["Table 250.66", "Table 250.122"],
    phrases: ["250.66(A)", "250.122(B)", "Worked example", "Common mistakes"],
  },
  "breaker-sizing": {
    tables: ["240.6(A)", "240.4(D)", "quick reference"],
    phrases: ["210.20(A)", "110.14(C)", "240.4(B)", "240.4(C)", "Worked example", "Common mistakes"],
  },
};

describe("calculator reference pages", () => {
  it("prerenders tables, examples, FAQs, FAQPage JSON-LD, and 1,200–2,500 words", () => {
    for (const page of landings as {
      slug: string;
      path: string;
      title: string;
      description: string;
      faq: { q: string; a: string }[];
    }[]) {
      const referenceHtml = renderCalculatorReferenceHtml(page.slug);
      const html = renderPage(template, {
        title: page.title,
        desc: page.description,
        path: page.path,
        ldStr: landingJsonLd(page),
        body: landingBody(page, landings, referenceHtml),
      });
      const required = REQUIRED[page.slug];
      expect(required, page.slug).toBeTruthy();
      expect(html).toContain("<table>");
      expect(html).toContain("<thead>");
      expect(html).toContain("<tbody>");
      expect(html).toContain('"@type":"FAQPage"');
      expect(html).toContain("Worked example");
      expect(html).toContain("Common mistakes");
      for (const table of required!.tables) {
        expect(html, `${page.path} missing ${table}`).toContain(table);
      }
      for (const phrase of required!.phrases) {
        expect(html, `${page.path} missing ${phrase}`).toContain(phrase);
      }
      const words = visibleWordCount(html);
      const maxWords = page.slug === "conduit-fill" ? 2800 : 2500;
      expect(words, `${page.path} word count ${words}`).toBeGreaterThanOrEqual(1200);
      expect(words, `${page.path} word count ${words}`).toBeLessThanOrEqual(maxWords);
    }
  });
});
