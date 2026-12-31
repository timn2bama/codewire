import { describe, expect, it } from "vitest";
import { calcConduitFill, maxSameSizeConductors } from "../src/lib/calc/conduitFill";
import { conduitFillReference } from "../src/content/references/conduit-fill";
import { renderCalculatorReferenceHtml } from "../src/content/calculatorReferences";
import {
  FILL_CHART_CONDUIT_TYPES,
  FILL_CHART_SIZES,
} from "../src/content/references/shared";
import { CONDUIT_TYPE_LABEL, tradeSizesFor } from "../src/lib/nec/2023";
import { sizeLabel } from "../src/lib/nec/types";

describe("conduit fill chart", () => {
  it("prints the same maximum counts the calculator accepts", () => {
    const html = renderCalculatorReferenceHtml("conduit-fill");
    expect(html).toContain('id="conduit-fill-chart"');
    expect(html).toContain("Conduit Fill Chart (NEC 2023 Chapter 9)");
    expect(html).toContain("Annex C");

    const spots = [
      { type: "EMT", tradeSize: '1/2"', size: "12" },
      { type: "PVC40", tradeSize: '3/4"', size: "10" },
      { type: "PVC80", tradeSize: '1"', size: "8" },
      { type: "RMC", tradeSize: '2"', size: "4/0" },
    ] as const;

    for (const spot of spots) {
      const max = maxSameSizeConductors(
        spot.type,
        spot.tradeSize,
        "THHN",
        spot.size,
      );
      expect(
        calcConduitFill({
          type: spot.type,
          tradeSize: spot.tradeSize,
          conductors: [{ insulation: "THHN", size: spot.size, quantity: max }],
        }).pass,
      ).toBe(true);
      expect(
        calcConduitFill({
          type: spot.type,
          tradeSize: spot.tradeSize,
          conductors: [
            { insulation: "THHN", size: spot.size, quantity: max + 1 },
          ],
        }).pass,
      ).toBe(false);
    }

    const chart = conduitFillReference().sections.find(
      (section) => section.id === "conduit-fill-chart",
    );
    expect(chart?.tables?.length).toBe(1 + FILL_CHART_CONDUIT_TYPES.length);

    for (const type of FILL_CHART_CONDUIT_TYPES) {
      const table = chart?.tables?.find((entry) =>
        entry.caption.includes(CONDUIT_TYPE_LABEL[type]),
      );
      expect(table, type).toBeTruthy();
      expect(table?.headers).toEqual([
        "Trade size",
        ...FILL_CHART_SIZES.map((size) => sizeLabel(size)),
      ]);
      for (const tradeSize of tradeSizesFor(type)) {
        const row = table?.rows.find((entry) => entry[0] === tradeSize);
        expect(row, `${type} ${tradeSize}`).toBeTruthy();
        FILL_CHART_SIZES.forEach((size, index) => {
          expect(row?.[index + 1]).toBe(
            String(maxSameSizeConductors(type, tradeSize, "THHN", size)),
          );
        });
      }
    }
  });

  it("matches Annex C same-size THHN counts, including the Note 7 cells", () => {
    // Values below are the THHN/THWN-2 counts from the Annex C tables
    // reproduced with the IRC conduit-fill tables that cite those Annex C
    // tables, plus the NEC 2023 Table C.8 RMC row published from NFPA 70.
    // NEC 2023 numbering: C.1 EMT, C.8 RMC, C.9 PVC Schedule 80, C.10 PVC Schedule 40.
    const annexC = [
      { table: "C.1", type: "EMT", tradeSize: '1/2"', size: "14", count: 12 },
      { table: "C.1", type: "EMT", tradeSize: '1/2"', size: "6", count: 2 },
      { table: "C.1", type: "EMT", tradeSize: '1/2"', size: "1/0", count: 1 },
      { table: "C.1", type: "EMT", tradeSize: '3/4"', size: "14", count: 22 },
      { table: "C.1", type: "EMT", tradeSize: '1"', size: "12", count: 26 },
      { table: "C.1", type: "EMT", tradeSize: '1-1/2"', size: "4/0", count: 2 },
      { table: "C.8", type: "RMC", tradeSize: '1/2"', size: "14", count: 13 },
      { table: "C.8", type: "RMC", tradeSize: '1/2"', size: "6", count: 2 },
      { table: "C.8", type: "RMC", tradeSize: '1/2"', size: "1/0", count: 1 },
      { table: "C.8", type: "RMC", tradeSize: '2"', size: "12", count: 102 },
      { table: "C.9", type: "PVC80", tradeSize: '1/2"', size: "14", count: 9 },
      { table: "C.9", type: "PVC80", tradeSize: '2"', size: "4", count: 14 },
      { table: "C.9", type: "PVC80", tradeSize: '1/2"', size: "1", count: 0 },
      { table: "C.10", type: "PVC40", tradeSize: '1/2"', size: "14", count: 11 },
      { table: "C.10", type: "PVC40", tradeSize: '1/2"', size: "1", count: 1 },
      { table: "C.10", type: "PVC40", tradeSize: '2"', size: "4", count: 16 },
    ] as const;

    const html = renderCalculatorReferenceHtml("conduit-fill");
    expect(html).toContain("Note 7");

    for (const cell of annexC) {
      expect(
        maxSameSizeConductors(cell.type, cell.tradeSize, "THHN", cell.size),
        `${cell.table} ${cell.type} ${cell.tradeSize} ${cell.size}`,
      ).toBe(cell.count);
    }
  });
});
