import { CIRCULAR_MILS } from "./conductors";
import type { Material, WireSize } from "../types";

/**
 * Conductor sizes that appear in NEC 2023 Tables 250.66 and 250.122.
 * Includes 1100–2000 kcmil so Table 250.66 Note 1 can sum parallel
 * service-entrance conductors past 1000 kcmil, and so aluminum EGCs
 * of 1250 kcmil from Table 250.122 can be named.
 */
export type GroundingSize =
  | WireSize
  | "1100"
  | "1200"
  | "1250"
  | "1500"
  | "1750"
  | "2000";

export const GROUNDING_SIZES: GroundingSize[] = [
  "18",
  "16",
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
  "600",
  "700",
  "750",
  "800",
  "900",
  "1000",
  "1100",
  "1200",
  "1250",
  "1500",
  "1750",
  "2000",
];

/** Chapter 9 Table 8 circular mils, extended through 2000 kcmil. */
export const GROUNDING_CIRCULAR_MILS: Record<GroundingSize, number> = {
  ...CIRCULAR_MILS,
  "1100": 1_100_000,
  "1200": 1_200_000,
  "1250": 1_250_000,
  "1500": 1_500_000,
  "1750": 1_750_000,
  "2000": 2_000_000,
};

export function groundingSizeLabel(size: GroundingSize): string {
  return /^\d{3,}$/.test(size) ? `${size} kcmil` : `${size} AWG`;
}

export function circularMilsOf(size: GroundingSize): number {
  return GROUNDING_CIRCULAR_MILS[size];
}

/**
 * Smallest listed grounding size whose circular-mil area is at least `cm`.
 * Returns null when even 2000 kcmil is too small.
 */
export function sizeForCircularMils(cm: number): GroundingSize | null {
  for (const size of GROUNDING_SIZES) {
    if (GROUNDING_CIRCULAR_MILS[size] >= cm) return size;
  }
  return null;
}

export function compareGroundingSize(a: GroundingSize, b: GroundingSize): number {
  return GROUNDING_CIRCULAR_MILS[a] - GROUNDING_CIRCULAR_MILS[b];
}

/** NEC 2023 250.52(A)(4): a ground ring is bare copper not smaller than 2 AWG. */
export const GROUND_RING_MIN_SIZE: GroundingSize = "2";

export const GROUND_RING_SIZES: GroundingSize[] = GROUNDING_SIZES.filter(
  (size) => compareGroundingSize(size, GROUND_RING_MIN_SIZE) >= 0,
);

export function largerGroundingSize(
  a: GroundingSize,
  b: GroundingSize,
): GroundingSize {
  return compareGroundingSize(a, b) >= 0 ? a : b;
}

export function smallerGroundingSize(
  a: GroundingSize,
  b: GroundingSize,
): GroundingSize {
  return compareGroundingSize(a, b) <= 0 ? a : b;
}

/** One row of NEC 2023 Table 250.66. */
export interface Table250_66Row {
  /** Inclusive upper bound of equivalent copper circular mils, or null for the last row. */
  copperMaxCm: number | null;
  copperLabel: string;
  aluminumMaxCm: number | null;
  aluminumLabel: string;
  gecCopper: GroundingSize;
  gecAluminum: GroundingSize;
}

/**
 * NEC 2023 Table 250.66 — Grounding Electrode Conductor for
 * Alternating-Current Systems.
 *
 * Copper and aluminum service-entrance columns are independent. The last
 * row has no upper bound.
 */
export const TABLE_250_66: Table250_66Row[] = [
  {
    copperMaxCm: GROUNDING_CIRCULAR_MILS["2"],
    copperLabel: "2 AWG or smaller",
    aluminumMaxCm: GROUNDING_CIRCULAR_MILS["1/0"],
    aluminumLabel: "1/0 AWG or smaller",
    gecCopper: "8",
    gecAluminum: "6",
  },
  {
    copperMaxCm: GROUNDING_CIRCULAR_MILS["1/0"],
    copperLabel: "1 or 1/0 AWG",
    aluminumMaxCm: GROUNDING_CIRCULAR_MILS["3/0"],
    aluminumLabel: "2/0 or 3/0 AWG",
    gecCopper: "6",
    gecAluminum: "4",
  },
  {
    copperMaxCm: GROUNDING_CIRCULAR_MILS["3/0"],
    copperLabel: "2/0 or 3/0 AWG",
    aluminumMaxCm: GROUNDING_CIRCULAR_MILS["250"],
    aluminumLabel: "4/0 AWG or 250 kcmil",
    gecCopper: "4",
    gecAluminum: "2",
  },
  {
    copperMaxCm: GROUNDING_CIRCULAR_MILS["350"],
    copperLabel: "Over 3/0 AWG through 350 kcmil",
    aluminumMaxCm: GROUNDING_CIRCULAR_MILS["500"],
    aluminumLabel: "Over 250 kcmil through 500 kcmil",
    gecCopper: "2",
    gecAluminum: "1/0",
  },
  {
    copperMaxCm: GROUNDING_CIRCULAR_MILS["600"],
    copperLabel: "Over 350 kcmil through 600 kcmil",
    aluminumMaxCm: GROUNDING_CIRCULAR_MILS["900"],
    aluminumLabel: "Over 500 kcmil through 900 kcmil",
    gecCopper: "1/0",
    gecAluminum: "3/0",
  },
  {
    copperMaxCm: GROUNDING_CIRCULAR_MILS["1100"],
    copperLabel: "Over 600 kcmil through 1100 kcmil",
    aluminumMaxCm: GROUNDING_CIRCULAR_MILS["1750"],
    aluminumLabel: "Over 900 kcmil through 1750 kcmil",
    gecCopper: "2/0",
    gecAluminum: "4/0",
  },
  {
    copperMaxCm: null,
    copperLabel: "Over 1100 kcmil",
    aluminumMaxCm: null,
    aluminumLabel: "Over 1750 kcmil",
    gecCopper: "3/0",
    gecAluminum: "250",
  },
];

/** Look up Table 250.66 from the equivalent service-entrance circular mils. */
export function table250_66Row(
  material: Material,
  equivalentCm: number,
): Table250_66Row {
  for (const row of TABLE_250_66) {
    const max = material === "cu" ? row.copperMaxCm : row.aluminumMaxCm;
    if (max === null || equivalentCm <= max) return row;
  }
  return TABLE_250_66[TABLE_250_66.length - 1]!;
}

export function gecFromTable250_66(
  serviceMaterial: Material,
  gecMaterial: Material,
  equivalentCm: number,
): GroundingSize {
  const row = table250_66Row(serviceMaterial, equivalentCm);
  return gecMaterial === "cu" ? row.gecCopper : row.gecAluminum;
}

/** NEC 2023 250.66(A) sole connection to rod, pipe, or plate electrodes. */
export const ROD_PIPE_PLATE_CAP: Record<Material, GroundingSize> = {
  cu: "6",
  al: "4",
};

/** NEC 2023 250.66(B) sole connection to concrete-encased electrode(s). */
export const CONCRETE_ENCASED_CAP_COPPER: GroundingSize = "4";

/** One row of NEC 2023 Table 250.122. */
export interface Table250_122Row {
  ocpdAmps: number;
  copper: GroundingSize;
  aluminum: GroundingSize;
}

/**
 * NEC 2023 Table 250.122 — Minimum Size Equipment Grounding Conductors
 * for Grounding Raceway and Equipment.
 *
 * Each row is "not exceeding" the listed ampere rating.
 */
export const TABLE_250_122: Table250_122Row[] = [
  { ocpdAmps: 15, copper: "14", aluminum: "12" },
  { ocpdAmps: 20, copper: "12", aluminum: "10" },
  { ocpdAmps: 60, copper: "10", aluminum: "8" },
  { ocpdAmps: 100, copper: "8", aluminum: "6" },
  { ocpdAmps: 200, copper: "6", aluminum: "4" },
  { ocpdAmps: 300, copper: "4", aluminum: "2" },
  { ocpdAmps: 400, copper: "3", aluminum: "1" },
  { ocpdAmps: 500, copper: "2", aluminum: "1/0" },
  { ocpdAmps: 600, copper: "1", aluminum: "2/0" },
  { ocpdAmps: 800, copper: "1/0", aluminum: "3/0" },
  { ocpdAmps: 1000, copper: "2/0", aluminum: "4/0" },
  { ocpdAmps: 1200, copper: "3/0", aluminum: "250" },
  { ocpdAmps: 1600, copper: "4/0", aluminum: "350" },
  { ocpdAmps: 2000, copper: "250", aluminum: "400" },
  { ocpdAmps: 2500, copper: "350", aluminum: "600" },
  { ocpdAmps: 3000, copper: "400", aluminum: "600" },
  { ocpdAmps: 4000, copper: "500", aluminum: "750" },
  { ocpdAmps: 5000, copper: "700", aluminum: "1250" },
  { ocpdAmps: 6000, copper: "800", aluminum: "1250" },
];

export const TABLE_250_122_RATINGS = TABLE_250_122.map((row) => row.ocpdAmps);

/**
 * Table 250.122 row for an overcurrent device. Uses the first "not
 * exceeding" rating that covers `ocpdAmps`. Returns null above 6000 A
 * or at or below 0 A.
 */
export function table250_122Row(ocpdAmps: number): Table250_122Row | null {
  if (!(ocpdAmps > 0) || ocpdAmps > 6000) return null;
  for (const row of TABLE_250_122) {
    if (ocpdAmps <= row.ocpdAmps) return row;
  }
  return null;
}

export function egcFromTable250_122(
  ocpdAmps: number,
  material: Material,
): GroundingSize | null {
  const row = table250_122Row(ocpdAmps);
  if (!row) return null;
  return material === "cu" ? row.copper : row.aluminum;
}
