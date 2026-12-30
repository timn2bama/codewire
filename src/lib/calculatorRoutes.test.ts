import { describe, expect, it } from "vitest";
import {
  CALCULATOR_ROUTES,
  calculatorPath,
  canonicalCalculatorPath,
  isKnownCalculatorPath,
} from "./calculatorRoutes";

describe("calculator routes", () => {
  it("gives each calculator one canonical keyword URL and one legacy alias", () => {
    expect(
      CALCULATOR_ROUTES.map((route) => [
        "legacyPath" in route ? route.legacyPath : null,
        route.path,
      ]),
    ).toEqual([
      ["/voltage-drop", "/voltage-drop-calculator"],
      ["/conduit-fill", "/conduit-fill-calculator"],
      ["/conduit-bending", "/conduit-bending-calculator"],
      ["/box-fill", "/box-fill-calculator"],
      ["/ampacity", "/wire-ampacity-calculator"],
      [null, "/grounding-bonding-calculator"],
      [null, "/breaker-sizing-calculator"],
    ]);
    expect(new Set(CALCULATOR_ROUTES.map((route) => route.path)).size).toBe(
      CALCULATOR_ROUTES.length,
    );
  });

  it("stores new calculations on the canonical path", () => {
    expect(calculatorPath("ampacity")).toBe("/wire-ampacity-calculator");
    expect(calculatorPath("voltage-drop")).toBe("/voltage-drop-calculator");
    expect(calculatorPath("grounding-bonding")).toBe(
      "/grounding-bonding-calculator",
    );
    expect(calculatorPath("breaker-sizing")).toBe("/breaker-sizing-calculator");
  });

  it("accepts legacy and canonical paths for the matching calculator only", () => {
    expect(isKnownCalculatorPath("voltage-drop", "/voltage-drop")).toBe(true);
    expect(
      isKnownCalculatorPath("voltage-drop", "/voltage-drop-calculator"),
    ).toBe(true);
    expect(isKnownCalculatorPath("voltage-drop", "/ampacity")).toBe(false);
    expect(isKnownCalculatorPath("voltage-drop", "/wire-ampacity-calculator")).toBe(
      false,
    );
    expect(isKnownCalculatorPath("missing", "/voltage-drop")).toBe(false);
  });

  it("canonicalizes a legacy path and keeps its query and hash", () => {
    expect(canonicalCalculatorPath("/ampacity")).toBe("/wire-ampacity-calculator");
    expect(canonicalCalculatorPath("/ampacity?load=job-1")).toBe(
      "/wire-ampacity-calculator?load=job-1",
    );
    expect(canonicalCalculatorPath("/voltage-drop?load=job-1#result")).toBe(
      "/voltage-drop-calculator?load=job-1#result",
    );
    expect(canonicalCalculatorPath("/wire-ampacity-calculator?load=1")).toBe(
      "/wire-ampacity-calculator?load=1",
    );
    expect(canonicalCalculatorPath("/wire-size-chart")).toBe("/wire-size-chart");
    expect(canonicalCalculatorPath("/upgrade")).toBe("/upgrade");
  });
});
