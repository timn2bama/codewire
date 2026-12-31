import { maxSameSizeConductors } from "../../lib/calc/conduitFill";
import {
  CONDUIT_TYPE_LABEL,
  TABLE_4,
  TABLE_5,
  maxFillPercent,
  tradeSizesFor,
} from "../../lib/nec/2023";
import { sizeLabel } from "../../lib/nec/types";
import {
  area,
  FILL_CHART_CONDUIT_TYPES,
  FILL_CHART_SIZES,
  FILL_CONDUIT_TYPES,
  fmtFixed,
  REFERENCE_SIZES,
  type CalculatorReference,
  type ReferenceTable,
} from "./shared";

function fillChart(type: (typeof FILL_CHART_CONDUIT_TYPES)[number]): ReferenceTable {
  return {
    caption: `Conduit fill chart — maximum THHN/THWN-2 conductors in ${CONDUIT_TYPE_LABEL[type]}`,
    fillChart: true,
    headers: ["Trade size", ...FILL_CHART_SIZES.map((size) => sizeLabel(size))],
    rows: tradeSizesFor(type).map((tradeSize) => [
      tradeSize,
      ...FILL_CHART_SIZES.map((size) =>
        String(maxSameSizeConductors(type, tradeSize, "THHN", size)),
      ),
    ]),
  };
}

export function conduitFillReference(): CalculatorReference {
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
  const halfEmt12 = maxSameSizeConductors("EMT", '1/2"', "THHN", "12");

  return {
    slug: "conduit-fill",
    sections: [
      {
        id: "conduit-fill-chart",
        heading: "Conduit Fill Chart (NEC 2023 Chapter 9)",
        paragraphs: [
          "This conduit fill chart, also called a conductor fill chart, lists the largest number of same-size THHN/THWN-2 conductors that still pass NEC 2023 Chapter 9 in EMT, PVC Schedule 40, PVC Schedule 80, and rigid metal conduit. Each count is computed from the Table 4 interior area and the Table 5 conductor area stored in this app. Three or more conductors use the 40 percent Table 1 rule. One conductor uses 53 percent, and two conductors use 31 percent.",
          "Chapter 9 Note 7 applies only when every conductor is the same size and the same insulation. Divide the allowable raceway area by one conductor's Table 5 area. If that result has a decimal of 0.8 or larger, the maximum count is the next higher whole number. A smaller decimal stays at the whole number below it. Mixed sizes or mixed insulations do not use Note 7; those pulls use the plain area-percentage check.",
          `The chart assumes every conductor is the same size and the same insulation. Mixed sizes, a separate equipment grounding conductor of another size, or XHHW instead of THHN need the calculator above. For 1/2 inch EMT, the chart lists ${halfEmt12} conductors of 12 AWG THHN/THWN-2. NEC Annex C is the official same-size conductor table. Use Annex C, or the calculator, when you need the code-book count for a listed raceway and insulation. This chart is a field aid built from Tables 1, 4, and 5 and Note 7; it is not a reprint of Annex C.`,
        ],
        tables: [table1, ...FILL_CHART_CONDUIT_TYPES.map(fillChart)],
      },
      {
        heading: "NEC Chapter 9 fill tables",
        paragraphs: [
          "Conduit fill is a three-table problem. Table 1 sets the percent of the raceway that conductors may occupy. Table 4 gives the interior cross-sectional area of the raceway. Table 5 gives the area of each insulated conductor. The calculator on this page uses those same NEC 2023 values, so a pass or fail here matches the arithmetic below.",
          "Count every conductor that occupies space, including the equipment grounding conductor. A green or bare equipment ground is still a conductor for fill. After you have the count, pick the Table 1 percentage: one conductor uses 53 percent, two conductors use 31 percent, and three or more use 40 percent. The two-conductor 31 percent limit is tighter than the three-or-more 40 percent limit, which surprises people who add a second wire and expect more room.",
          "Chapter 9 also allows 60 percent fill in a nipple that is not more than 24 inches long. That nipple rule is a separate permission. This calculator applies the Table 1 percentages for ordinary raceway runs and does not switch to 60 percent when you enter a short length, because it has no length input. If the raceway is a qualifying nipple, check that 60 percent allowance against the code book.",
        ],
        tables: [...table4, table5],
      },
      {
        heading: "How to read the fill tables",
        paragraphs: [
          "Start with Table 5. Look up each conductor by insulation and size, multiply by quantity, and add the areas. THHN/THWN-2 and XHHW/XHHW-2 are not interchangeable. At 14 AWG, XHHW is larger than THHN. At 4 AWG and above, the two insulations cross and THHN is the larger area. Mixing leftover XHHW with THHN on the same pull without using each wire's own Table 5 area is a common way to under-count fill.",
          "Next look up the raceway in Table 4. EMT, PVC Schedule 40, PVC Schedule 80, rigid metal, intermediate metal, and flexible metal of the same trade size do not share one interior area. PVC Schedule 80 is smaller inside than Schedule 40. The 40 percent column in the tables above is the ordinary three-or-more allowance. For one conductor, multiply the total area by 0.53. For two conductors, multiply by 0.31.",
          "Compare the conductor total with the allowable area. Fill percent is conductor area divided by the raceway's total interior area, times 100. A mixed-size or mixed-insulation pull passes when the conductor total is less than or equal to the allowable area. A same-size, same-insulation pull passes when the count is within the Chapter 9 Note 7 maximum. The calculator also walks the trade sizes for the selected raceway and names the smallest size that passes.",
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
          "Reading a same-size chart as if it covered mixed sizes. Annex C and this chart assume identical conductors.",
        ],
      },
    ],
  };
}

export const reference = conduitFillReference();
