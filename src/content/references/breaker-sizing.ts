import { smallConductorOcpdLimit } from "../../lib/calc/ampacity";
import { calcBreakerSizing } from "../../lib/calc/breakerSizing";
import { STANDARD_OCPD_RATINGS } from "../../lib/nec/2023";
import { sizeLabel, type Material } from "../../lib/nec/types";
import type { CalculatorReference, ReferenceTable } from "./shared";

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

export function breakerSizingReference(): CalculatorReference {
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

export const reference = breakerSizingReference();
