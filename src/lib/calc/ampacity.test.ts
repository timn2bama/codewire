import { describe, expect, it } from "vitest";
import {
  calcAmpacity,
  recommendAmpacitySize,
  smallConductorNotes,
  smallConductorOcpdLimit,
} from "./ampacity";
import type { AmpacityInput } from "./ampacity";

describe("ampacity with derating (310.16, 310.15)", () => {
  it("no derating at 30°C ambient, ≤3 conductors", () => {
    // 10 AWG Cu, 90°C column = 40 A base; termination 75°C = 35 A limit
    const r = calcAmpacity({
      material: "cu",
      size: "10",
      tempRating: 90,
      ambientC: 30,
      currentCarrying: 3,
    });
    expect(r.base).toBe(40);
    expect(r.ambientFactor).toBe(1.0);
    expect(r.bundlingFactor).toBe(1.0);
    expect(r.derated).toBeCloseTo(40, 5);
    // limited by 75°C termination (35 A)
    expect(r.ampacity).toBe(35);
  });

  it("applies ambient correction and bundling adjustment", () => {
    // 6 AWG Cu, 90°C = 75 A base; 40°C ambient (0.91); 6 conductors (0.80)
    // derated = 75 * 0.91 * 0.80 = 54.6 A
    const r = calcAmpacity({
      material: "cu",
      size: "6",
      tempRating: 90,
      ambientC: 40,
      currentCarrying: 6,
      terminationRating: 90,
    });
    expect(r.ambientFactor).toBe(0.91);
    expect(r.bundlingFactor).toBe(0.8);
    expect(r.derated).toBeCloseTo(54.6, 1);
    expect(r.ampacity).toBeCloseTo(54.6, 1);
  });

  it("withholds usable ampacity when the termination column does not list the size", () => {
    // 18 and 16 AWG copper are stored only in the 90 °C column. The page
    // defaults to a 75 °C termination, and 110.14(C) cannot apply a column
    // that does not list them. The old code returned the 90 °C figure (14 A
    // and 18 A) anyway.
    const awg18 = calcAmpacity({
      material: "cu",
      size: "18",
      tempRating: 90,
      ambientC: 30,
      currentCarrying: 1,
      terminationRating: 75,
    });
    expect(awg18.base).toBe(14);
    expect(awg18.derated).toBe(14);
    expect(awg18.terminationLimit).toBeNull();
    expect(awg18.ampacity).toBeNull();
    expect(awg18.terminationUnlisted).toBe(true);

    const awg16 = calcAmpacity({
      material: "cu",
      size: "16",
      tempRating: 90,
      ambientC: 30,
      currentCarrying: 1,
    });
    expect(awg16.base).toBe(18);
    expect(awg16.terminationLimit).toBeNull();
    expect(awg16.ampacity).toBeNull();
    expect(awg16.terminationUnlisted).toBe(true);

    const at90 = calcAmpacity({
      material: "cu",
      size: "18",
      tempRating: 90,
      ambientC: 30,
      currentCarrying: 1,
      terminationRating: 90,
    });
    expect(at90.ampacity).toBe(14);
    expect(at90.terminationUnlisted).toBe(false);

    const awg16at60 = calcAmpacity({
      material: "cu",
      size: "16",
      tempRating: 90,
      ambientC: 30,
      currentCarrying: 1,
      terminationRating: 60,
    });
    expect(awg16at60.ampacity).toBeNull();
    expect(awg16at60.terminationUnlisted).toBe(true);
  });

  it("returns null base for unlisted aluminum 14 AWG", () => {
    const r = calcAmpacity({
      material: "al",
      size: "14",
      tempRating: 75,
      ambientC: 30,
      currentCarrying: 1,
    });
    expect(r.base).toBeNull();
    expect(r.ampacity).toBeNull();
    expect(r.terminationUnlisted).toBe(false);
  });

  it("recommendAmpacitySize picks a size that carries the load", () => {
    const size = recommendAmpacitySize(
      {
        material: "cu",
        tempRating: 75,
        ambientC: 30,
        currentCarrying: 3,
        terminationRating: 75,
      },
      100,
    );
    // 1 AWG Cu @75°C = 130 A; 2 AWG = 115; 3 AWG = 100 -> 3 AWG carries 100
    expect(size).toBe("3");
  });

  describe("NEC 2023 240.4(D) small-conductor caps", () => {
    const copper: Omit<AmpacityInput, "size"> = {
      material: "cu",
      tempRating: 90,
      ambientC: 30,
      currentCarrying: 1,
      terminationRating: 75,
    };
    const aluminum: Omit<AmpacityInput, "size"> = {
      material: "al",
      tempRating: 90,
      ambientC: 30,
      currentCarrying: 1,
      terminationRating: 75,
    };

    it("pins the 240.4(D)(1)–(7) ratings, including the aluminum split", () => {
      expect(smallConductorOcpdLimit("cu", "18")).toBe(7);
      expect(smallConductorOcpdLimit("cu", "16")).toBe(10);
      expect(smallConductorOcpdLimit("cu", "14")).toBe(15);
      expect(smallConductorOcpdLimit("cu", "12")).toBe(20);
      expect(smallConductorOcpdLimit("cu", "10")).toBe(30);
      expect(smallConductorOcpdLimit("al", "12")).toBe(15);
      expect(smallConductorOcpdLimit("al", "10")).toBe(25);
      // Not listed in 240.4(D): 8 AWG and up, and aluminum smaller than 12.
      expect(smallConductorOcpdLimit("cu", "8")).toBeUndefined();
      expect(smallConductorOcpdLimit("al", "8")).toBeUndefined();
      expect(smallConductorOcpdLimit("al", "14")).toBeUndefined();
      expect(smallConductorOcpdLimit("al", "16")).toBeUndefined();
      expect(smallConductorOcpdLimit("al", "18")).toBeUndefined();
    });

    it("sizes copper at each 240.4(D) boundary", () => {
      // 75 °C termination does not list 18 or 16 AWG, so those sizes are not
      // offered. 14 AWG (15 A cap, 20 A at 75 °C) is the smallest that is.
      expect(recommendAmpacitySize(copper, 5)).toBe("14");
      expect(recommendAmpacitySize(copper, 7)).toBe("14");
      expect(recommendAmpacitySize(copper, 8)).toBe("14");
      expect(recommendAmpacitySize(copper, 10)).toBe("14");
      expect(recommendAmpacitySize(copper, 11)).toBe("14");
      expect(recommendAmpacitySize(copper, 15)).toBe("14");
      expect(recommendAmpacitySize(copper, 16)).toBe("12");
      expect(recommendAmpacitySize(copper, 20)).toBe("12");
      expect(recommendAmpacitySize(copper, 20.5)).toBe("10");
      expect(recommendAmpacitySize(copper, 21)).toBe("10");
      expect(recommendAmpacitySize(copper, 30)).toBe("10");
      expect(recommendAmpacitySize(copper, 31)).toBe("8");
      expect(recommendAmpacitySize(copper, 35)).toBe("8");
      // 8 AWG copper at 75 °C is 50 A and is not a 240.4(D) size.
      expect(recommendAmpacitySize(copper, 45)).toBe("8");
    });

    it("sizes 18 and 16 AWG copper only from a termination column that lists them", () => {
      const at90 = { ...copper, terminationRating: 90 as const };
      expect(recommendAmpacitySize(at90, 5)).toBe("18");
      expect(recommendAmpacitySize(at90, 7)).toBe("18");
      expect(recommendAmpacitySize(at90, 8)).toBe("16");
      expect(recommendAmpacitySize(at90, 10)).toBe("16");
      expect(recommendAmpacitySize(at90, 11)).toBe("14");
      expect(recommendAmpacitySize(at90, 15)).toBe("14");
      expect(smallConductorNotes(at90, 5, "18")).toEqual([
        "18 AWG copper can be used at this load only with an overcurrent device listed for 18 AWG copper, or a Class CC, J, or T fuse. A continuous load cannot exceed 5.6 A (NEC 240.4(D)(1)).",
      ]);
      expect(smallConductorNotes(at90, 8, "16")).toEqual([
        "NEC 240.4(D) limits 18 AWG copper to a 7 A overcurrent device, so 16 AWG is the smallest size that can be protected at 8 A. Tap conductors and motor circuits under 240.4(E) and (G) can allow a smaller size.",
        "16 AWG copper can be used at this load only with an overcurrent device listed for 16 AWG copper, or a Class CC, J, or T fuse. A continuous load cannot exceed 8 A (NEC 240.4(D)(2)).",
      ]);
      // The same 5 A load at the default 75 °C termination cannot use 18 AWG.
      expect(recommendAmpacitySize(copper, 5)).toBe("14");
      expect(smallConductorNotes(copper, 5, "14")).toEqual([]);
    });

    it("sizes aluminum and copper-clad aluminum at the 15 A and 25 A caps", () => {
      // 12 AWG aluminum is 20 A at 75 °C, so ampacity alone would offer it
      // for a 20 A load. 240.4(D)(6) limits the overcurrent device to 15 A.
      expect(recommendAmpacitySize(aluminum, 15)).toBe("12");
      expect(recommendAmpacitySize(aluminum, 15.5)).toBe("10");
      expect(recommendAmpacitySize(aluminum, 16)).toBe("10");
      // At a 60 °C termination, 12 AWG aluminum's ampacity is 15 A, so a 16 A
      // load is rejected by ampacity as well as by the 15 A cap. The note
      // stays quiet: ampacity, not only 240.4(D), already required 10 AWG.
      const aluminum60 = { ...aluminum, terminationRating: 60 as const };
      expect(recommendAmpacitySize(aluminum60, 15)).toBe("12");
      expect(recommendAmpacitySize(aluminum60, 16)).toBe("10");
      expect(smallConductorNotes(aluminum60, 16, "10")).toEqual([]);
      expect(recommendAmpacitySize(aluminum, 20)).toBe("10");
      // 10 AWG aluminum is 30 A at 75 °C. 240.4(D)(7) stops at 25 A, so 26 A
      // and 30 A both move to 8 AWG. Copper at the same 30 A stays on 10 AWG.
      expect(recommendAmpacitySize(aluminum, 25)).toBe("10");
      expect(recommendAmpacitySize(aluminum, 26)).toBe("8");
      expect(recommendAmpacitySize(aluminum, 30)).toBe("8");
      expect(recommendAmpacitySize(copper, 30)).toBe("10");
    });

    it("does not multiply the cap by ambient or bundling corrections", () => {
      // 14 AWG copper, 40 °C, 90 °C column: 25 A × 0.91 = 22.75 A, then the
      // 75 °C termination limits it to 20 A. That is still above a 15 A load,
      // and 240.4(D)(3) still allows a 15 A device. Derating the 15 A cap
      // itself (15 × 0.91) would wrongly reject 14 AWG.
      expect(
        recommendAmpacitySize(
          { ...copper, ambientC: 40, currentCarrying: 3 },
          15,
        ),
      ).toBe("14");
    });

    it("lets a corrected ampacity below the cap force a larger size", () => {
      // 10 current-carrying conductors → 50% adjustment.
      // 14 AWG: 25 × 0.5 = 12.5 A, below a 15 A load, even though the cap is 15 A.
      // 12 AWG: 30 × 0.5 = 15 A, and the 20 A cap still allows the load.
      const bundled = { ...copper, currentCarrying: 10 };
      expect(recommendAmpacitySize(bundled, 15)).toBe("12");
      expect(smallConductorNotes(bundled, 15, "12")).toEqual([]);
    });

    it("still applies the cap when derating leaves ampacity above the load", () => {
      // 4–6 conductors → 80%. 14 AWG derates to 20 A, which carries 18 A, but
      // the overcurrent device still cannot exceed 15 A.
      const bundled = { ...copper, currentCarrying: 4 };
      expect(recommendAmpacitySize(bundled, 18)).toBe("12");
      expect(smallConductorNotes(bundled, 18, "12")).toEqual([
        "NEC 240.4(D) limits 14 AWG copper to a 15 A overcurrent device, so 12 AWG is the smallest size that can be protected at 18 A. Tap conductors and motor circuits under 240.4(E) and (G) can allow a smaller size.",
      ]);
    });

    it("does not suggest 18 or 16 AWG from a column that does not list them", () => {
      expect(
        recommendAmpacitySize({ ...copper, tempRating: 75 }, 5),
      ).toBe("14");
      expect(
        recommendAmpacitySize({ ...copper, tempRating: 60 }, 15),
      ).toBe("14");
    });

    it("explains an upsize and the 18/16 AWG conditions", () => {
      expect(smallConductorNotes(copper, 20, "12")).toEqual([
        "NEC 240.4(D) limits 14 AWG copper to a 15 A overcurrent device, so 12 AWG is the smallest size that can be protected at 20 A. Tap conductors and motor circuits under 240.4(E) and (G) can allow a smaller size.",
      ]);
      expect(smallConductorNotes(aluminum, 20, "10")).toEqual([
        "NEC 240.4(D) limits 12 AWG aluminum and copper-clad aluminum to a 15 A overcurrent device, so 10 AWG is the smallest size that can be protected at 20 A. Tap conductors and motor circuits under 240.4(E) and (G) can allow a smaller size.",
      ]);
      expect(smallConductorNotes(aluminum, 30, "8")).toEqual([
        "NEC 240.4(D) limits 10 AWG aluminum and copper-clad aluminum to a 25 A overcurrent device, so 8 AWG is the smallest size that can be protected at 30 A. Tap conductors and motor circuits under 240.4(E) and (G) can allow a smaller size.",
      ]);
      expect(smallConductorNotes(copper, 30, "10")).toEqual([]);
      expect(smallConductorNotes(copper, 20, null)).toEqual([]);
    });
  });
});
