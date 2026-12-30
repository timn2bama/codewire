import { describe, expect, it } from "vitest";
import { calcEgc, calcGec } from "./grounding";
import { GROUNDING_CIRCULAR_MILS } from "../nec/2023/grounding";

describe("GEC calculator (Table 250.66)", () => {
  it("sizes a 3/0 copper service to 4 AWG copper", () => {
    const result = calcGec({
      serviceMaterial: "cu",
      serviceSize: "3/0",
      parallelSets: 1,
      gecMaterial: "cu",
      electrode: "water-pipe",
      soleConnection: false,
    });
    expect(result?.tableSize).toBe("4");
    expect(result?.size).toBe("4");
  });

  it("sums parallel sets per Table 250.66 Note 1", () => {
    // Two 3/0 copper = 335,600 cmil, which is over 3/0 through 350 kcmil.
    const result = calcGec({
      serviceMaterial: "cu",
      serviceSize: "3/0",
      parallelSets: 2,
      gecMaterial: "cu",
      electrode: "water-pipe",
      soleConnection: false,
    });
    expect(result?.equivalentCm).toBe(GROUNDING_CIRCULAR_MILS["3/0"] * 2);
    expect(result?.size).toBe("2");
  });

  it("caps a sole rod connection at 6 AWG copper (250.66(A))", () => {
    const result = calcGec({
      serviceMaterial: "cu",
      serviceSize: "500",
      parallelSets: 1,
      gecMaterial: "cu",
      electrode: "rod-pipe-plate",
      soleConnection: true,
    });
    expect(result?.tableSize).toBe("1/0");
    expect(result?.size).toBe("6");
    expect(result?.capApplied).toBe("250.66(A)");
  });

  it("caps a sole rod connection at 4 AWG aluminum (250.66(A))", () => {
    const result = calcGec({
      serviceMaterial: "cu",
      serviceSize: "500",
      parallelSets: 1,
      gecMaterial: "al",
      electrode: "rod-pipe-plate",
      soleConnection: true,
    });
    expect(result?.tableSize).toBe("3/0");
    expect(result?.size).toBe("4");
  });

  it("caps a sole concrete-encased connection at 4 AWG copper (250.66(B))", () => {
    const result = calcGec({
      serviceMaterial: "cu",
      serviceSize: "500",
      parallelSets: 1,
      gecMaterial: "cu",
      electrode: "concrete-encased",
      soleConnection: true,
    });
    expect(result?.tableSize).toBe("1/0");
    expect(result?.size).toBe("4");
    expect(result?.capApplied).toBe("250.66(B)");
  });

  it("does not apply the rod cap when the GEC is not the sole connection", () => {
    const result = calcGec({
      serviceMaterial: "cu",
      serviceSize: "500",
      parallelSets: 1,
      gecMaterial: "cu",
      electrode: "rod-pipe-plate",
      soleConnection: false,
    });
    expect(result?.size).toBe("1/0");
    expect(result?.capApplied).toBeNull();
  });

  it("caps a sole ground-ring connection at the ring conductor (250.66(C))", () => {
    const result = calcGec({
      serviceMaterial: "cu",
      serviceSize: "500",
      parallelSets: 1,
      gecMaterial: "cu",
      electrode: "ground-ring",
      soleConnection: true,
      ringSize: "2",
    });
    expect(result?.tableSize).toBe("1/0");
    expect(result?.size).toBe("2");
    expect(result?.capApplied).toBe("250.66(C)");
  });
});

describe("EGC calculator (Table 250.122)", () => {
  it("sizes a 20 A copper circuit to 12 AWG", () => {
    const result = calcEgc({
      ocpdAmps: 20,
      egcMaterial: "cu",
      ungroundedMaterial: "cu",
      minimumUngroundedSize: "12",
      installedUngroundedSize: "12",
    });
    expect(result?.size).toBe("12");
    expect(result?.upsizingApplied).toBe(false);
  });

  it("upsizes the EGC proportionally under 250.122(B)", () => {
    // 20 A, table EGC 12 AWG (6530 cmil). Ungrounded 12 → 10 AWG
    // (10380 / 6530). Required EGC cmil = 6530 * 10380/6530 = 10380 → 10 AWG.
    const result = calcEgc({
      ocpdAmps: 20,
      egcMaterial: "cu",
      ungroundedMaterial: "cu",
      minimumUngroundedSize: "12",
      installedUngroundedSize: "10",
    });
    expect(result?.tableSize).toBe("12");
    expect(result?.upsizingApplied).toBe(true);
    expect(result?.size).toBe("10");
  });

  it("does not require the EGC to exceed the ungrounded conductor (250.122(A))", () => {
    const result = calcEgc({
      ocpdAmps: 20,
      egcMaterial: "cu",
      ungroundedMaterial: "cu",
      minimumUngroundedSize: "12",
      installedUngroundedSize: "12",
    });
    expect(result?.size).toBe("12");
  });

  it("uses the 60 A row for a 30 A device", () => {
    const result = calcEgc({
      ocpdAmps: 30,
      egcMaterial: "cu",
      ungroundedMaterial: "cu",
      minimumUngroundedSize: "10",
      installedUngroundedSize: "10",
    });
    expect(result?.tableRowAmps).toBe(60);
    expect(result?.size).toBe("10");
  });
});
