/**
 * Stamp calculator sitemap URLs with the build date.
 * The source sitemap in public/ stays undated; prerender writes dist/.
 */
export const CALCULATOR_SITEMAP_PATHS = [
  "/voltage-drop-calculator",
  "/conduit-fill-calculator",
  "/conduit-bending-calculator",
  "/box-fill-calculator",
  "/wire-ampacity-calculator",
  "/grounding-bonding-calculator",
  "/breaker-sizing-calculator",
];

export function sitemapWithCalculatorLastmod(xml, lastmod) {
  let next = xml;
  for (const path of CALCULATOR_SITEMAP_PATHS) {
    const loc = `https://codewire.tools${path}`;
    const bare = `<url><loc>${loc}</loc>`;
    const stamped = `<url><loc>${loc}</loc><lastmod>${lastmod}</lastmod>`;
    if (!next.includes(bare) && !next.includes(stamped)) {
      throw new Error(`Sitemap is missing ${loc}`);
    }
    next = next.replace(bare, stamped);
  }
  return next;
}
