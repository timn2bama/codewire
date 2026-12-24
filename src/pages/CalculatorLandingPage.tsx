import { Link } from "react-router-dom";
import { CalculatorReference } from "../components/CalculatorReference";
import landings from "../content/calculatorLandings.json";

interface LandingFaq {
  q: string;
  a: string;
}

interface CalculatorLanding {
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

const pages = landings as CalculatorLanding[];

/**
 * How-to, NEC references, and FAQs for a calculator.
 *
 * Rendered under the interactive tool on the canonical URL. The document
 * title and canonical link come from route metadata for `page.path`.
 */
export default function CalculatorLandingPage({ slug }: { slug: string }) {
  const page = pages.find((entry) => entry.slug === slug);

  if (!page) return null;

  const others = pages.filter((entry) => entry.slug !== page.slug);

  return (
    <section
      aria-label="Guide"
      className="mx-auto max-w-2xl border-t border-slate-800 px-4 pb-32 pt-8"
    >
      <h2 className="text-lg font-bold">
        {page.h1}
      </h2>
      <p className="mt-2 leading-relaxed text-slate-300">{page.intro}</p>

      <h3 className="mb-2 mt-6 text-lg font-bold">How to use it</h3>
      <ol className="list-decimal space-y-2 pl-5 text-slate-300">
        {page.how.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
      <p className="mt-4 leading-relaxed text-slate-300">{page.detail}</p>

      <CalculatorReference slug={page.slug} />

      <h3 className="mb-3 mt-8 text-lg font-bold">Questions</h3>
      <div className="space-y-4">
        {page.faq.map((item) => (
          <div key={item.q}>
            <h4 className="font-semibold text-slate-100">{item.q}</h4>
            <p className="text-slate-300">{item.a}</p>
          </div>
        ))}
      </div>

      <nav aria-label="Related calculators" className="mt-8 space-y-2 text-sm">
        <h3 className="text-lg font-bold text-slate-100">Other calculators</h3>
        <ul className="space-y-1">
          {others.map((entry) => (
            <li key={entry.path}>
              <Link
                to={entry.path}
                className="inline-flex min-h-6 items-center text-brand"
              >
                {entry.h1}
              </Link>
            </li>
          ))}
          <li>
            <Link
              to="/upgrade"
              className="inline-flex min-h-6 items-center text-brand"
            >
              Codewire Pro pricing
            </Link>
          </li>
          <li>
            <Link
              to={page.guidePath}
              className="inline-flex min-h-6 items-center text-slate-300"
            >
              {page.guideLabel}
            </Link>
          </li>
        </ul>
      </nav>

      <p className="mt-8 text-xs text-slate-400">
        NEC 2023. Field aid only — verify against the NEC edition adopted by
        your AHJ. Not a substitute for the code book or a licensed inspection.
      </p>
    </section>
  );
}
