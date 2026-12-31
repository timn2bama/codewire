import { BOX_FILL_ALLOWANCE, BOX_FILL_SIZES, COMMON_BOXES } from "../../lib/nec/2023";
import { sizeLabel } from "../../lib/nec/types";
import {
  fmtFixed,
  maxConductors,
  type CalculatorReference,
  type ReferenceTable,
} from "./shared";

export function boxFillReference(): CalculatorReference {
  const tableA: ReferenceTable = {
    caption:
      "NEC Table 314.16(A) box fill chart — metal box volumes and maximum conductor counts derived from Table 314.16(B)",
    headers: [
      "Box",
      "Volume (in³)",
      ...BOX_FILL_SIZES.map((size) => `Max ${sizeLabel(size)}`),
    ],
    rows: COMMON_BOXES.map((box) => [
      box.label,
      fmtFixed(box.volume, 1),
      ...BOX_FILL_SIZES.map((size) => maxConductors(box.volume, size)),
    ]),
  };

  const tableB: ReferenceTable = {
    caption: "NEC Table 314.16(B) — volume allowance per conductor",
    headers: ["Conductor size", "Allowance (in³)"],
    rows: BOX_FILL_SIZES.map((size) => [
      sizeLabel(size),
      fmtFixed(BOX_FILL_ALLOWANCE[size] ?? 0, 2),
    ]),
  };

  const twelve = BOX_FILL_ALLOWANCE["12"]!;
  const example =
    3 * twelve + 2 * twelve + twelve + twelve;

  return {
    slug: "box-fill",
    sections: [
      {
        id: "box-fill-chart",
        heading: "Box fill chart: NEC Tables 314.16(A) and 314.16(B)",
        paragraphs: [
          "Box fill converts every conductor, device, clamp, and equipment ground into a cubic-inch allowance, then compares that total with the box volume. Table 314.16(A) lists standard metal box volumes. Table 314.16(B) lists the allowance for each conductor size from 18 AWG through 6 AWG. The calculator uses the volumes and allowances stored in this app's NEC 2023 data.",
          "The maximum conductor counts in the Table 314.16(A) chart below are not a second NEC column. They are the box volume divided by the Table 314.16(B) allowance for that size, rounded down, with no devices, clamps, or grounds. A real device box almost always holds fewer circuit conductors than that bare maximum, because the yoke, clamps, and grounds consume allowances too. If the box is marked with a volume that is not in the picker, type the marked volume.",
        ],
        tables: [tableA, tableB],
      },
      {
        heading: "How to calculate box fill",
        paragraphs: [
          "NEC 314.16 is a counting rule first and a multiplication rule second. Apply 314.16(B)(1) through 314.16(B)(5) in order so nothing is counted twice and nothing is skipped. Then add the Table 314.16(B) allowances and compare the total with the box volume from Table 314.16(A) or the volume marked on the box.",
        ],
        bullets: [
          "314.16(B)(1) insulated conductors: each conductor that originates outside the box and terminates or is spliced inside counts once at its own size. A conductor that passes through without a splice or termination also counts once. A conductor that starts and ends inside the box, with no part leaving, does not count. A looped unbroken conductor at least 12 inches long counts twice.",
          "314.16(B)(2) cable clamps: one or more internal cable clamps count as a single allowance, based on the largest conductor in the box. An equipment grounding conductor can set that size when it is larger than the circuit conductors. Connectors outside the box do not add a clamp allowance.",
          "314.16(B)(3) support fittings: each fixture stud or hickey counts as one allowance of the largest conductor in the box.",
          "314.16(B)(4) devices or equipment: each yoke or strap that holds a device counts as two allowances of the largest conductor connected to that device. A device or utilization equipment wider than a single 2 inch device box counts a double volume allowance for each gang required for mounting.",
          "314.16(B)(5) equipment grounding conductors: up to four equipment grounding conductors that enter the box count as one allowance of the largest of them. Each additional entering equipment grounding conductor adds one quarter of that allowance. NEC 2023 counts an isolated-ground equipment grounding conductor, including one run for a 250.146(D) receptacle, in that same entering-ground count. The 2023 text does not add a separate extra allowance for the isolated-ground conductor. The calculator currently takes the largest equipment ground size and applies the single-allowance rule; it does not yet add the extra quarter-allowances for a fifth and later ground. If you have more than four equipment grounds, add those quarter-allowances by hand after the calculator result.",
        ],
      },
      {
        heading: "Worked example",
        paragraphs: [
          `A device box contains three 12 AWG circuit conductors, one receptacle yoke, internal clamps, and one 12 AWG equipment ground. Table 314.16(B) lists 12 AWG at ${fmtFixed(twelve, 2)} in³. The three circuit conductors use ${fmtFixed(3 * twelve, 2)} in³. The yoke uses two allowances, ${fmtFixed(2 * twelve, 2)} in³. The clamps use one allowance, ${fmtFixed(twelve, 2)} in³. The equipment grounds together use one allowance, ${fmtFixed(twelve, 2)} in³. The required volume is ${fmtFixed(example, 2)} in³.`,
          `A 4 inch square by 1-1/2 inch box in the picker is ${fmtFixed(COMMON_BOXES.find((box) => box.volume === 21)?.volume ?? 21, 1)} in³, so ${fmtFixed(example, 2)} in³ fits. A 3 by 2 by 2-1/2 inch device box is 12.5 in³ and does not fit. The calculator shows the same total when you enter those inputs.`,
          "If a second device is added on a two-gang strap, add another two 12 AWG allowances. If a 10 AWG equipment ground is present, the ground allowance and, when clamps are present, the clamp allowance both follow the largest applicable conductor under 314.16(B)(2) and (B)(5).",
        ],
      },
      {
        heading: "Common mistakes",
        paragraphs: [
          "Box fill fails inspections when the count is short, not when the arithmetic is hard.",
        ],
        bullets: [
          "Counting a device as one conductor instead of two allowances of the largest conductor on that yoke.",
          "Counting each internal clamp separately. All internal clamps together count once.",
          "Skipping the equipment grounding conductors. They count, even though they share one allowance.",
          "Using the circuit-conductor size for the clamp allowance when a larger equipment ground is in the box.",
          "Using a catalog volume that does not match the volume marked on the box.",
          "Forgetting the extra quarter-allowance for each equipment ground beyond four.",
          "Trying to apply Table 314.16(B) to conductors larger than 6 AWG. Those sizes are outside this table and this calculator.",
        ],
      },
    ],
  };
}

export const reference = boxFillReference();
