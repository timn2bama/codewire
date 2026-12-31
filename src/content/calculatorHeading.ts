import landings from "./calculatorLandings.json";

/** SEO H1 for a calculator page, shared by the shell and the prerendered HTML. */
export function calculatorHeading(slug: string): string {
  const page = (landings as { slug: string; h1: string }[]).find(
    (entry) => entry.slug === slug,
  );
  if (!page) {
    throw new Error(`Missing calculator landing for ${slug}`);
  }
  return page.h1;
}
