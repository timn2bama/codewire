import { smallConductorOcpdLimit } from "../../lib/calc/ampacity";
import {
  AMPACITY_310_16,
  AMBIENT_CORRECTION_RANGES,
  bundlingAdjustment,
} from "../../lib/nec/2023";
import { sizeLabel } from "../../lib/nec/types";
import {
  ampCell,
  factorCell,
  fmtFixed,
  REFERENCE_SIZES,
  type CalculatorReference,
  type ReferenceTable,
} from "./shared";

export function ampacityReference(): CalculatorReference {
  const table310: ReferenceTable = {
    caption:
      "NEC Table 310.16 — copper and aluminum ampacity at 60°C, 75°C, and 90°C",
    headers: [
      "Size",
      "Cu 60°C",
      "Cu 75°C",
      "Cu 90°C",
      "Al 60°C",
      "Al 75°C",
      "Al 90°C",
    ],
    rows: REFERENCE_SIZES.map((size) => {
      const cu = AMPACITY_310_16.cu[size];
      const al = AMPACITY_310_16.al[size];
      return [
        sizeLabel(size),
        ampCell(cu[60]),
        ampCell(cu[75]),
        ampCell(cu[90]),
        ampCell(al[60]),
        ampCell(al[75]),
        ampCell(al[90]),
      ];
    }),
  };

  const ambient: ReferenceTable = {
    caption:
      "NEC Table 310.15(B)(1) — ambient temperature correction, based on 30°C",
    headers: ["Ambient range", "60°C factor", "75°C factor", "90°C factor"],
    rows: AMBIENT_CORRECTION_RANGES.map((range, index) => {
      const prev = index === 0 ? null : AMBIENT_CORRECTION_RANGES[index - 1]!.maxC;
      const label =
        prev === null ? `≤ ${range.maxC}°C` : `${prev + 1}–${range.maxC}°C`;
      return [
        label,
        factorCell(range.f[60]),
        factorCell(range.f[75]),
        factorCell(range.f[90]),
      ];
    }),
  };

  const bundlingBands = [
    { label: "4–6", count: 4 },
    { label: "7–9", count: 7 },
    { label: "10–20", count: 10 },
    { label: "21–30", count: 21 },
    { label: "31–40", count: 31 },
    { label: "41 or more", count: 41 },
  ];
  const bundling: ReferenceTable = {
    caption:
      "NEC Table 310.15(C)(1) — adjustment for more than three current-carrying conductors",
    headers: ["Current-carrying conductors", "Adjustment factor"],
    rows: bundlingBands.map((band) => [
      band.label,
      `${Math.round(bundlingAdjustment(band.count) * 100)}%`,
    ]),
  };

  const ocpd: ReferenceTable = {
    caption: "NEC 240.4(D) small-conductor overcurrent caps used by this calculator",
    headers: ["Conductor", "Maximum overcurrent device"],
    rows: [
      ["14 AWG copper", `${smallConductorOcpdLimit("cu", "14")} A`],
      ["12 AWG copper", `${smallConductorOcpdLimit("cu", "12")} A`],
      ["10 AWG copper", `${smallConductorOcpdLimit("cu", "10")} A`],
      ["12 AWG aluminum", `${smallConductorOcpdLimit("al", "12")} A`],
      ["10 AWG aluminum", `${smallConductorOcpdLimit("al", "10")} A`],
    ],
  };

  const cu12_90 = AMPACITY_310_16.cu["12"][90]!;
  const cu12_75 = AMPACITY_310_16.cu["12"][75]!;
  const ambient40 = AMBIENT_CORRECTION_RANGES.find((range) => range.maxC === 40)!
    .f[90]!;
  const bundle = bundlingAdjustment(6);
  const derated = cu12_90 * ambient40 * bundle;
  const usable = Math.min(derated, cu12_75);

  return {
    slug: "ampacity",
    sections: [
      {
        heading: "NEC ampacity and derating tables",
        paragraphs: [
          "Usable ampacity starts in Table 310.16, then takes the ambient correction in Table 310.15(B)(1) and the bundling adjustment in Table 310.15(C)(1). After those factors, 110.14(C) still caps the result at the termination temperature column. The tables below are the NEC 2023 values stored for this calculator, from 14 AWG through 500 kcmil. Aluminum has no 14 AWG row in Table 310.16.",
          "Table 310.16 assumes not more than three current-carrying conductors and a 30°C ambient. Neutral conductors that carry only unbalanced current from other conductors of the same circuit are not counted as current-carrying in the usual 310.15(E) cases; a 3-wire single-phase circuit and a 4-wire three-phase wye can treat the neutral that way when the code conditions are met. Count every current-carrying conductor before you pick a bundling row.",
        ],
        tables: [table310, ambient, bundling, ocpd],
      },
      {
        heading: "Terminations and small-conductor caps",
        paragraphs: [
          "NEC 110.14(C) limits the ampacity to the temperature rating of the termination. Most equipment is marked 60°C or 75°C. A 90°C insulation lets you start derating from the 90°C column, which is the usual field method, but the finished ampacity still cannot exceed the 60°C or 75°C column that the lug or breaker allows. If the termination column does not list the size, that size has no usable ampacity at that termination. The calculator shows that condition instead of substituting the 90°C number.",
          "NEC 240.4(D) caps the overcurrent device on small conductors. Those caps do not rise when ambient or bundling changes the ampacity. Copper 14 AWG is limited to 15 A, 12 AWG to 20 A, and 10 AWG to 30 A. Aluminum and copper-clad aluminum 12 AWG is limited to 15 A, and 10 AWG to 25 A. Tap conductors and motor circuits under 240.4(E) and 240.4(G) can allow a smaller conductor; this calculator applies the general 240.4(D) rule.",
        ],
      },
      {
        heading: "Worked example",
        paragraphs: [
          `Take 12 AWG copper THHN, 90°C insulation, 40°C ambient, six current-carrying conductors, and 75°C terminations. Table 310.16 lists 12 AWG copper at ${cu12_90} A in the 90°C column and ${cu12_75} A in the 75°C column. Table 310.15(B)(1) gives a 90°C correction of ${fmtFixed(ambient40, 2)} at 40°C. Six current-carrying conductors use the ${Math.round(bundle * 100)} percent bundling factor. Derated ampacity is ${cu12_90} × ${fmtFixed(ambient40, 2)} × ${fmtFixed(bundle, 2)} = ${fmtFixed(derated, 2)} A.`,
          `The 75°C termination limit is ${cu12_75} A. Usable ampacity is the smaller of ${fmtFixed(derated, 2)} A and ${cu12_75} A, which is ${fmtFixed(usable, 2)} A. Separately, 240.4(D) still limits a 12 AWG copper branch circuit to a 20 A overcurrent device. Derating changed the ampacity; it did not raise the breaker cap.`,
          "If the same conductor landed on a 60°C termination, the usable ampacity could not exceed the 60°C column, which is 20 A for 12 AWG copper, and only after the derated value is compared with that lower cap.",
        ],
      },
      {
        heading: "Common mistakes",
        paragraphs: [
          "Ampacity mistakes usually come from using the wrong column or skipping a factor.",
        ],
        bullets: [
          "Using the 90°C ampacity at a 75°C or 60°C termination. 110.14(C) forbids that.",
          "Derating from the 75°C column when the insulation is 90°C. Start from the insulation column, then apply the termination cap.",
          "Forgetting bundling when more than three current-carrying conductors share the raceway.",
          "Counting a 3-wire or 4-wire neutral as current-carrying when 310.15(E) says it is not, or skipping a neutral that does carry current.",
          "Raising a 20 A breaker on 12 AWG copper because derating was not needed. 240.4(D) still caps the device.",
          "Using copper ampacity for aluminum of the same size.",
        ],
      },
    ],
  };
}

export const reference = ampacityReference();
