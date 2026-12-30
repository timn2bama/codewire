import { describe, expect, it } from "vitest";
import {
  STANDARD_OCPD_RATINGS,
  loadAmpsFromPower,
  minimumCircuitAmpacity,
  nextStandardOcpd,
} from "./breakerSizing";

describe("NEC 2023 240.6(A) and 210.20(A)", () => {
  it("lists every standard ampere rating, including the 2023 10 A size", () => {
    expect([...STANDARD_OCPD_RATINGS]).toEqual([
      10, 15, 20, 25, 30, 35, 40, 45, 50, 60, 70, 80, 90, 100, 110, 125, 150,
      175, 200, 225, 250, 300, 350, 400, 450, 500, 600, 700, 800, 1000, 1200,
      1600, 2000, 2500, 3000, 4000, 5000, 6000,
    ]);
  });

  it("applies the 125 percent continuous-load factor", () => {
    expect(minimumCircuitAmpacity(40, 0)).toBe(50);
    expect(minimumCircuitAmpacity(16, 20)).toBe(40);
    expect(minimumCircuitAmpacity(0, 20)).toBe(20);
  });

  it("rounds up to the next 240.6(A) rating", () => {
    expect(nextStandardOcpd(50)).toBe(50);
    expect(nextStandardOcpd(50.1)).toBe(60);
    expect(nextStandardOcpd(41)).toBe(45);
    expect(nextStandardOcpd(8)).toBe(10);
    expect(nextStandardOcpd(6001)).toBeNull();
  });

  it("converts watts with single-phase and three-phase voltage", () => {
    expect(loadAmpsFromPower(2400, 240, "single")).toBe(10);
    expect(loadAmpsFromPower(240 * Math.sqrt(3) * 10, 240, "three")).toBeCloseTo(
      10,
      8,
    );
  });
});
