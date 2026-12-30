import { TABLE_250_66, TABLE_250_122, groundingSizeLabel } from "../../lib/nec/2023";
import type { CalculatorReference, ReferenceTable } from "./shared";

export function groundingReference(): CalculatorReference {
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

export const reference = groundingReference();
