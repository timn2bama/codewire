/**
 * One public URL per calculator.
 *
 * The keyword path is canonical. The short path is a legacy alias: Vercel
 * returns 301 for it, and the client redirects when that response never
 * arrives (offline PWA, in-app navigation). Saved jobs may still store either
 * path; both reopen the same calculator.
 */

export const CALCULATOR_ROUTES = [
  {
    id: "voltage-drop",
    legacyPath: "/voltage-drop",
    path: "/voltage-drop-calculator",
  },
  {
    id: "conduit-fill",
    legacyPath: "/conduit-fill",
    path: "/conduit-fill-calculator",
  },
  {
    id: "conduit-bending",
    legacyPath: "/conduit-bending",
    path: "/conduit-bending-calculator",
  },
  {
    id: "box-fill",
    legacyPath: "/box-fill",
    path: "/box-fill-calculator",
  },
  {
    id: "ampacity",
    legacyPath: "/ampacity",
    path: "/wire-ampacity-calculator",
  },
] as const;

export type CalculatorId = (typeof CALCULATOR_ROUTES)[number]["id"];

/** Canonical path stored on newly saved calculations. */
export function calculatorPath(id: CalculatorId): string {
  const route = CALCULATOR_ROUTES.find((entry) => entry.id === id);
  if (!route) throw new Error(`Unknown calculator ${id}`);
  return route.path;
}

/**
 * True when `path` is the canonical or legacy route for `calculatorId`.
 * Other calculators' paths are rejected so a backup cannot pair voltage-drop
 * state with the ampacity URL.
 */
export function isKnownCalculatorPath(
  calculatorId: string,
  path: string,
): boolean {
  const route = CALCULATOR_ROUTES.find((entry) => entry.id === calculatorId);
  if (!route) return false;
  return path === route.path || path === route.legacyPath;
}

/**
 * Map a stored or linked calculator path onto its canonical URL.
 * Query and hash, when the path still has them, are kept.
 */
export function canonicalCalculatorPath(path: string): string {
  const splitAt = ["?", "#"]
    .map((mark) => path.indexOf(mark))
    .filter((index) => index >= 0)
    .reduce((soonest, index) => Math.min(soonest, index), path.length);
  const pathname = path.slice(0, splitAt);
  const suffix = path.slice(splitAt);
  const route = CALCULATOR_ROUTES.find(
    (entry) => entry.legacyPath === pathname || entry.path === pathname,
  );
  return route ? `${route.path}${suffix}` : path;
}
