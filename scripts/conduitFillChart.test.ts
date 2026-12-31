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
});
