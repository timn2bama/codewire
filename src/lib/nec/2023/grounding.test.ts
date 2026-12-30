import { describe, expect, it } from "vitest";
import {
  TABLE_250_66,
  TABLE_250_122,
  gecFromTable250_66,
  egcFromTable250_122,
  table250_66Row,
  table250_122Row,
  GROUNDING_CIRCULAR_MILS,
} from "./grounding";

describe("NEC 2023 Table 250.66", () => {
  it("lists every copper and aluminum service-entrance row", () => {
    expect(TABLE_250_66).toHaveLength(7);
    expect(TABLE_250_66.map((row) => [row.gecCopper, row.gecAluminum])).toEqual([
      ["8", "6"],
      ["6", "4"],
      ["4", "2"],
      ["2", "1/0"],
      ["1/0", "3/0"],
      ["2/0", "4/0"],
      ["3/0", "250"],
    ]);
  });

  it("uses 1,100,000 circular mils as the Table 250.66 copper boundary", () => {
    expect(GROUNDING_CIRCULAR_MILS["1100"]).toBe(1_100_000);
    expect(table250_66Row("cu", 1_100_000).copperLabel).toBe(
      "Over 600 kcmil through 1100 kcmil",
    );
    expect(gecFromTable250_66("cu", "cu", 1_100_000)).toBe("2/0");
    expect(gecFromTable250_66("cu", "al", 1_100_000)).toBe("4/0");
    expect(table250_66Row("cu", 1_100_001).copperLabel).toBe("Over 1100 kcmil");
    expect(gecFromTable250_66("cu", "cu", 1_100_001)).toBe("3/0");
    expect(gecFromTable250_66("cu", "al", 1_100_001)).toBe("250");
  });

  it.each([
    ["cu", "2", "8", "6"],
    ["cu", "1", "6", "4"],
    ["cu", "1/0", "6", "4"],
    ["cu", "2/0", "4", "2"],
    ["cu", "3/0", "4", "2"],
    ["cu", "4/0", "2", "1/0"],
    ["cu", "350", "2", "1/0"],
    ["cu", "400", "1/0", "3/0"],
    ["cu", "600", "1/0", "3/0"],
    ["cu", "700", "2/0", "4/0"],
    ["cu", "1100", "2/0", "4/0"],
    ["cu", "1250", "3/0", "250"],
    ["al", "1/0", "8", "6"],
    ["al", "2/0", "6", "4"],
    ["al", "3/0", "6", "4"],
    ["al", "4/0", "4", "2"],
    ["al", "250", "4", "2"],
    ["al", "300", "2", "1/0"],
    ["al", "500", "2", "1/0"],
    ["al", "600", "1/0", "3/0"],
    ["al", "900", "1/0", "3/0"],
    ["al", "1000", "2/0", "4/0"],
    ["al", "1750", "2/0", "4/0"],
    ["al", "2000", "3/0", "250"],
  ] as const)(
    "%s %s maps to GEC %s Cu / %s Al",
    (material, size, copper, aluminum) => {
      const cm = GROUNDING_CIRCULAR_MILS[size];
      expect(gecFromTable250_66(material, "cu", cm)).toBe(copper);
      expect(gecFromTable250_66(material, "al", cm)).toBe(aluminum);
      expect(table250_66Row(material, cm).gecCopper).toBe(copper);
    },
  );
});

describe("NEC 2023 Table 250.122", () => {
  it("pins every copper and aluminum row from 15 A through 6000 A", () => {
    expect(TABLE_250_122).toEqual([
      { ocpdAmps: 15, copper: "14", aluminum: "12" },
      { ocpdAmps: 20, copper: "12", aluminum: "10" },
      { ocpdAmps: 60, copper: "10", aluminum: "8" },
      { ocpdAmps: 100, copper: "8", aluminum: "6" },
      { ocpdAmps: 200, copper: "6", aluminum: "4" },
      { ocpdAmps: 300, copper: "4", aluminum: "2" },
      { ocpdAmps: 400, copper: "3", aluminum: "1" },
      { ocpdAmps: 500, copper: "2", aluminum: "1/0" },
      { ocpdAmps: 600, copper: "1", aluminum: "2/0" },
      { ocpdAmps: 800, copper: "1/0", aluminum: "3/0" },
      { ocpdAmps: 1000, copper: "2/0", aluminum: "4/0" },
      { ocpdAmps: 1200, copper: "3/0", aluminum: "250" },
      { ocpdAmps: 1600, copper: "4/0", aluminum: "350" },
      { ocpdAmps: 2000, copper: "250", aluminum: "400" },
      { ocpdAmps: 2500, copper: "350", aluminum: "600" },
      { ocpdAmps: 3000, copper: "400", aluminum: "600" },
      { ocpdAmps: 4000, copper: "500", aluminum: "750" },
      { ocpdAmps: 5000, copper: "700", aluminum: "1250" },
      { ocpdAmps: 6000, copper: "800", aluminum: "1250" },
    ]);
  });

  it("uses the next not-exceeding row for ratings between listed values", () => {
    expect(table250_122Row(30)?.ocpdAmps).toBe(60);
    expect(egcFromTable250_122(30, "cu")).toBe("10");
    expect(egcFromTable250_122(225, "al")).toBe("2");
    expect(egcFromTable250_122(6000, "cu")).toBe("800");
    expect(egcFromTable250_122(6001, "cu")).toBeNull();
  });
});
