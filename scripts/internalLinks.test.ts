import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";

const LEGACY = [
  "/voltage-drop",
  "/conduit-fill",
  "/conduit-bending",
  "/box-fill",
  "/ampacity",
] as const;

const ALLOWED_FILES = new Set([
  "vercel.json",
  "src/lib/calculatorRoutes.ts",
  "src/lib/calculatorRoutes.test.ts",
  "src/App.tsx",
  "scripts/canonicalRoutes.test.ts",
  "scripts/routingConfig.test.ts",
  "scripts/internalLinks.test.ts",
  "scripts/sitemap.test.ts",
  "scripts/conduitFillChart.test.ts",
  "tests/e2e/canonical-calculators.spec.ts",
  "src/pages/JobReport.test.tsx",
  "src/lib/cloudSync.test.ts",
  "src/lib/dataBackup.test.ts",
  "src/lib/jobs.storage.test.ts",
]);

function walk(dir: string, files: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    if (entry === "node_modules" || entry === "dist" || entry === ".git") continue;
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) walk(path, files);
    else files.push(path);
  }
  return files;
}

function hasLegacyHref(contents: string, path: string): boolean {
  const escaped = path.replace("/", "\\/");
  return (
    new RegExp(
      `(href|to|calcPath|path|url)\\s*[:=]\\s*["']${escaped}["']`,
    ).test(contents) ||
    new RegExp(`href=["']${escaped}["'#?]`).test(contents) ||
    new RegExp(`https://codewire\\.tools${escaped}(?![-\\w])`).test(contents)
  );
}

describe("canonical internal links", () => {
  it("keeps llms.txt and sitemap on the canonical calculator URLs", () => {
    const llms = readFileSync(resolve(process.cwd(), "public/llms.txt"), "utf8");
    const sitemap = readFileSync(
      resolve(process.cwd(), "public/sitemap.xml"),
      "utf8",
    );
    for (const path of [
      "/voltage-drop-calculator",
      "/conduit-fill-calculator",
      "/conduit-bending-calculator",
      "/box-fill-calculator",
      "/wire-ampacity-calculator",
      "/grounding-bonding-calculator",
      "/breaker-sizing-calculator",
    ]) {
      expect(llms).toContain(`https://codewire.tools${path}`);
      expect(sitemap).toContain(`https://codewire.tools${path}`);
    }
    for (const path of LEGACY) {
      expect(llms).not.toMatch(
        new RegExp(`https://codewire\\.tools${path}(?!-)`),
      );
      expect(sitemap).not.toContain(`<loc>https://codewire.tools${path}</loc>`);
    }
  });

  it("does not link app pages at the legacy short calculator URLs", () => {
    const files = walk(process.cwd()).filter((file) =>
      /\.(tsx?|json|txt|xml|html|mjs)$/.test(file),
    );
    const offenders: string[] = [];
    for (const file of files) {
      const relative = file.slice(process.cwd().length + 1);
      if (ALLOWED_FILES.has(relative)) continue;
      const contents = readFileSync(file, "utf8");
      for (const path of LEGACY) {
        if (hasLegacyHref(contents, path)) offenders.push(`${relative} ${path}`);
      }
    }
    expect(offenders).toEqual([]);
  });
});
