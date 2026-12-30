import { describe, expect, it } from "vitest";
import { calcBreakerSizing } from "./breakerSizing";
import type { BreakerSizingInput } from "./breakerSizing";

const BASE: BreakerSizingInput = {
  loadUnit: "amps",
  continuous: 0,
  noncontinuous: 20,
  voltage: 240,
  phase: "single",
  material: "cu",
  terminationRating: 60,
  insulationRating: 90,
  ambientC: 30,
  currentCarrying: 3,
  multioutletReceptacleBranch: false,
};

describe("breaker and wire sizing", () => {
  it("sizes a 40 A continuous EV charger to a 50 A breaker and 6 AWG copper at 60 °C", () => {
    const result = calcBreakerSizing({ ...BASE, continuous: 40, noncontinuous: 0 });
    expect(result?.minimumAmpacity).toBe(50);
    expect(result?.ocpdAmps).toBe(50);
    expect(result?.wireSize).toBe("6");
  });

  it("uses 8 AWG copper when 75 °C terminations are selected for the same 50 A load", () => {
    const result = calcBreakerSizing({
      ...BASE,
      continuous: 40,
      noncontinuous: 0,
      terminationRating: 75,
    });
    expect(result?.ocpdAmps).toBe(50);
    expect(result?.wireSize).toBe("8");
  });

  it("applies 240.4(D) so 12 AWG copper cannot take a 25 A device", () => {
    const result = calcBreakerSizing({
      ...BASE,
      continuous: 0,
      noncontinuous: 24,
    });
    expect(result?.ocpdAmps).toBe(25);
    expect(result?.wireSize).toBe("10");
  });

  it("applies 240.4(B) next-size-up when ampacity is not a standard rating", () => {
    // 6 AWG copper at 60 °C is 55 A. A 55 A load needs a 60 A device.
    const result = calcBreakerSizing({
      ...BASE,
      continuous: 0,
      noncontinuous: 55,
    });
    expect(result?.wireSize).toBe("6");
    expect(result?.ocpdAmps).toBe(60);
    expect(result?.nextSizeUpApplied).toBe(true);
  });

  it("does not apply 240.4(B) on a multioutlet receptacle branch circuit", () => {
    const result = calcBreakerSizing({
      ...BASE,
      continuous: 0,
      noncontinuous: 55,
      multioutletReceptacleBranch: true,
    });
    expect(result?.ocpdAmps).toBe(60);
    expect(result?.wireSize).not.toBe("6");
    expect(result?.nextSizeUpApplied).toBe(false);
  });

  it("requires conductor ampacity to meet the OCPD above 800 A (240.4(C))", () => {
    // Table 310.16 stops at 1000 kcmil, whose 75 °C copper ampacity is 545 A,
    // so a single conductor cannot satisfy 240.4(C) for a 1000 A device.
    const result = calcBreakerSizing({
      ...BASE,
      continuous: 0,
      noncontinuous: 810,
      terminationRating: 75,
    });
    expect(result).toBeNull();
  });

  it("does not apply next-size-up when the load itself is over 800 A", () => {
    const result = calcBreakerSizing({
      ...BASE,
      continuous: 0,
      noncontinuous: 800,
      terminationRating: 75,
    });
    // 800 A is a standard rating and is not over 800 A, so 240.4(B) can still
    // apply if a conductor's ampacity sits between 800 and the next size.
    // A single 310.16 conductor still cannot carry 800 A at 75 °C.
    expect(result).toBeNull();
  });

  it("sizes aluminum with the 240.4(D) 12 AWG 15 A cap", () => {
    const result = calcBreakerSizing({
      ...BASE,
      material: "al",
      continuous: 0,
      noncontinuous: 16,
    });
    expect(result?.ocpdAmps).toBe(20);
    expect(result?.wireSize).toBe("10");
  });

  it("converts a watt load before applying the continuous factor", () => {
    const result = calcBreakerSizing({
      ...BASE,
      loadUnit: "watts",
      continuous: 9600,
      noncontinuous: 0,
      voltage: 240,
      phase: "single",
    });
    expect(result?.continuousAmps).toBe(40);
    expect(result?.ocpdAmps).toBe(50);
  });
});
