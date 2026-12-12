import { Link } from "react-router-dom";
import { ChevronLeft } from "lucide-react";
import landings from "../content/calculatorLandings.json";
import { EDITION } from "../lib/nec/2023";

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
  calcPath: string;
  calcLabel: string;
  guidePath: string;
  guideLabel: string;
  faq: LandingFaq[];
}

const pages = landings as CalculatorLanding[];

/**
 * Search landing page for one calculator.
 *
 * The interactive tool keeps its own URL and canonical (`calcPath`). This page
 * is a separate document: a short how-to, FAQs, and a link into the tool.
 * Its canonical is its own path, set from route metadata, so the two URLs are
 * not duplicates of each other or of the longer guide.
 */
export default function CalculatorLandingPage({ slug }: { slug: string }) {
  const page = pages.find((entry) => entry.slug === slug);

  if (!page) {
    return (
      <div className="mx-auto max-w-2xl px-4 pt-10 text-center text-slate-400">
        <p>Calculator page not found.</p>
        <Link to="/" className="mt-3 inline-flex min-h-6 items-center text-brand">
          ← Home
        </Link>
      </div>
    );
  }

  const others = pages.filter((entry) => entry.slug !== page.slug);

  return (
    <div className="mx-auto max-w-2xl px-4 pb-12 pt-4">
      <header className="mb-4 flex items-center gap-2">
        <Link
          to="/"
          className="rounded-lg p-2 text-slate-400 active:bg-slate-800"
          aria-label="Back to calculators"
        >
          <ChevronLeft size={24} />
        </Link>
        <h1 className="text-2xl font-extrabold leading-tight">{page.h1}</h1>
      </header>

      <p className="leading-relaxed text-slate-300">{page.intro}</p>

      <div className="my-5">
        <Link
          to={page.calcPath}
          className="inline-flex min-h-11 items-center rounded-xl bg-brand-dark px-6 font-semibold text-white active:brightness-110"
        >
          {page.calcLabel}
        </Link>
      </div>

      <h2 className="mb-2 text-lg font-bold">How to use it</h2>
      <ol className="list-decimal space-y-2 pl-5 text-slate-300">
        {page.how.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
      <p className="mt-4 leading-relaxed text-slate-300">{page.detail}</p>

      <h2 className="mb-3 mt-8 text-lg font-bold">Questions</h2>
      <div className="space-y-4">
        {page.faq.map((item) => (
          <div key={item.q}>
            <h3 className="font-semibold text-slate-100">{item.q}</h3>
            <p className="text-slate-300">{item.a}</p>
          </div>
        ))}
      </div>

      <nav aria-label="Related calculators" className="mt-8 space-y-2 text-sm">
        <h2 className="text-lg font-bold text-slate-100">Other calculators</h2>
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
        {EDITION.code}. {EDITION.note} Field aid only — not a substitute for the
        code book or a licensed inspection.
      </p>
    </div>
  );
}
