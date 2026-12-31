import { describe, expect, it } from "vitest";
import {
  calcConduitFill,
  conductorsArea,
  maxSameSizeConductors,
  note7ConductorCount,
  recommendConduitSize,
} from "./conduitFill";

describe("conduit fill (Ch.9 Tables 1, 4, 5)", () => {
  it("3+ THHN conductors use the 40% column", () => {
    // 3× 12 AWG THHN (0.0133 each = 0.0399) in 1/2" EMT (0.304 sq in)
    // allowable = 0.304 * 0.40 = 0.1216 -> pass
    const r = calcConduitFill({
      type: "EMT",
      tradeSize: '1/2"',
      conductors: [{ insulation: "THHN", size: "12", quantity: 3 }],
    });
    expect(r.conductorCount).toBe(3);
    expect(r.usedArea).toBeCloseTo(0.0399, 4);
    expect(r.allowablePercent).toBe(0.4);
    expect(r.allowableArea).toBeCloseTo(0.1216, 4);
    expect(r.pass).toBe(true);
  });

  it("single conductor uses the 53% column", () => {
    const r = calcConduitFill({
      type: "EMT",
      tradeSize: '1/2"',
      conductors: [{ insulation: "THHN", size: "8", quantity: 1 }],
    });
    expect(r.allowablePercent).toBe(0.53);
  });

  it("two conductors use the 31% column", () => {
    const r = calcConduitFill({
      type: "EMT",
      tradeSize: '1/2"',
      conductors: [{ insulation: "THHN", size: "10", quantity: 2 }],
    });
    expect(r.allowablePercent).toBe(0.31);
  });

  it("over-filled conduit fails", () => {
    // 10× 4/0 THHN cannot fit in 1" EMT
    const r = calcConduitFill({
      type: "EMT",
      tradeSize: '1"',
      conductors: [{ insulation: "THHN", size: "4/0", quantity: 10 }],
    });
    expect(r.pass).toBe(false);
    expect(r.fillPercent).toBeGreaterThan(100);
  });

  it("recommendConduitSize finds the smallest passing size", () => {
    const conductors = [
      { insulation: "THHN" as const, size: "12" as const, quantity: 9 },
    ];
    const size = recommendConduitSize("EMT", conductors);
    expect(size).not.toBeNull();
    const r = calcConduitFill({ type: "EMT", tradeSize: size!, conductors });
    expect(r.pass).toBe(true);
  });

  it("conductorsArea sums quantity × area", () => {
    const area = conductorsArea([
      { insulation: "THHN", size: "12", quantity: 2 },
      { insulation: "THHN", size: "10", quantity: 1 },
    ]);
    expect(area).toBeCloseTo(0.0133 * 2 + 0.0211, 4);
  });

  it.each([
    ["negative", -3],
    ["zero", 0],
    ["fractional", 1.5],
    ["infinite", Number.POSITIVE_INFINITY],
    ["NaN", Number.NaN],
  ])("rejects %s conductor quantities", (_label, quantity) => {
    const conductors = [
      { insulation: "THHN" as const, size: "12" as const, quantity },
    ];

    expect(() =>
      calcConduitFill({
        type: "EMT",
        tradeSize: '1/2"',
        conductors,
      }),
    ).toThrow(RangeError);
    expect(recommendConduitSize("EMT", conductors)).toBeNull();
  });

  it("applies Chapter 9 Note 7 only to a same-size, same-insulation set", () => {
    // EMT 1/2" 6 AWG THHN: 2 × 0.0507 = 0.1014 exceeds 31% of 0.304 (0.09424),
    // but 0.09424 / 0.0507 = 1.859, and Note 7 rounds 0.8 or larger up to 2.
    const rounded = calcConduitFill({
      type: "EMT",
      tradeSize: '1/2"',
      conductors: [{ insulation: "THHN", size: "6", quantity: 2 }],
    });
    expect(rounded.note7Applied).toBe(true);
    expect(rounded.note7MaxCount).toBe(2);
    expect(rounded.pass).toBe(true);
    expect(rounded.note).toContain("Note 7");

    const mixed = calcConduitFill({
      type: "EMT",
      tradeSize: '1/2"',
      conductors: [
        { insulation: "THHN", size: "6", quantity: 1 },
        { insulation: "THHN", size: "8", quantity: 1 },
      ],
    });
    expect(mixed.note7Applied).toBe(false);
    expect(mixed.note7MaxCount).toBeNull();
    expect(mixed.pass).toBe(mixed.usedArea <= mixed.allowableArea);
    expect(mixed.note).toContain("Mixed sizes");
  });

  it("does not apply Note 7 to THHN mixed with XHHW of the same size", () => {
    // Two 6 AWG THHN conductors pass 1/2" EMT only because Note 7 rounds
    // 0.09424 / 0.0507 = 1.859 up to 2. The same count fails the plain area
    // check once one conductor is XHHW (0.059 sq in).
    const sameInsulation = calcConduitFill({
      type: "EMT",
      tradeSize: '1/2"',
      conductors: [{ insulation: "THHN", size: "6", quantity: 2 }],
    });
    expect(sameInsulation.note7Applied).toBe(true);
    expect(sameInsulation.pass).toBe(true);
    expect(sameInsulation.usedArea).toBeGreaterThan(sameInsulation.allowableArea);

    const mixedInsulation = calcConduitFill({
      type: "EMT",
      tradeSize: '1/2"',
      conductors: [
        { insulation: "THHN", size: "6", quantity: 1 },
        { insulation: "XHHW", size: "6", quantity: 1 },
      ],
    });
    expect(mixedInsulation.note7Applied).toBe(false);
    expect(mixedInsulation.note7MaxCount).toBeNull();
    expect(mixedInsulation.usedArea).toBeCloseTo(0.0507 + 0.059, 4);
    expect(mixedInsulation.usedArea).toBeGreaterThan(mixedInsulation.allowableArea);
    expect(mixedInsulation.pass).toBe(false);
    expect(mixedInsulation.note).toContain("Mixed sizes or insulations");
  });

  it.each([
    [
      "THHN then XHHW",
      [
        { insulation: "THHN" as const, size: "4" as const, quantity: 1 },
        { insulation: "XHHW" as const, size: "4" as const, quantity: 1 },
      ],
    ],
    [
      "XHHW then THHN",
      [
        { insulation: "XHHW" as const, size: "4" as const, quantity: 1 },
        { insulation: "THHN" as const, size: "4" as const, quantity: 1 },
      ],
    ],
  ])(
    "fails one 4 AWG THHN plus one 4 AWG XHHW in 3/4 inch PVC Schedule 40 (%s)",
    (_order, conductors) => {
      // Repo Table 5: 4 AWG THHN is 0.0824 sq in and 4 AWG XHHW is 0.0814 sq in.
      // Combined area is 0.1638 sq in. Table 4 lists 3/4" PVC Schedule 40 at
      // 0.508 sq in, so the two-conductor 31% allowance is 0.15748 sq in.
      // Note 7 on either insulation alone would round up:
      // 0.15748 / 0.0824 = 1.911 and 0.15748 / 0.0814 = 1.935, both at or
      // above 0.8. A mixed set must still fail the plain area check.
      const result = calcConduitFill({
        type: "PVC40",
        tradeSize: '3/4"',
        conductors,
      });
      expect(result.usedArea).toBeCloseTo(0.0824 + 0.0814, 4);
      expect(result.allowableArea).toBeCloseTo(0.508 * 0.31, 5);
      expect(result.usedArea).toBeGreaterThan(result.allowableArea);
      expect(result.note7Applied).toBe(false);
      expect(result.note7MaxCount).toBeNull();
      expect(result.pass).toBe(false);
      expect(note7ConductorCount(result.allowableArea, 0.0824)).toBe(2);
      expect(note7ConductorCount(result.allowableArea, 0.0814)).toBe(2);
    },
  );

  it("fails a mixed-size set that Note 7 would have passed as one size", () => {
    // One 6 AWG and one 4 AWG THHN exceed the 31% allowance in 1/2" EMT.
    // Treating the pull as two 6 AWG THHN conductors would pass under Note 7.
    const mixedSize = calcConduitFill({
      type: "EMT",
      tradeSize: '1/2"',
      conductors: [
        { insulation: "THHN", size: "6", quantity: 1 },
        { insulation: "THHN", size: "4", quantity: 1 },
      ],
    });
    expect(mixedSize.note7Applied).toBe(false);
    expect(mixedSize.note7MaxCount).toBeNull();
    expect(mixedSize.usedArea).toBeCloseTo(0.0507 + 0.0824, 4);
    expect(mixedSize.pass).toBe(false);
    expect(
      calcConduitFill({
        type: "EMT",
        tradeSize: '1/2"',
        conductors: [{ insulation: "THHN", size: "6", quantity: 2 }],
      }).pass,
    ).toBe(true);
  });

  it("counts the largest same-size THHN pull that still passes Table 1", () => {
    const spots = [
      ["EMT", '1/2"', "12"],
      ["PVC40", '3/4"', "10"],
      ["PVC80", '1"', "8"],
      ["RMC", '2"', "4/0"],
    ] as const;

    for (const [type, tradeSize, size] of spots) {
      const max = maxSameSizeConductors(type, tradeSize, "THHN", size);
      expect(max).toBeGreaterThan(0);
      expect(
        calcConduitFill({
          type,
          tradeSize,
          conductors: [{ insulation: "THHN", size, quantity: max }],
        }).pass,
      ).toBe(true);
      expect(
        calcConduitFill({
          type,
          tradeSize,
          conductors: [{ insulation: "THHN", size, quantity: max + 1 }],
        }).pass,
      ).toBe(false);
    }
  });

  it("rejects an empty conductor set", () => {
    expect(() =>
      calcConduitFill({
        type: "EMT",
        tradeSize: '1/2"',
        conductors: [],
      }),
    ).toThrow(RangeError);
  });
});
