import { Link } from "react-router-dom";
import { CALCULATORS } from "../calculators/registry";

/** Branded 404 for unknown client routes. Production also serves HTTP 404. */
export default function NotFound() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-12">
      <p className="text-sm font-semibold uppercase tracking-wide text-slate-400">
        404
      </p>
      <h1 className="mt-2 text-2xl font-extrabold">Page not found</h1>
      <p className="mt-3 leading-relaxed text-slate-300">
        That address is not a Codewire page. Use the calculators below, or go
        back to the home screen.
      </p>
      <p className="mt-6">
        <Link to="/" className="font-semibold text-brand">
          All Codewire calculators
        </Link>
      </p>
      <ul className="mt-4 space-y-2">
        {CALCULATORS.map((calculator) => (
          <li key={calculator.id}>
            <Link to={calculator.path} className="text-brand">
              {calculator.title} calculator
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
