import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  CALCULATOR_SITEMAP_PATHS,
  sitemapWithCalculatorLastmod,
} from "./sitemap.mjs";

describe("sitemap lastmod", () => {
  it("stamps each canonical calculator URL with the build date", () => {
    const source = readFileSync(
      resolve(process.cwd(), "public/sitemap.xml"),
      "utf8",
    );
    const stamped = sitemapWithCalculatorLastmod(source, "2026-12-31");
    for (const path of CALCULATOR_SITEMAP_PATHS) {
      expect(stamped).toContain(
        `<loc>https://codewire.tools${path}</loc><lastmod>2026-12-31</lastmod>`,
      );
    }
    expect(stamped).not.toContain(
      "<loc>https://codewire.tools/conduit-fill</loc>",
    );
    expect(stamped).not.toContain("<loc>https://codewire.tools/box-fill</loc>");
  });
});
