/**
 * FAQPage JSON-LD for a list of questions. Prerender and the landing-page
 * tests share this so the script tag and the test cannot drift.
 *
 * @param {{ q: string, a: string }[]} faq
 * @returns {string} JSON text for a script type="application/ld+json"
 */
export function faqPageJsonLd(faq) {
  return JSON.stringify({
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faq.map((item) => ({
      "@type": "Question",
      name: item.q,
      acceptedAnswer: {
        "@type": "Answer",
        text: item.a,
      },
    })),
  });
}
