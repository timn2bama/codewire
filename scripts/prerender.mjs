/**
 * Per-route prerender for the Codewire SPA.
 *
 * Vite outputs a single dist/index.html shell. Crawlers (and most AI bots)
 * don't run JS, so every route would otherwise show the same homepage text.
 * This reads that built shell and writes one static HTML file per public route
 * with a route-specific <title>, meta description, canonical/OG/Twitter tags,
 * JSON-LD (WebApplication + BreadcrumbList + FAQPage), and unique no-JS content inside #root.
 * The same hashed JS/CSS bundle is referenced, so when JS loads, React Router
 * renders the real interactive page. Users never see the fallback; crawlers do.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  escapeHtmlAttribute as escAttr,
  escapeHtmlText as esc,
} from "./htmlEscape.mjs";
import { landingBody, landingJsonLd, renderPage, SITE } from "./routeHtml.mjs";
import { sitemapWithCalculatorLastmod } from "./sitemap.mjs";
import { renderCalculatorReferenceHtml } from "../src/content/calculatorReferences.ts";

const dist = join(process.cwd(), "dist");
const template = readFileSync(join(dist, "index.html"), "utf8");
const routeMetadata = JSON.parse(
  readFileSync(
    join(process.cwd(), "src", "content", "routeMetadata.json"),
    "utf8",
  ),
);
const metadataByPath = new Map(
  routeMetadata.map((metadata) => [metadata.path, metadata]),
);

/**
 * Marketing pages that are not calculators. The seven calculators are rendered
 * from calculatorLandings.json onto their canonical URLs only — the legacy
 * short paths are HTTP redirects and must not get a static HTML file, or that
 * file would shadow the 301.
 */
const routeDetails = [
  {
    path: "/about",
    h1: "What is Codewire?",
    intro:
      "Codewire is a field reference app for electricians. It replaces juggling several apps and a paper code book by putting seven National Electrical Code calculators in one fast, offline, mobile-first tool with instant pass/fail.",
    how: [
      "Enter values you already have — wire size, amps, run length, box size. It's a calculator, not a measuring tool.",
      "Each tool runs the NEC formula and tables and shows a clear pass / fail as you type.",
      "Save calculations to jobs; everything works offline.",
    ],
    detail:
      "The seven calculators are voltage drop, conduit fill, conduit bending, box fill, wire ampacity, grounding and bonding, and breaker sizing, based on the NEC 2023 edition. The calculators are free; Codewire Pro ($6/month or $45/year) adds unlimited saved jobs, cloud sync and PDF export.",
    faq: [
      {
        q: "Is Codewire free?",
        a: "Yes. All seven NEC calculators are free, with up to two saved jobs on your device. Codewire Pro ($6/month or $45/year) adds unlimited jobs, cloud sync across devices, and PDF report export.",
      },
      {
        q: "Does Codewire work offline?",
        a: "Yes. It's an installable app that runs entirely on your device, so the calculators work in basements and job sites with no signal.",
      },
    ],
  },
  {
    path: "/upgrade",
    h1: "Codewire Pro",
    intro:
      "The calculators are always free and work offline. Codewire Pro is the job record: a printable PDF for an inspector or a customer, unlimited saved jobs, and those jobs on every device you sign in to.",
    how: [
      "Print or save a PDF job report: job name, address, and each calculation's inputs and result, marked NEC 2023.",
      "Save unlimited jobs. The free plan keeps two jobs on the device.",
      "Sign in on Pro and the same jobs sync to your other devices. A free account keeps its jobs on the device only.",
    ],
    detail:
      "Codewire Pro is $6.00/month or $45.00/year (about 38% off the monthly rate). Eligible first-time subscribers receive a 7-day trial. Stripe shows any amount due before confirmation. Cancel anytime.",
    faq: [
      {
        q: "How much does Codewire Pro cost?",
        a: "$6.00 per month or $45.00 per year, which is about 38% off the monthly price. Eligible first-time subscribers receive a 7-day trial. Stripe shows any amount due before confirmation, and you can cancel anytime.",
      },
    ],
  },
];

const routes = routeDetails.map((route) => {
  const metadata = metadataByPath.get(route.path);
  if (!metadata) throw new Error(`Missing route metadata for ${route.path}`);
  return { ...route, title: metadata.title, desc: metadata.description };
});

function bodyHtml(r) {
  const how = r.how.map((s) => `<li>${esc(s)}</li>`).join("");
  const faq = r.faq
    .map(
      (f) =>
        `<div><h3>${esc(f.q)}</h3><p>${esc(f.a)}</p></div>`,
    )
    .join("");
  return `
      <main class="crawl-fallback">
        <h1>${esc(r.h1)}</h1>
        <p>${esc(r.intro)}</p>
        <h2>How to use it</h2>
        <ol>${how}</ol>
        <p>${esc(r.detail)}</p>
        <h2>Frequently asked questions</h2>
        ${faq}
        <p><a href="/">All Codewire calculators</a> · Free for electricians. Verify against the NEC edition adopted by your local AHJ.</p>
      </main>`;
}

function jsonLd(r) {
  const url = SITE + r.path;
  const data = [
    {
      "@context": "https://schema.org",
      "@type": "WebApplication",
      name: r.h1,
      url,
      applicationCategory: "BusinessApplication",
      operatingSystem: "Web, iOS, Android (PWA)",
      offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
      description: r.desc,
    },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: r.faq.map((f) => ({
        "@type": "Question",
        name: f.q,
        acceptedAnswer: { "@type": "Answer", text: f.a },
      })),
    },
  ];
  return JSON.stringify(data);
}

let count = 0;
for (const r of routes) {
  const html = renderPage(template, {
    title: r.title,
    desc: r.desc,
    path: r.path,
    ldStr: jsonLd(r),
    body: bodyHtml(r),
  });
  writeFileSync(join(dist, r.path.replace(/^\//, "") + ".html"), html);
  count++;
}

// --- SEO guide/content pages (from src/content/guides.json) ---------------
const guides = JSON.parse(
  readFileSync(join(process.cwd(), "src", "content", "guides.json"), "utf8"),
);

function guideBody(g) {
  const faq = g.faq
    .map((f) => `<div><h3>${esc(f.q)}</h3><p>${esc(f.a)}</p></div>`)
    .join("");
  return `
      <main class="crawl-fallback">
        <h1>${esc(g.h1)}</h1>
        ${g.html}
        <p><a href="${escAttr(g.calcPath)}">${esc(g.calcLabel)}</a></p>
        <h2>Frequently asked questions</h2>
        ${faq}
        <p><a href="/">All Codewire calculators</a> · Verify against the NEC edition adopted by your AHJ.</p>
      </main>`;
}

function guideLd(g) {
  return JSON.stringify([
    {
      "@context": "https://schema.org",
      "@type": "Article",
      headline: g.h1,
      description: g.description,
      author: { "@type": "Organization", name: "Codewire" },
      publisher: { "@type": "Organization", name: "Codewire" },
      mainEntityOfPage: SITE + g.path,
    },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: g.faq.map((f) => ({
        "@type": "Question",
        name: f.q,
        acceptedAnswer: { "@type": "Answer", text: f.a },
      })),
    },
  ]);
}

for (const g of guides) {
  const metadata = metadataByPath.get(g.path);
  if (!metadata) throw new Error(`Missing route metadata for ${g.path}`);
  if (metadata.title !== g.title || metadata.description !== g.description) {
    throw new Error(`Guide metadata drift for ${g.path}`);
  }
  const html = renderPage(template, {
    title: metadata.title,
    desc: metadata.description,
    path: g.path,
    ldStr: guideLd(g),
    body: guideBody(g),
  });
  writeFileSync(join(dist, g.path.replace(/^\//, "") + ".html"), html);
  count++;
}

// --- Canonical calculator pages (src/content/calculatorLandings.json) ------
// The interactive tool and this how-to share one URL. Legacy short paths are
// not written here.
const landings = JSON.parse(
  readFileSync(
    join(process.cwd(), "src", "content", "calculatorLandings.json"),
    "utf8",
  ),
);

for (const page of landings) {
  const metadata = metadataByPath.get(page.path);
  if (!metadata) throw new Error(`Missing route metadata for ${page.path}`);
  if (metadata.title !== page.title || metadata.description !== page.description) {
    throw new Error(`Landing metadata drift for ${page.path}`);
  }
  const html = renderPage(template, {
    title: metadata.title,
    desc: metadata.description,
    path: page.path,
    ldStr: landingJsonLd(page),
    body: landingBody(
      page,
      landings,
      renderCalculatorReferenceHtml(page.slug),
    ),
  });
  writeFileSync(join(dist, page.path.replace(/^\//, "") + ".html"), html);
  count++;
}

const notFoundHtml = renderPage(template, {
  title: "Page not found — Codewire",
  desc: "That address is not a Codewire page. Open a calculator or return to the home screen.",
  path: "/404",
  ldStr: JSON.stringify({
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: "Page not found",
    url: `${SITE}/404`,
  }),
  body: `
      <main class="crawl-fallback">
        <h1>Page not found</h1>
        <p>That address is not a Codewire page. Open a calculator or return home.</p>
        <ul>
          <li><a href="/">All Codewire calculators</a></li>
          <li><a href="/voltage-drop-calculator">Voltage drop calculator</a></li>
          <li><a href="/conduit-fill-calculator">Conduit fill calculator</a></li>
          <li><a href="/conduit-bending-calculator">Conduit bending calculator</a></li>
          <li><a href="/box-fill-calculator">Box fill calculator</a></li>
          <li><a href="/wire-ampacity-calculator">Wire ampacity calculator</a></li>
          <li><a href="/grounding-bonding-calculator">Grounding and bonding calculator</a></li>
          <li><a href="/breaker-sizing-calculator">Breaker sizing calculator</a></li>
        </ul>
      </main>`,
}).replace(
  /<meta name="robots" content="index, follow" \/>/,
  '<meta name="robots" content="noindex" />',
);
writeFileSync(join(dist, "404.html"), notFoundHtml);
count++;

const sitemapSource = readFileSync(
  join(process.cwd(), "public", "sitemap.xml"),
  "utf8",
);
const buildDate = new Date().toISOString().slice(0, 10);
writeFileSync(
  join(dist, "sitemap.xml"),
  sitemapWithCalculatorLastmod(sitemapSource, buildDate),
);

console.log(`prerender: wrote ${count} pages`);
