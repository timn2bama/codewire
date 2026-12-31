import { existsSync, readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";

const CALCULATORS = [
  {
    legacy: "/voltage-drop",
    path: "/voltage-drop-calculator",
    title: "Voltage Drop Calculator NEC — Codewire",
    heading: "Voltage Drop Calculator for the NEC",
    question: "What NEC notes does this voltage drop calculator check?",
  },
  {
    legacy: "/conduit-fill",
    path: "/conduit-fill-calculator",
    title: "Conduit Fill Chart & Calculator — NEC 2023 Chapter 9 | Codewire",
    heading: "Conduit Fill Calculator & Chart",
    question: "Which NEC Chapter 9 tables does the conduit fill calculator use?",
  },
  {
    legacy: "/conduit-bending",
    path: "/conduit-bending-calculator",
    title: "Conduit Bending Calculator — Offsets, Saddles, Shrink — Codewire",
    heading: "Conduit Bending Calculator",
    question: "Is conduit bending taken from an NEC table?",
  },
  {
    legacy: "/box-fill",
    path: "/box-fill-calculator",
    title: "Box Fill Calculator & Chart — NEC 314.16 | Codewire",
    heading: "Box Fill Calculator & Chart",
    question: "How do you calculate box fill?",
  },
  {
    legacy: "/ampacity",
    path: "/wire-ampacity-calculator",
    title: "Wire Ampacity Calculator — NEC 310.16 — Codewire",
    heading: "Wire Ampacity Calculator",
    question: "How does the wire ampacity calculator apply NEC 310.16?",
  },
  {
    path: "/grounding-bonding-calculator",
    title: "Grounding and Bonding Calculator — NEC 250.66 and 250.122 — Codewire",
    heading: "Grounding and Bonding Calculator",
    question: "What is the difference between a GEC and an EGC?",
  },
  {
    path: "/breaker-sizing-calculator",
    title: "Circuit Breaker and Wire Sizing Calculator — NEC 240.6 and 310.16 — Codewire",
    heading: "Circuit Breaker and Wire Sizing Calculator",
    question: "Why is a 40 A continuous load a 50 A circuit?",
  },
] as const;

test("prerenders canonical calculator HTML and skips the legacy files", () => {
  for (const calculator of CALCULATORS) {
    const file = `dist${calculator.path}.html`;
    const html = readFileSync(file, "utf8");
    expect(html, file).toContain(
      `<title>${calculator.title.replace(/&/g, "&amp;")}</title>`,
    );
    expect(html, file).toContain(
      `<link rel="canonical" href="https://codewire.tools${calculator.path}" />`,
    );
    expect(html, file).toContain('"@type":"FAQPage"');
    expect(html, file).toContain(calculator.question);
    expect(html, file).toContain("<table>");
    expect(html, file).toContain("Worked example");
    expect(html, file).toContain("Common mistakes");
    if ("legacy" in calculator) {
      expect(existsSync(`dist${calculator.legacy}.html`), calculator.legacy).toBe(
        false,
      );
    }
  }

  const sitemap = readFileSync("dist/sitemap.xml", "utf8");
  for (const calculator of CALCULATORS) {
    expect(sitemap).toContain(`https://codewire.tools${calculator.path}`);
    if ("legacy" in calculator) {
      expect(sitemap).not.toContain(
        `<loc>https://codewire.tools${calculator.legacy}</loc>`,
      );
    }
  }
  expect(sitemap).toContain("https://codewire.tools/wire-size-chart");
});

test("shows the calculator and the how-to on each canonical URL", async ({
  page,
}) => {
  for (const calculator of CALCULATORS) {
    await page.goto(calculator.path);
    await expect(page).toHaveTitle(calculator.title);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      "href",
      `https://codewire.tools${calculator.path}`,
    );
    await expect(
      page.getByRole("heading", { level: 1, name: calculator.heading }),
    ).toBeVisible();
    await expect(page.getByRole("heading", { name: "How to use it" })).toBeVisible();
    await expect(page.getByRole("heading", { name: calculator.question })).toBeVisible();
    const prerendered = await page.request.get(`${calculator.path}.html`);
    expect(prerendered.ok()).toBeTruthy();
    const raw = await prerendered.text();
    expect(raw).toContain('"@type":"FAQPage"');
    expect(raw).toContain(`<h1>${calculator.heading.replace(/&/g, "&amp;")}</h1>`);
  }
});

test("keeps a legacy calculator query on the canonical URL", async ({ page }) => {
  await page.goto("/ampacity?load=saved-job#marks");
  await expect(page).toHaveURL(/\/wire-ampacity-calculator\?load=saved-job#marks$/);
  await expect(
    page.getByRole("heading", { level: 1, name: "Wire Ampacity Calculator" }),
  ).toBeVisible();
});

test("reopens a saved job stored on a legacy path", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => {
    localStorage.clear();
    localStorage.setItem(
      "cw:data-v1",
      JSON.stringify({
        jobs: [
          {
            id: "job-legacy",
            name: "Legacy feeder",
            createdAt: 1,
            updatedAt: 2,
          },
        ],
        savedCalcs: [
          {
            id: "calc-legacy",
            jobId: "job-legacy",
            calculatorId: "voltage-drop",
            path: "/voltage-drop",
            title: "Feeder",
            summary: "17 A",
            result: "2%",
            state: {
              phase: "single",
              material: "cu",
              size: "12",
              current: 17,
              length: 80,
              voltage: 120,
              sets: 1,
            },
            createdAt: 1,
            updatedAt: 2,
          },
        ],
        deletedJobs: [],
        deletedCalcs: [],
      }),
    );
  });
  await page.reload();
  await page.goto("/jobs/job-legacy");
  await page.getByRole("button", { name: "Open in calculator" }).click();
  await expect(page).toHaveURL(/\/voltage-drop-calculator$/);
  await expect(page.getByLabel("Load current")).toHaveValue("17");
});

test("saves a new calculation on the canonical path", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => localStorage.clear());
  await page.goto("/wire-ampacity-calculator");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await page.getByLabel("Job / project name *").fill("Canonical Save");
  await page.getByRole("button", { name: "Save to job" }).click();
  await expect(page.getByRole("button", { name: "Saved" })).toBeVisible();

  const stored = await page.evaluate(() => localStorage.getItem("cw:data-v1"));
  expect(stored).toContain('"/wire-ampacity-calculator"');
  expect(stored).not.toContain('"/ampacity"');
});
