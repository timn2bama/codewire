import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Briefcase, HelpCircle, Search, UserCircle, Zap } from "lucide-react";
import { CALCULATORS } from "../calculators/registry";
import { PhonePreview } from "../components/PhonePreview";
import { ProComparison } from "../components/ProComparison";
import { PRO_BENEFITS } from "../lib/proPitch";

export default function Home() {
  const [query, setQuery] = useState("");

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return CALCULATORS;
    return CALCULATORS.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        c.blurb.toLowerCase().includes(q) ||
        c.keywords.some((k) => k.includes(q)),
    );
  }, [query]);

  return (
    <div className="mx-auto max-w-2xl px-4 pb-10 pt-6">
      <header className="mb-5 flex items-center gap-2">
        <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand text-white">
          <Zap size={20} />
        </span>
        <div className="flex-1">
          <h1 className="text-2xl font-extrabold leading-none">Codewire</h1>
          <p className="text-sm text-slate-400">NEC field calculators</p>
        </div>
        <Link
          to="/jobs"
          className="rounded-lg p-2 text-slate-400 active:bg-slate-800"
          aria-label="Saved jobs"
        >
          <Briefcase size={24} />
        </Link>
        <Link
          to="/account"
          className="rounded-lg p-2 text-slate-400 active:bg-slate-800"
          aria-label="Account and subscription"
        >
          <UserCircle size={24} />
        </Link>
        <Link
          to="/about"
          className="rounded-lg p-2 text-slate-400 active:bg-slate-800"
          aria-label="What is this and how to use it"
        >
          <HelpCircle size={24} />
        </Link>
      </header>

      <Link
        to="/about"
        className="mb-4 flex items-center justify-between gap-2 rounded-xl border border-brand/30 bg-brand/10 px-4 py-2.5 text-sm text-slate-200 active:bg-brand/20"
      >
        <span>
          <strong>New here?</strong> What this is &amp; how to use it
        </span>
        <span className="text-brand">→</span>
      </Link>

      <div className="relative mb-5">
        <Search
          size={18}
          className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
        />
        <input
          className="field-input pl-11"
          placeholder="Search calculators…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {results.map((c) => {
          const Icon = c.icon;
          return (
            <Link
              key={c.id}
              to={c.path}
              className="group flex items-start gap-3 rounded-2xl border border-slate-800 bg-slate-900 p-4 transition active:scale-[0.99] active:bg-slate-800"
            >
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand/15 text-brand">
                <Icon size={24} />
              </span>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h2 className="font-bold">{c.title}</h2>
                  <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-medium text-slate-400">
                    {c.code}
                  </span>
                </div>
                <p className="text-sm text-slate-400">{c.blurb}</p>
              </div>
            </Link>
          );
        })}
        {results.length === 0 && (
          <p className="col-span-full py-8 text-center text-slate-400">
            No calculator matches “{query}”.
          </p>
        )}
      </div>

      <section
        aria-labelledby="pro-pitch-heading"
        className="mt-8 rounded-2xl border border-slate-800 bg-slate-900 p-4"
      >
        <h2 id="pro-pitch-heading" className="text-lg font-bold">
          Hand the calculations to the inspector
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-300">
          The seven calculators stay free and work offline.{" "}
          <strong>Codewire Pro</strong> is $6/mo or $45/yr when the job needs a
          record you can leave behind.
        </p>
        <ul className="mt-3 space-y-2 text-sm leading-relaxed text-slate-300">
          {PRO_BENEFITS.map((benefit) => (
            <li key={benefit.id}>
              <strong className="text-slate-100">{benefit.title}.</strong>{" "}
              {benefit.text}
            </li>
          ))}
        </ul>
        <div className="mt-4">
          <ProComparison />
        </div>
        <Link
          to="/upgrade"
          className="mt-4 inline-flex min-h-11 items-center rounded-xl bg-brand-dark px-4 font-semibold text-white active:brightness-110"
        >
          See Pro pricing
        </Link>
      </section>

      <PhonePreview />

      <div className="mt-8 border-t border-slate-800 pt-4 text-center text-xs leading-relaxed text-slate-400">
        <span className="text-slate-400">Guides: </span>
        <Link to="/voltage-drop-guide" className="inline-flex min-h-6 items-center text-slate-400 hover:text-brand">
          Voltage drop
        </Link>
        {" · "}
        <Link to="/conduit-fill-guide" className="inline-flex min-h-6 items-center text-slate-400 hover:text-brand">
          Conduit fill
        </Link>
        {" · "}
        <Link to="/wire-size-chart" className="inline-flex min-h-6 items-center text-slate-400 hover:text-brand">
          Wire size chart
        </Link>
        {" · "}
        <Link to="/box-fill-guide" className="inline-flex min-h-6 items-center text-slate-400 hover:text-brand">
          Box fill
        </Link>
        {" · "}
        <Link to="/conduit-bending-guide" className="inline-flex min-h-6 items-center text-slate-400 hover:text-brand">
          Bending
        </Link>
        {" · "}
        <Link to="/codewire-vs-uglys" className="inline-flex min-h-6 items-center text-slate-400 hover:text-brand">
          vs Ugly's
        </Link>
        {" · "}
        <Link to="/voltage-drop-calculator" className="inline-flex min-h-6 items-center text-slate-400 hover:text-brand">
          NEC voltage drop calculator
        </Link>
        {" · "}
        <Link to="/conduit-fill-calculator" className="inline-flex min-h-6 items-center text-slate-400 hover:text-brand">
          conduit fill chart and calculator
        </Link>
        {" · "}
        <Link to="/conduit-bending-calculator" className="inline-flex min-h-6 items-center text-slate-400 hover:text-brand">
          conduit bending calculator
        </Link>
        {" · "}
        <Link to="/box-fill-calculator" className="inline-flex min-h-6 items-center text-slate-400 hover:text-brand">
          box fill calculator and chart
        </Link>
        {" · "}
        <Link to="/wire-ampacity-calculator" className="inline-flex min-h-6 items-center text-slate-400 hover:text-brand">
          wire ampacity calculator
        </Link>
        {" · "}
        <Link to="/grounding-bonding-calculator" className="inline-flex min-h-6 items-center text-slate-400 hover:text-brand">
          grounding and bonding calculator
        </Link>
        {" · "}
        <Link to="/breaker-sizing-calculator" className="inline-flex min-h-6 items-center text-slate-400 hover:text-brand">
          breaker sizing calculator
        </Link>
      </div>

      <p className="mt-4 text-center text-xs text-slate-400">
        Works offline. Verify against the code edition adopted by your AHJ.
      </p>
      <p className="mt-2 text-center text-xs text-slate-400">
        Feedback?{" "}
        <a
          href="mailto:codewire.tools@gmail.com?subject=Codewire%20feedback"
          className="inline-flex min-h-6 items-center text-brand"
        >
          codewire.tools@gmail.com
        </a>
      </p>
    </div>
  );
}
