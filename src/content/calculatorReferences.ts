/**
 * Crawlable NEC reference blocks for the calculator pages.
 *
 * Every numeric cell is read from `src/lib/nec/2023` or the bending geometry
 * module, so the tables cannot drift from the calculators. Prerender and the
 * React landing section both consume this module.
 */
import {
  calcFourPointSaddle,
  calcOffset,
  calcThreePointSaddle,
  OFFSET_ANGLES,
  offsetMultiplier,
  TAKE_UP,
} from "../lib/calc/conduitBending";
import {
  smallConductorOcpdLimit,
} from "../lib/calc/ampacity";
import {
  AMPACITY_310_16,
  AMBIENT_CORRECTION_RANGES,
  BOX_FILL_ALLOWANCE,
  BOX_FILL_SIZES,
  CIRCULAR_MILS,
  COMMON_BOXES,
  CONDUIT_TYPE_LABEL,
  K_CONSTANT,
  STANDARD_OCPD_RATINGS,
  TABLE_4,
  TABLE_5,
  TABLE_250_66,
  TABLE_250_122,
  bundlingAdjustment,
  groundingSizeLabel,
  maxFillPercent,
  type ConduitType,
} from "../lib/nec/2023";
import { calcBreakerSizing } from "../lib/calc/breakerSizing";
import { sizeLabel, type Material, type WireSize } from "../lib/nec/types";

export interface ReferenceTable {
  caption: string;
  headers: string[];
  rows: string[][];
}

export interface ReferenceSection {
  heading: string;
  paragraphs: string[];
  bullets?: string[];
  tables?: ReferenceTable[];
}

export interface CalculatorReference {
  slug: string;
  sections: ReferenceSection[];
}

const FILL_CONDUIT_TYPES: ConduitType[] = [
  "EMT",
  "PVC40",
  "PVC80",
  "RMC",
  "IMC",
  "FMC",
];

const REFERENCE_SIZES: WireSize[] = [
  "14",
  "12",
  "10",
  "8",
  "6",
  "4",
  "3",
  "2",
  "1",
  "1/0",
  "2/0",
  "3/0",
  "4/0",
  "250",
  "300",
  "350",
  "400",
  "500",
];

const BEND_CHART_ANGLES = [10, 15, 22.5, 30, 45, 60] as const;

function fmtFixed(value: number, digits: number): string {
  return value.toFixed(digits);
}

function area(value: number): string {
  return fmtFixed(value, 4).replace(/0+$/, "").replace(/\.$/, "");
}

function ampCell(value: number | null): string {
  return value === null ? "—" : String(value);
}

function factorCell(value: number | null): string {
  return value === null ? "—" : fmtFixed(value, 2);
}

function maxConductors(volume: number, size: WireSize): string {
  const allowance = BOX_FILL_ALLOWANCE[size];
  if (!allowance) return "—";
  return String(Math.floor(volume / allowance));
}

function kResistanceOhmPerKft(material: "cu" | "al", size: WireSize): string {
  const ohmsPerFoot = K_CONSTANT[material] / CIRCULAR_MILS[size];
  return fmtFixed(ohmsPerFoot * 1000, 4);
}

function conduitFillReference(): CalculatorReference {
  const table1: ReferenceTable = {
    caption: "NEC Chapter 9, Table 1 — maximum fill by conductor count",
    headers: ["Conductors in the raceway", "Maximum fill"],
    rows: [
      ["1", `${maxFillPercent(1) * 100}%`],
      ["2", `${maxFillPercent(2) * 100}%`],
      ["3 or more", `${maxFillPercent(3) * 100}%`],
    ],
  };

  const table4: ReferenceTable[] = FILL_CONDUIT_TYPES.map((type) => ({
    caption: `NEC Chapter 9, Table 4 — ${CONDUIT_TYPE_LABEL[type]} interior area and 40% fill`,
    headers: ["Trade size", "Total area (in²)", "40% allowable fill (in²)"],
    rows: Object.entries(TABLE_4[type]).map(([size, total]) => [
      size,
      area(total),
      area(total * maxFillPercent(3)),
    ]),
  }));

  const table5: ReferenceTable = {
    caption:
      "NEC Chapter 9, Table 5 — THHN/THWN-2 and XHHW/XHHW-2 conductor area (in²)",
    headers: ["Size", "THHN / THWN-2", "XHHW / XHHW-2"],
    rows: REFERENCE_SIZES.map((size) => [
      sizeLabel(size),
      area(TABLE_5.THHN[size] ?? 0),
      area(TABLE_5.XHHW[size] ?? 0),
    ]),
  };

  const thhn12 = TABLE_5.THHN["12"]!;
  const emtHalf = TABLE_4.EMT['1/2"'];
  const three12 = thhn12 * 3;
  const allow40 = emtHalf * maxFillPercent(3);

  return {
    slug: "conduit-fill",
    sections: [
      {
        heading: "NEC Chapter 9 fill tables",
        paragraphs: [
          "Conduit fill is a three-table problem. Table 1 sets the percent of the raceway that conductors may occupy. Table 4 gives the interior cross-sectional area of the raceway. Table 5 gives the area of each insulated conductor. The calculator on this page uses those same NEC 2023 values, so a pass or fail here matches the arithmetic below.",
          "Count every conductor that occupies space, including the equipment grounding conductor. A green or bare equipment ground is still a conductor for fill. After you have the count, pick the Table 1 percentage: one conductor uses 53 percent, two conductors use 31 percent, and three or more use 40 percent. The two-conductor 31 percent limit is tighter than the three-or-more 40 percent limit, which surprises people who add a second wire and expect more room.",
          "Chapter 9 also allows 60 percent fill in a nipple that is not more than 24 inches long. That nipple rule is a separate permission. This calculator applies the Table 1 percentages for ordinary raceway runs and does not switch to 60 percent when you enter a short length, because it has no length input. If the raceway is a qualifying nipple, check that 60 percent allowance against the code book.",
        ],
        tables: [table1, ...table4, table5],
      },
      {
        heading: "How to read the fill tables",
        paragraphs: [
          "Start with Table 5. Look up each conductor by insulation and size, multiply by quantity, and add the areas. THHN/THWN-2 and XHHW/XHHW-2 are not interchangeable. At 14 AWG, XHHW is larger than THHN. At 4 AWG and above, the two insulations cross and THHN is the larger area. Mixing leftover XHHW with THHN on the same pull without using each wire's own Table 5 area is a common way to under-count fill.",
          "Next look up the raceway in Table 4. EMT, PVC Schedule 40, PVC Schedule 80, rigid metal, intermediate metal, and flexible metal of the same trade size do not share one interior area. PVC Schedule 80 is smaller inside than Schedule 40. The 40 percent column in the tables above is the ordinary three-or-more allowance. For one conductor, multiply the total area by 0.53. For two conductors, multiply by 0.31.",
          "Compare the conductor total with the allowable area. Fill percent is conductor area divided by the raceway's total interior area, times 100. The raceway passes when the conductor total is less than or equal to the allowable area. The calculator also walks the trade sizes for the selected raceway and names the smallest size that passes.",
        ],
      },
      {
        heading: "Worked example",
        paragraphs: [
          `Three 12 AWG THHN/THWN-2 conductors in 1/2 inch EMT. Table 5 lists 12 AWG THHN at ${area(thhn12)} in², so three conductors occupy ${area(three12)} in². Three conductors use the 40 percent Table 1 limit. Table 4 lists 1/2 inch EMT at ${area(emtHalf)} in², so the allowable fill is ${area(emtHalf)} × 0.40 = ${area(allow40)} in². ${area(three12)} is below ${area(allow40)}, so the pull passes. Fill percent is ${fmtFixed((three12 / emtHalf) * 100, 1)} percent of the EMT interior.`,
          `Add a 12 AWG THHN equipment grounding conductor and the count becomes four. The Table 1 limit stays 40 percent, but the conductor area becomes ${area(thhn12 * 4)} in². That still fits 1/2 inch EMT in this example, yet the same four wires in a smaller raceway or in XHHW can fail. Leaving the equipment ground out of the count is the mistake that makes a failing pull look legal on paper.`,
          `Now keep two 12 AWG THHN conductors and no other wires. Table 1 drops to 31 percent. Allowable fill in 1/2 inch EMT is ${area(emtHalf)} × 0.31 = ${area(emtHalf * 0.31)} in². Two conductors occupy ${area(thhn12 * 2)} in². The arithmetic still passes here, but the 31 percent rule is why a two-wire pull can fail in a raceway that would accept three of the same wires under the 40 percent rule.`,
        ],
      },
      {
        heading: "Common mistakes",
        paragraphs: [
          "These are the fill errors that show up after the pipe is already bent.",
        ],
        bullets: [
          "Forgetting the equipment grounding conductor. Count it in the Table 1 conductor total and add its Table 5 area.",
          "Using 40 percent for a two-conductor pull. Two conductors are limited to 31 percent.",
          "Mixing insulation types and looking up every wire as THHN. Use the Table 5 row for the insulation printed on each conductor.",
          "Using EMT area for PVC, or Schedule 40 area for Schedule 80. Table 4 is specific to the raceway type.",
          "Treating a 24 inch nipple as an ordinary run, or treating an ordinary run as a nipple. The 60 percent nipple allowance is limited to nipples not over 24 inches.",
          "Ignoring that a compact conductor or a different insulation family is outside the Table 5 rows this calculator stores.",
        ],
      },
    ],
  };
}

function boxFillReference(): CalculatorReference {
  const tableA: ReferenceTable = {
    caption:
      "NEC Table 314.16(A) metal box volumes used by this calculator, with conductor counts derived from Table 314.16(B)",
    headers: [
      "Box",
      "Volume (in³)",
      "Max 14 AWG",
      "Max 12 AWG",
      "Max 10 AWG",
    ],
    rows: COMMON_BOXES.map((box) => [
      box.label,
      fmtFixed(box.volume, 1),
      maxConductors(box.volume, "14"),
      maxConductors(box.volume, "12"),
      maxConductors(box.volume, "10"),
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
        heading: "NEC 314.16 box fill tables",
        paragraphs: [
          "Box fill converts every conductor, device, clamp, and equipment ground into a cubic-inch allowance, then compares that total with the box volume. Table 314.16(A) lists standard metal box volumes. Table 314.16(B) lists the allowance for each conductor size from 18 AWG through 6 AWG. The calculator uses the volumes and allowances stored in this app's NEC 2023 data.",
          "The maximum conductor counts in the Table 314.16(A) chart below are not a second NEC column. They are the box volume divided by the Table 314.16(B) allowance for that size, rounded down, with no devices, clamps, or grounds. A real device box almost always holds fewer circuit conductors than that bare maximum, because the yoke, clamps, and grounds consume allowances too. If the box is marked with a volume that is not in the picker, type the marked volume.",
        ],
        tables: [tableA, tableB],
      },
      {
        heading: "Conductor counting rules in 314.16(B)",
        paragraphs: [
          "NEC 314.16(B) is a counting rule first and a multiplication rule second. Apply the paragraphs in order so nothing is counted twice and nothing is skipped.",
        ],
        bullets: [
          "314.16(B)(1) insulated conductors: each conductor that originates outside the box and terminates or is spliced inside counts once at its own size. A conductor that passes through without a splice or termination also counts once. A conductor that starts and ends inside the box, with no part leaving, does not count. A looped unbroken conductor at least 12 inches long counts twice.",
          "314.16(B)(2) cable clamps: one or more internal cable clamps count as a single allowance, based on the largest conductor in the box. An equipment grounding conductor can set that size when it is larger than the circuit conductors. Connectors outside the box do not add a clamp allowance.",
          "314.16(B)(3) support fittings: each fixture stud or hickey counts as one allowance of the largest conductor in the box.",
          "314.16(B)(4) devices or equipment: each yoke or strap that holds a device counts as two allowances of the largest conductor connected to that device. A two-gang strap counts as two yokes.",
          "314.16(B)(5) equipment grounding conductors: all equipment grounds together count as one allowance of the largest ground. When more than four equipment grounding conductors enter the box, add one quarter of the largest grounding-conductor allowance for each ground beyond the fourth. The calculator currently takes the largest equipment ground size and applies the single-allowance rule; it does not yet add the extra quarter-allowances for a fifth and later ground. If you have more than four equipment grounds, add those quarter-allowances by hand after the calculator result.",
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

function ampacityReference(): CalculatorReference {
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

function voltageDropReference(): CalculatorReference {
  const kTable: ReferenceTable = {
    caption: "K values used by the circular-mil voltage drop method",
    headers: ["Material", "K (ohm-circular mil / ft)"],
    rows: [
      ["Copper", String(K_CONSTANT.cu)],
      ["Aluminum", String(K_CONSTANT.al)],
    ],
  };

  const table8: ReferenceTable = {
    caption:
      "NEC Chapter 9, Table 8 circular mils, with DC resistance implied by this calculator's K and circular-mil values",
    headers: [
      "Size",
      "Circular mils",
      "Copper Ω/kft (K ÷ CM)",
      "Aluminum Ω/kft (K ÷ CM)",
    ],
    rows: REFERENCE_SIZES.map((size) => [
      sizeLabel(size),
      CIRCULAR_MILS[size].toLocaleString("en-US"),
      kResistanceOhmPerKft("cu", size),
      kResistanceOhmPerKft("al", size),
    ]),
  };

  const cm12 = CIRCULAR_MILS["12"];
  const vd = (2 * K_CONSTANT.cu * 16 * 100) / cm12;
  const pct = (vd / 120) * 100;

  return {
    slug: "voltage-drop",
    sections: [
      {
        heading: "Voltage drop formulas",
        paragraphs: [
          "This calculator uses the circular-mil K method with circular-mil areas from NEC Chapter 9, Table 8. Single-phase drop in volts is (2 × K × I × L) ÷ (CM × sets). Three-phase drop is (√3 × K × I × L) ÷ (CM × sets). I is load current in amperes, L is one-way length in feet, CM is circular mils, and sets is the number of parallel conductors per phase.",
          "The same result can be written as a DC resistance method: single-phase drop is 2 × I × R × L, and three-phase drop is √3 × I × R × L, where R is ohms per foot. Because this calculator's K method is VD = (m × K × I × L) ÷ CM, the resistance it implies is R = K ÷ CM. The resistance columns below are that identity, computed from the K constants and Table 8 circular mils stored in the app. They are not a transcription of a separate ohm column, and they are not Chapter 9 Table 9 AC values.",
          "Chapter 9 Table 9 AC resistance and reactance are not applied. On large conductors and AC circuits, Table 9 can differ from the K method. Use the code book or an engineering calculation when the inspector or the design requires Table 9.",
        ],
        tables: [kTable, table8],
      },
      {
        heading: "NEC 210.19(A) and 215.2(A) guidance",
        paragraphs: [
          "The informational notes to NEC 210.19(A) and 215.2(A) recommend a maximum 3 percent voltage drop on a branch circuit or a feeder, and a maximum 5 percent combined drop on feeder plus branch. Those notes are recommendations. They are not a mandatory pass/fail rule in the NEC text itself. Many designers and inspectors still treat 3 percent and 5 percent as the field targets, which is why the calculator flags both.",
          "Measure length as the one-way distance from source to load. The factor of 2 in the single-phase formula already accounts for the out-and-back path. Entering round-trip length doubles the drop.",
        ],
      },
      {
        heading: "Worked example",
        paragraphs: [
          `A 120 V single-phase copper branch circuit carries 16 A on 12 AWG for 100 feet one way, one set. Table 8 lists 12 AWG at ${cm12.toLocaleString("en-US")} circular mils. K for copper is ${K_CONSTANT.cu}. Voltage drop is (2 × ${K_CONSTANT.cu} × 16 × 100) ÷ ${cm12} = ${fmtFixed(vd, 2)} V, or ${fmtFixed(pct, 2)} percent. That is over the 3 percent branch-circuit recommendation. The voltage left at the load is ${fmtFixed(120 - vd, 2)} V.`,
          "The same 16 A, 100 foot, 12 AWG aluminum run uses K = 21.2 and drops more voltage, because aluminum's K is higher. A three-phase run of the same length uses √3, about 1.732, instead of 2, so the drop is lower than the single-phase result for the same current, length, and size.",
          "If the drop is over 3 percent, the usual fixes are a larger conductor, a shorter run, a smaller load, a higher system voltage, or parallel sets. The calculator can suggest the smallest listed size that comes back within 3 percent.",
        ],
      },
      {
        heading: "Common mistakes",
        paragraphs: [
          "Voltage drop errors are usually a factor of two, a square-root, or a material mix-up.",
        ],
        bullets: [
          "Entering round-trip distance. The formula already includes the return path on a single-phase circuit.",
          "Using 2 on a three-phase circuit, or √3 on a single-phase circuit.",
          "Using copper K or copper circular mils for an aluminum conductor.",
          "Forgetting parallel sets. Two conductors per phase split the drop.",
          "Treating the 3 percent and 5 percent informational notes as if they were mandatory text, or ignoring them when the AHJ treats them as the job standard.",
          "Assuming this calculator applied Table 9 AC reactance. It did not.",
        ],
      },
      {
        heading: "How to use the Table 8 chart on a real run",
        paragraphs: [
          "Look up the conductor size in the Table 8 chart, confirm the material, and keep the length as the one-way distance. If the circuit uses parallel sets, divide by the number of sets. Recheck the result after any change in load, length, or voltage. A feeder and a branch circuit are checked separately against 3 percent, then together against 5 percent, using the informational notes to 210.19(A) and 215.2(A). When the K method and a Table 9 calculation disagree, follow the method your design documents and AHJ require. This page and the calculator stay on the K method with Table 8 circular mils so the field check remains repeatable.",
        ],
      },
    ],
  };
}

function bendingReference(): CalculatorReference {
  const offsetChart: ReferenceTable = {
    caption:
      "Offset multiplier and shrink per inch of rise, from the calculator's exact geometry",
    headers: ["Angle", "Multiplier (1 ÷ sin θ)", "Shrink per inch of rise"],
    rows: BEND_CHART_ANGLES.map((angle) => {
      const multiplier = offsetMultiplier(angle);
      const shrinkPerInch = calcOffset(1, angle).shrink;
      return [
        `${angle}°`,
        fmtFixed(multiplier, 3),
        fmtFixed(shrinkPerInch, 3),
      ];
    }),
  };

  const saddle3 = calcThreePointSaddle(1);
  const saddleChart: ReferenceTable = {
    caption: "Three-point and four-point saddle reference, per inch of depth",
    headers: ["Saddle", "Marks", "Shrink per inch of depth"],
    rows: [
      [
        "Three-point (45° center, 22.5° outers)",
        `${fmtFixed(saddle3.outerMarkDistance, 3)} in. from center to each outer mark`,
        fmtFixed(saddle3.shrink, 4),
      ],
      ...OFFSET_ANGLES.map((angle) => {
        const saddle = calcFourPointSaddle(1, angle);
        return [
          `Four-point at ${angle}°`,
          `${fmtFixed(saddle.riseDistance, 3)} in. between each offset pair`,
          fmtFixed(saddle.shrink, 3),
        ];
      }),
    ],
  };

  const stubSizes = ['1/2"', '3/4"', '1"', '1-1/4"'] as const;
  const stubTable: ReferenceTable = {
    caption: "90° EMT stub-up deduct (take-up) used by this calculator",
    headers: ["EMT trade size", "Take-up (in.)"],
    rows: stubSizes.map((size) => [size, String(TAKE_UP[size])]),
  };

  const sixInch30 = calcOffset(6, 30);

  return {
    slug: "bending",
    sections: [
      {
        heading: "Offset, saddle, and stub-up charts",
        paragraphs: [
          "Conduit bending on this page is field geometry. There is no NEC table of offset multipliers. The charts use the same formulas as the calculator: offset distance between marks equals rise divided by sin(angle), and shrink equals rise times tan(angle ÷ 2). The calculator offers 10°, 22.5°, 30°, 45°, and 60°. The 15° row is included on this chart from the same formulas so a 15° field bend can be marked even though the calculator's angle list does not currently offer 15°.",
          "A three-point saddle uses a 45° center bend and two 22.5° outer bends. Each outer mark is 2.5 times the obstruction depth from the center, and shrink is 0.1875 times the depth. A four-point saddle is two offsets back to back, so shrink is counted twice. A 90° stub mark is the desired stub height minus the EMT take-up stored for that trade size.",
        ],
        tables: [offsetChart, saddleChart, stubTable],
      },
      {
        heading: "Worked examples",
        paragraphs: [
          `Offset: raise a run 6 inches with 30° bends. The multiplier is ${fmtFixed(sixInch30.multiplier, 3)}, so the distance between marks is ${fmtFixed(sixInch30.distanceBetweenMarks, 2)} inches. Shrink is ${fmtFixed(sixInch30.shrink, 2)} inches. Place the first mark, measure ${fmtFixed(sixInch30.distanceBetweenMarks, 2)} inches to the second mark, and add the shrink to the overall length before you cut or before you start the run if the finished length must land on a coupling.`,
          `Three-point saddle: cross a 4 inch obstruction. Each outer mark is 2.5 × 4 = 10 inches from the center mark. Shrink is 0.1875 × 4 = 0.75 inches. Four-point saddle: the same 4 inch depth at 30° uses a ${fmtFixed(calcFourPointSaddle(4, 30).riseDistance, 2)} inch rise on each offset and ${fmtFixed(calcFourPointSaddle(4, 30).shrink, 2)} inches of shrink for the pair.`,
          `Stub-up: a 12 inch finished stub in 1/2 inch EMT uses a ${TAKE_UP['1/2"']} inch take-up, so the mark is 12 − ${TAKE_UP['1/2"']} = ${12 - TAKE_UP['1/2"']} inches from the end of the conduit. Confirm the bender's own deduct when it differs from these stored take-up values.`,
        ],
      },
      {
        heading: "Common mistakes",
        paragraphs: [
          "Most bad bends are marking errors, not math errors.",
        ],
        bullets: [
          "Forgetting shrink. The offset uses up length along the run, so the far end comes up short.",
          "Exceeding 360 degrees of total bends between pull points. NEC 358.26 limits EMT to the equivalent of four quarter bends, 360 degrees total, between pull points.",
          "Measuring from the wrong end of the bender shoe, or mixing the star, arrow, and rim marks.",
          "Using a rounded pocket-card multiplier when the calculator's exact 1 ÷ sin(angle) value is what this page reports.",
          "Using 1/2 inch take-up on 3/4 inch EMT, or the reverse.",
          "Marking a four-point saddle as if it were a three-point saddle. The four-point saddle is two offsets, and shrink is doubled.",
        ],
      },
      {
        heading: "Marking the conduit before the first bend",
        paragraphs: [
          "Lay the conduit on a flat surface and keep the bender facing the same way for both bends of an offset. The first mark is the start of the offset. The second mark is the first mark plus the distance between bends from the chart. After the first bend, the conduit has already shrunk, so the second mark is measured along the original straight length, not along a guessed finished length. For a stub-up, measure from the end of the conduit to the mark, then subtract take-up so the finished stub lands at the height you need. For a saddle, mark the center on the obstruction, then measure out to the outer marks. Keep the total bend angle between pull points at or under 360 degrees, as NEC 358.26 requires for EMT. If a run needs more bend than that, add a pull point instead of forcing another bend into the same section.",
        ],
      },
    ],
  };
}

function smallestWireForBreaker(
  material: Material,
  termination: 60 | 75,
  amps: number,
): string {
  const result = calcBreakerSizing({
    loadUnit: "amps",
    continuous: 0,
    noncontinuous: amps,
    voltage: 240,
    phase: "single",
    material,
    terminationRating: termination,
    insulationRating: 90,
    ambientC: 30,
    currentCarrying: 3,
    multioutletReceptacleBranch: false,
  });
  return result ? sizeLabel(result.wireSize) : "parallel / larger";
}

function groundingReference(): CalculatorReference {
  const table25066: ReferenceTable = {
    caption:
      "NEC 2023 Table 250.66 — grounding electrode conductor from the largest ungrounded service-entrance conductor",
    headers: [
      "Copper service",
      "Aluminum service",
      "GEC copper",
      "GEC aluminum",
    ],
    rows: TABLE_250_66.map((row) => [
      row.copperLabel,
      row.aluminumLabel,
      groundingSizeLabel(row.gecCopper),
      groundingSizeLabel(row.gecAluminum),
    ]),
  };

  const table250122: ReferenceTable = {
    caption:
      "NEC 2023 Table 250.122 — minimum equipment grounding conductor, not exceeding the listed overcurrent rating",
    headers: ["OCPD not exceeding", "Copper EGC", "Aluminum EGC"],
    rows: TABLE_250_122.map((row) => [
      `${row.ocpdAmps} A`,
      groundingSizeLabel(row.copper),
      groundingSizeLabel(row.aluminum),
    ]),
  };

  return {
    slug: "grounding-bonding",
    sections: [
      {
        heading: "NEC 2023 grounding and bonding tables",
        paragraphs: [
          "Two different conductors are easy to mix up on a service. The grounding electrode conductor (GEC) connects the service grounded conductor and equipment to the grounding electrode system. Table 250.66 sizes that GEC from the largest ungrounded service-entrance conductor, or from the equivalent area of parallel sets. The equipment grounding conductor (EGC) is the fault-return path on a branch circuit or feeder. Table 250.122 sizes that EGC from the overcurrent device ahead of the circuit, not from the load current and not from the GEC table.",
          "The tables below are the NEC 2023 values stored for this calculator. Aluminum means aluminum or copper-clad aluminum. A rating that falls between two Table 250.122 rows uses the next higher not-exceeding row: a 30 A, 40 A, or 50 A device all use the 60 A row. Table 250.66 is read the same way from the service-conductor range, including the over-3/0 through 350 kcmil copper row and the matching aluminum ranges.",
        ],
        tables: [table25066, table250122],
      },
      {
        heading: "Parallel sets, electrode caps, and 250.122(B)",
        paragraphs: [
          "Table 250.66 Note 1 covers parallel service-entrance conductors. Add the circular-mil area of the corresponding ungrounded conductors of each set, then read the table from that equivalent area. Two 3/0 AWG copper conductors per phase equal 335,600 circular mils, which is over 3/0 AWG through 350 kcmil, so the full-size GEC is 2 AWG copper or 1/0 AWG aluminum.",
          "The table size is not always the installed size. NEC 250.66(A) says the portion of the GEC that is the sole connection to a rod, pipe, or plate electrode is not required to be larger than 6 AWG copper or 4 AWG aluminum. NEC 250.66(B) says the sole connection to a concrete-encased electrode is not required to be larger than 4 AWG copper. NEC 250.66(C) says the sole connection to a ground ring is not required to be larger than the ring conductor. Those caps apply only to that sole-connection portion. The GEC to a metal water pipe or building steel still uses the full Table 250.66 size.",
          "On branch circuits and feeders, 250.122(B) requires a wire-type EGC to increase in proportion to the circular-mil area of the ungrounded conductors when those ungrounded conductors are increased for a reason other than 310.15(B) ambient correction or 310.15(C) bundling. Voltage-drop upsizing is the usual field case. NEC 250.122(A) still says the EGC is not required to be larger than the circuit conductors supplying the equipment.",
        ],
      },
      {
        heading: "Worked example",
        paragraphs: [
          "GEC with a rod cap: a 400 A dwelling service uses 500 kcmil copper service-entrance conductors. Table 250.66 lists over 350 kcmil through 600 kcmil copper, so the full-size GEC is 1/0 AWG copper or 3/0 AWG aluminum. If the only electrode is a driven rod and this conductor is the sole connection to that rod, 250.66(A) caps the copper GEC at 6 AWG. The water-pipe or building-steel portion of the same service still needs the full 1/0 AWG copper GEC.",
          "EGC with 250.122(B): a 20 A copper branch circuit uses Table 250.122 and needs a 12 AWG copper EGC. The ungrounded conductor required for ampacity is 12 AWG, 6,530 circular mils. Voltage drop on a long run forces 10 AWG ungrounded conductors, 10,380 circular mils. The ratio is 10,380 ÷ 6,530. The table EGC is also 12 AWG, so the proportional EGC is 10,380 circular mils, which is 10 AWG copper. The EGC is not required to be larger than the 10 AWG ungrounded conductors under 250.122(A).",
          "A 200 A feeder with a 200 A overcurrent device uses the 200 A Table 250.122 row: 6 AWG copper or 4 AWG aluminum. If that feeder's ungrounded conductors stay at the ampacity minimum, 250.122(B) does not apply.",
        ],
      },
      {
        heading: "Common mistakes",
        paragraphs: [
          "Grounding mistakes usually come from using the wrong table or skipping a cap or an upsizing rule.",
        ],
        bullets: [
          "Sizing the GEC from the breaker instead of from the service-entrance conductors. Table 250.66 does not use the ampere rating.",
          "Sizing the EGC from Table 250.66, or sizing the GEC from Table 250.122. The two tables answer different questions.",
          "Installing the full Table 250.66 GEC as the only conductor to a ground rod. 250.66(A) does not require more than 6 AWG copper or 4 AWG aluminum for that sole connection.",
          "Forgetting 250.122(B) after upsizing ungrounded conductors for voltage drop. Ambient and bundling upsizing under 310.15 do not trigger that increase in the 2023 text.",
          "Reading Table 250.66 from one conductor of a parallel set instead of from the summed circular mils in Note 1.",
          "Using 1200 kcmil aluminum for a 5000 A or 6000 A EGC. NEC 2023 Table 250.122 lists 1250 kcmil aluminum for those rows, and 750 kcmil aluminum for 4000 A.",
        ],
      },
      {
        heading: "How the calculator applies the 2023 rules",
        paragraphs: [
          "The GEC mode takes the service material, the largest ungrounded size, and the number of parallel sets, then reads Table 250.66. Choose the electrode and whether this conductor is the sole connection. The calculator applies 250.66(A), 250.66(B), or 250.66(C) only when that sole-connection box is yes. The EGC mode takes the overcurrent rating, the EGC material, the minimum ungrounded size required for ampacity, and the installed ungrounded size. When the installed size is larger, 250.122(B) increases the EGC by the circular-mil ratio, then 250.122(A) caps the result at the ungrounded conductor. Save the result to a job the same way as the other Codewire calculators. Verify the adopted edition with the AHJ; this page is a field aid, not the code book.",
        ],
      },
    ],
  };
}

function breakerSizingReference(): CalculatorReference {
  const ratingGrid: ReferenceTable = {
    caption: "NEC 2023 Table 240.6(A) standard ratings listed individually",
    headers: ["Rating (A)", "Rating (A)", "Rating (A)", "Rating (A)"],
    rows: Array.from(
      { length: Math.ceil(STANDARD_OCPD_RATINGS.length / 4) },
      (_, index) => {
        const slice = STANDARD_OCPD_RATINGS.slice(index * 4, index * 4 + 4);
        return [0, 1, 2, 3].map((offset) =>
          slice[offset] === undefined ? "—" : String(slice[offset]),
        );
      },
    ),
  };

  const quickSizes = [15, 20, 30, 40, 50, 60, 70, 80, 90, 100, 125, 150, 175, 200, 225, 250, 300, 350, 400];
  const quickChart: ReferenceTable = {
    caption:
      "Common breaker-to-wire quick reference, 15 A through 400 A, copper and aluminum at 60°C and 75°C terminations, 30°C ambient, not more than three current-carrying conductors",
    headers: [
      "OCPD",
      "Cu 60°C",
      "Cu 75°C",
      "Al 60°C",
      "Al 75°C",
    ],
    rows: quickSizes.map((amps) => [
      `${amps} A`,
      smallestWireForBreaker("cu", 60, amps),
      smallestWireForBreaker("cu", 75, amps),
      smallestWireForBreaker("al", 60, amps),
      smallestWireForBreaker("al", 75, amps),
    ]),
  };

  const ocpdCaps: ReferenceTable = {
    caption: "NEC 240.4(D) small-conductor overcurrent caps",
    headers: ["Conductor", "Maximum overcurrent device"],
    rows: [
      ["14 AWG copper", `${smallConductorOcpdLimit("cu", "14")} A`],
      ["12 AWG copper", `${smallConductorOcpdLimit("cu", "12")} A`],
      ["10 AWG copper", `${smallConductorOcpdLimit("cu", "10")} A`],
      ["12 AWG aluminum", `${smallConductorOcpdLimit("al", "12")} A`],
      ["10 AWG aluminum", `${smallConductorOcpdLimit("al", "10")} A`],
    ],
  };

  return {
    slug: "breaker-sizing",
    sections: [
      {
        heading: "NEC breaker, ampacity, and small-conductor tables",
        paragraphs: [
          "Breaker and wire sizing starts with the load, not with a guess at the next familiar breaker. NEC 210.20(A) for branch circuits and 215.3 for feeders require the overcurrent device and the conductor ampacity to be at least the noncontinuous load plus 125 percent of the continuous load. A continuous load is one where the maximum current is expected to continue for three hours or more. After that minimum ampacity is known, Table 240.6(A) supplies the next standard fuse or inverse-time breaker rating. NEC 2023 added 10 A as a standard rating; the rest of the familiar list through 6000 A is unchanged.",
          "The conductor is then chosen from Table 310.16, limited by 110.14(C) termination temperature. Circuits 100 A and less, and conductors 14 AWG through 1 AWG, default to the 60°C column unless 75°C terminations are listed and selected. Circuits over 100 A are normally evaluated at 75°C. The 90°C column can be the starting point for ambient and bundling correction, but it is not the usable ampacity at a 60°C or 75°C lug. The quick-reference chart below uses that termination limit, 30°C ambient, and not more than three current-carrying conductors.",
        ],
        tables: [ratingGrid, quickChart, ocpdCaps],
      },
      {
        heading: "240.4(D), 240.4(B), and 240.4(C)",
        paragraphs: [
          "NEC 240.4(D) caps the overcurrent device on small conductors even when Table 310.16 shows a higher ampacity. Copper 14 AWG is limited to 15 A, 12 AWG to 20 A, and 10 AWG to 30 A. Aluminum and copper-clad aluminum 12 AWG is limited to 15 A, and 10 AWG to 25 A. Those caps do not rise when the termination is 75°C. Motor, HVAC, and welder circuits follow Articles 430, 440, and 630 rather than the general 240.4(D) rule.",
          "NEC 240.4(B) permits the next higher standard overcurrent rating above the conductor ampacity when the device is 800 A or less, the ampacity does not already match a standard rating, and the circuit is not a multioutlet branch circuit supplying cord-and-plug-connected portable loads. A 6 AWG copper conductor at 60°C has 55 A ampacity, which is not a Table 240.6(A) rating, so a 60 A device is the next-size-up case. NEC 240.4(C) is the opposite rule above 800 A: the conductor ampacity must be equal to or greater than the overcurrent rating. Next-size-up is not available there.",
        ],
      },
      {
        heading: "Worked example",
        paragraphs: [
          "A 40 A continuous EV charger is a continuous load. Minimum circuit ampacity is 1.25 × 40 A = 50 A. Table 240.6(A) lists 50 A, so the standard breaker is 50 A. At 60°C terminations, 8 AWG copper is only 40 A and cannot carry 50 A. 6 AWG copper at 60°C is 55 A, which covers the 50 A load. 240.4(D) does not cap 6 AWG. The field answer is a 50 A breaker and 6 AWG copper. If 75°C terminations are listed and selected, 8 AWG copper is 50 A and can carry the same load.",
          "A mixed commercial feeder has 80 A of continuous load and 40 A of noncontinuous load. Minimum ampacity is 1.25 × 80 + 40 = 140 A. The next standard rating is 150 A. At 75°C, copper 1/0 AWG is 150 A and aluminum 3/0 AWG is 155 A, so those are the smallest Table 310.16 sizes that carry 140 A and can be protected at 150 A without needing 240.4(C). Because 150 A is not over 800 A, 240.4(B) would be available if a conductor's ampacity sat between 150 A and the next standard size, but a conductor chosen at or above 150 A does not need that permission.",
          "Watts convert before the 125 percent factor. A 9,600 W continuous load at 240 V single-phase is 40 A, which is the same EV-charger case. A three-phase watt load divides by voltage times √3.",
        ],
      },
      {
        heading: "Common mistakes",
        paragraphs: [
          "Most breaker-sizing misses are a skipped factor or the wrong temperature column.",
        ],
        bullets: [
          "Forgetting the 125 percent continuous-load factor in 210.20(A) and 215.3. A 40 A continuous load is a 50 A circuit.",
          "Using the 90°C Table 310.16 column as the usable ampacity at a 60°C or 75°C termination. 110.14(C) forbids that.",
          "Putting a 25 A or 30 A breaker on 12 AWG copper because the 75°C or 90°C ampacity looks high enough. 240.4(D) still caps 12 AWG copper at 20 A.",
          "Applying 240.4(B) next-size-up above 800 A. 240.4(C) requires the conductor ampacity to meet the device rating.",
          "Using 240.4(B) on a multioutlet receptacle branch circuit that supplies cord-and-plug portable loads.",
          "Sizing a motor, air-conditioning, or welder circuit from the general 240.4(D) caps. Those circuits follow Articles 430, 440, and 630.",
        ],
      },
      {
        heading: "How the calculator applies the 2023 rules",
        paragraphs: [
          "Enter continuous and noncontinuous load in amperes, or in watts or volt-amperes with voltage and single-phase or three-phase. Choose copper or aluminum and a 60°C or 75°C termination. Optional ambient temperature and current-carrying conductor count apply the same 310.15 factors as the wire ampacity calculator, starting from 90°C insulation and then capping at the termination column. The result is the minimum circuit ampacity, the next 240.6(A) standard rating, and the smallest Table 310.16 size that carries the load and can be protected under 240.4(D) and 240.4(B) or 240.4(C). If no single listed conductor is large enough, the calculator says so; parallel sets belong in a separate ampacity check. Save the result to a job, then verify the adopted NEC edition with the AHJ.",
        ],
      },
    ],
  };
}

const REFERENCES: CalculatorReference[] = [
  voltageDropReference(),
  conduitFillReference(),
  bendingReference(),
  boxFillReference(),
  ampacityReference(),
  groundingReference(),
  breakerSizingReference(),
];

export function calculatorReference(slug: string): CalculatorReference | undefined {
  return REFERENCES.find((entry) => entry.slug === slug);
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function renderTable(table: ReferenceTable): string {
  const head = table.headers
    .map((header) => `<th scope="col">${escapeHtml(header)}</th>`)
    .join("");
  const body = table.rows
    .map(
      (row) =>
        `<tr>${row.map((cell) => `<td>${escapeHtml(cell)}</td>`).join("")}</tr>`,
    )
    .join("");
  return `<div class="ref-table-wrap"><table><caption>${escapeHtml(table.caption)}</caption><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></div>`;
}

/** Semantic HTML for crawlers. React renders the same sections as components. */
export function renderCalculatorReferenceHtml(slug: string): string {
  const reference = calculatorReference(slug);
  if (!reference) return "";
  return reference.sections
    .map((section) => {
      const paragraphs = section.paragraphs
        .map((paragraph) => `<p>${escapeHtml(paragraph)}</p>`)
        .join("");
      const bullets = section.bullets
        ? `<ul>${section.bullets.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>`
        : "";
      const tables = (section.tables ?? []).map(renderTable).join("");
      return `<h2>${escapeHtml(section.heading)}</h2>${paragraphs}${bullets}${tables}`;
    })
    .join("");
}

function skipUntilTagClose(html: string, from: number, tag: string): number {
  const lower = html.toLowerCase();
  const close = `</${tag}`;
  const closeAt = lower.indexOf(close, from);
  if (closeAt === -1) return html.length;
  const end = html.indexOf(">", closeAt + close.length);
  return end === -1 ? html.length : end + 1;
}

export function visibleWordCount(html: string): number {
  let text = "";
  let index = 0;
  while (index < html.length) {
    if (html[index] !== "<") {
      text += html[index];
      index += 1;
      continue;
    }
    const tagEnd = html.indexOf(">", index + 1);
    if (tagEnd === -1) break;
    const rawTag = html.slice(index + 1, tagEnd).trim().toLowerCase();
    const tagName = rawTag.split(/\s/, 1)[0]?.replace(/\/$/, "") ?? "";
    if (tagName === "script" || tagName === "style") {
      index = skipUntilTagClose(html, tagEnd + 1, tagName);
    } else {
      index = tagEnd + 1;
    }
    text += " ";
  }
  const words = text
    .replace(/&[a-z]+;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!words) return 0;
  return words.split(" ").length;
}
