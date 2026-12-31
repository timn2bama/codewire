/**
 * HTML assembly for prerendered public routes.
 *
 * Kept separate from scripts/prerender.mjs so tests can render a calculator
 * document without a Vite build. The strings here are what crawlers receive.
 */
import { faqPageJsonLd } from "./faqJsonLd.mjs";
import {
  escapeHtmlAttribute as escAttr,
  escapeHtmlText as esc,
} from "./htmlEscape.mjs";

export const SITE = "https://codewire.tools";

/** Apply a page's title, meta, JSON-LD, and body to a built index shell. */
export function renderPage(template, { title, desc, path, ldStr, body }) {
  const url = SITE + path;
  let html = template;
  html = html.replace(
    /<title>[\s\S]*?<\/title>/,
    () => `<title>${esc(title)}</title>`,
  );
  html = html.replace(
    /<meta\s+name="description"[\s\S]*?\/>/,
    () => `<meta name="description" content="${escAttr(desc)}" />`,
  );
  html = html.replace(
    /<link rel="canonical"[^>]*>/,
    () => `<link rel="canonical" href="${escAttr(url)}" />`,
  );
  html = html.replace(
    /<meta property="og:title"[^>]*>/,
    () => `<meta property="og:title" content="${escAttr(title)}" />`,
  );
  html = html.replace(
    /<meta\s+property="og:description"[\s\S]*?\/>/,
    () => `<meta property="og:description" content="${escAttr(desc)}" />`,
  );
  html = html.replace(
    /<meta property="og:url"[^>]*>/,
    () => `<meta property="og:url" content="${escAttr(url)}" />`,
  );
  html = html.replace(
    /<meta name="twitter:title"[^>]*>/,
    () => `<meta name="twitter:title" content="${escAttr(title)}" />`,
  );
  html = html.replace(
    /<meta\s+name="twitter:description"[\s\S]*?\/>/,
    () => `<meta name="twitter:description" content="${escAttr(desc)}" />`,
  );
  html = html.replace(
    /<script type="application\/ld\+json">[\s\S]*?<\/script>/,
    () => `<script type="application/ld+json">${ldStr}</script>`,
  );
  const rootStart = html.indexOf('<div id="root">');
  const bodyEnd = html.lastIndexOf("</body>");
  if (rootStart === -1 || bodyEnd === -1 || bodyEnd < rootStart) {
    throw new Error("Built HTML is missing #root or </body>");
  }
  html =
    html.slice(0, rootStart) +
    `<div id="root">${body}</div>\n  ` +
    html.slice(bodyEnd);
  return html;
}

/**
 * Crawl fallback for a calculator. The interactive tool is the React page;
 * this body is the how-to and FAQ that ship in the raw HTML.
 */
export function landingBody(page, pages, referenceHtml = "") {
  const how = page.how.map((step) => `<li>${esc(step)}</li>`).join("");
  const faq = page.faq
    .map((item) => `<div><h3>${esc(item.q)}</h3><p>${esc(item.a)}</p></div>`)
    .join("");
  const others = pages
    .filter((entry) => entry.path !== page.path)
    .map(
      (entry) =>
        `<li><a href="${escAttr(entry.path)}">${esc(entry.h1)}</a></li>`,
    )
    .join("");
  return `
      <main class="crawl-fallback">
        <h1>${esc(page.h1)}</h1>
        <p>${esc(page.intro)}</p>
        <h2>How to use it</h2>
        <ol>${how}</ol>
        <p>${esc(page.detail)}</p>
        ${referenceHtml}
        <h2>Questions</h2>
        ${faq}
        <h2>Other calculators</h2>
        <ul>
          ${others}
          <li><a href="/upgrade">Codewire Pro pricing</a></li>
          <li><a href="${escAttr(page.guidePath)}">${esc(page.guideLabel)}</a></li>
        </ul>
        <p><a href="/">All Codewire calculators</a> · Verify against the NEC edition adopted by your AHJ.</p>
      </main>`;
}

/** WebApplication + BreadcrumbList + FAQPage JSON-LD for one canonical calculator URL. */
export function landingJsonLd(page) {
  const url = SITE + page.path;
  return JSON.stringify([
    {
      "@context": "https://schema.org",
      "@type": "WebApplication",
      name: page.h1,
      url,
      applicationCategory: "BusinessApplication",
      operatingSystem: "Web, iOS, Android (PWA)",
      offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
      description: page.description,
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        {
          "@type": "ListItem",
          position: 1,
          name: "Codewire",
          item: `${SITE}/`,
        },
        {
          "@type": "ListItem",
          position: 2,
          name: page.h1,
          item: url,
        },
      ],
    },
    JSON.parse(faqPageJsonLd(page.faq)),
  ]);
}
