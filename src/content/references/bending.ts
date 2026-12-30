import {
  calcFourPointSaddle,
  calcOffset,
  calcThreePointSaddle,
  OFFSET_ANGLES,
  offsetMultiplier,
  TAKE_UP,
} from "../../lib/calc/conduitBending";
import {
  BEND_CHART_ANGLES,
  fmtFixed,
  type CalculatorReference,
  type ReferenceTable,
} from "./shared";

export function bendingReference(): CalculatorReference {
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

export const reference = bendingReference();
