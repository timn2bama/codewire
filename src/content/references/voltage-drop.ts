import { CIRCULAR_MILS, K_CONSTANT } from "../../lib/nec/2023";
import { sizeLabel } from "../../lib/nec/types";
import {
  fmtFixed,
  kResistanceOhmPerKft,
  REFERENCE_SIZES,
  type CalculatorReference,
  type ReferenceTable,
} from "./shared";

export function voltageDropReference(): CalculatorReference {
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

export const reference = voltageDropReference();
