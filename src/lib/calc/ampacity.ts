import {
  ambientCorrection,
  baseAmpacity,
  bundlingAdjustment,
} from "../nec/2023";
import type { Material, TempRating, WireSize } from "../nec/types";
import { sizeLabel, WIRE_SIZES } from "../nec/types";

export interface AmpacityInput {
  material: Material;
  size: WireSize;
  /** Insulation temperature column used for derating (60/75/90 °C). */
  tempRating: TempRating;
  /** Ambient temperature in °C. */
  ambientC: number;
  /** Number of current-carrying conductors in the raceway. */
  currentCarrying: number;
  /**
   * Termination temperature limit per 110.14(C). Final ampacity may not
   * exceed the base ampacity in this column. A column that does not list
   * the size yields no usable ampacity. Defaults to 75 °C.
   */
  terminationRating?: TempRating;
}

export interface AmpacityResult {
  base: number | null; // Table 310.16 base at tempRating
  ambientFactor: number | null;
  bundlingFactor: number;
  derated: number | null; // base * ambient * bundling
  terminationLimit: number | null; // base at terminationRating
  /**
   * Final usable ampacity = min(derated, terminationLimit). Null when the
   * size is unlisted, or when the termination column does not list it.
   */
  ampacity: number | null;
  /**
   * The insulation column lists this size and the termination column does
   * not. 110.14(C) then allows no usable ampacity; the 90 °C figure is not
   * used in its place.
   */
  terminationUnlisted: boolean;
}

export function calcAmpacity(input: AmpacityInput): AmpacityResult {
  const termRating = input.terminationRating ?? 75;
  const base = baseAmpacity(input.material, input.size, input.tempRating);
  const ambientFactor = ambientCorrection(input.ambientC, input.tempRating);
  const bundlingFactor = bundlingAdjustment(input.currentCarrying);
  const terminationLimit = baseAmpacity(
    input.material,
    input.size,
    termRating,
  );

  const derated =
    base !== null && ambientFactor !== null
      ? base * ambientFactor * bundlingFactor
      : null;

  // A null termination cell used to leave ampacity equal to the derated
  // insulation-column value. 18 and 16 AWG copper are listed only at 90 °C,
  // so the default 75 °C termination reported 14 A and 18 A. 110.14(C) has
  // no ampacity to apply when that column does not list the size.
  const terminationUnlisted = derated !== null && terminationLimit === null;
  const ampacity =
    derated !== null && terminationLimit !== null
      ? Math.min(derated, terminationLimit)
      : null;

  return {
    base,
    ambientFactor,
    bundlingFactor,
    derated,
    terminationLimit,
    ampacity,
    terminationUnlisted,
  };
}

/**
 * NEC 2023 240.4(D)(1)–(7) maximum overcurrent-device rating, in amperes.
 *
 * Copper and aluminum are different rules. The aluminum column of this
 * calculator is Table 310.16's aluminum or copper-clad aluminum column, so
 * `al` uses (D)(6) and (D)(7):
 *
 * - (D)(1) 18 AWG copper: 7 A
 * - (D)(2) 16 AWG copper: 10 A
 * - (D)(3) 14 AWG copper: 15 A
 * - (D)(4) 12 AWG copper: 20 A
 * - (D)(5) 10 AWG copper: 30 A
 * - (D)(6) 12 AWG aluminum and copper-clad aluminum: 15 A
 * - (D)(7) 10 AWG aluminum and copper-clad aluminum: 25 A
 *
 * 8 AWG and larger are not listed. Aluminum 18, 16, and 14 AWG are not
 * listed here or in Table 310.16. These ratings are fixed maxima: ambient
 * and bundling corrections change ampacity under 310.15 and are not
 * multiplied into the rating. A size can carry `load` only when both its
 * corrected ampacity and this rating are at least `load`.
 */
const SMALL_CONDUCTOR_OCPD: Record<
  Material,
  Partial<Record<WireSize, number>>
> = {
  cu: {
    "18": 7,
    "16": 10,
    "14": 15,
    "12": 20,
    "10": 30,
  },
  al: {
    "12": 15,
    "10": 25,
  },
};

const MATERIAL_RULE_LABEL: Record<Material, string> = {
  cu: "copper",
  al: "aluminum and copper-clad aluminum",
};

/**
 * Extra 240.4(D)(1) and (D)(2) conditions for 18 and 16 AWG copper.
 * `continuousAmps` is the maximum continuous load those paragraphs allow.
 */
const COPPER_BRANCH_CONDITIONS: Partial<
  Record<WireSize, { continuousAmps: number; section: string }>
> = {
  "18": { continuousAmps: 5.6, section: "240.4(D)(1)" },
  "16": { continuousAmps: 8, section: "240.4(D)(2)" },
};

/** 240.4(D) overcurrent cap for a material and size, if 240.4(D) lists one. */
export function smallConductorOcpdLimit(
  material: Material,
  size: WireSize,
): number | undefined {
  return SMALL_CONDUCTOR_OCPD[material][size];
}

/**
 * Reverse mode: smallest size whose final ampacity carries `load` amps and
 * whose 240.4(D) overcurrent limit is not below that load.
 *
 * 240.4(E) and (G) (tap conductors, motor circuits, and other listed
 * applications) can permit a smaller conductor. This calculator has no
 * circuit-type input, so the general rule is applied and the suggestion is
 * never smaller than ampacity alone would allow.
 */
export function recommendAmpacitySize(
  input: Omit<AmpacityInput, "size">,
  load: number,
): WireSize | null {
  for (const size of WIRE_SIZES) {
    const ocpdLimit = smallConductorOcpdLimit(input.material, size);
    if (ocpdLimit !== undefined && ocpdLimit < load) continue;
    const { ampacity } = calcAmpacity({ ...input, size });
    if (ampacity !== null && ampacity >= load) return size;
  }
  return null;
}

function smallestSizeByAmpacity(
  input: Omit<AmpacityInput, "size">,
  load: number,
): WireSize | null {
  for (const size of WIRE_SIZES) {
    const { ampacity } = calcAmpacity({ ...input, size });
    if (ampacity !== null && ampacity >= load) return size;
  }
  return null;
}

/**
 * Sentences that explain a 240.4(D) suggestion. Empty when the ampacity
 * rule and the overcurrent rule pick the same size, or when no size works.
 * An 18 or 16 AWG copper suggestion also states the listing and continuous
 * load conditions those paragraphs add.
 */
export function smallConductorNotes(
  input: Omit<AmpacityInput, "size">,
  load: number,
  recommended: WireSize | null,
): string[] {
  if (recommended === null || !(load > 0)) return [];

  const notes: string[] = [];
  const ampacityOnly = smallestSizeByAmpacity(input, load);
  if (ampacityOnly !== null && ampacityOnly !== recommended) {
    const maxOcpd = smallConductorOcpdLimit(input.material, ampacityOnly);
    if (maxOcpd !== undefined && maxOcpd < load) {
      notes.push(
        `NEC 240.4(D) limits ${sizeLabel(ampacityOnly)} ${MATERIAL_RULE_LABEL[input.material]} to a ${maxOcpd} A overcurrent device, so ${sizeLabel(recommended)} is the smallest size that can be protected at ${load} A. Tap conductors and motor circuits under 240.4(E) and (G) can allow a smaller size.`,
      );
    }
  }

  if (input.material === "cu") {
    const condition = COPPER_BRANCH_CONDITIONS[recommended];
    if (condition) {
      notes.push(
        `${sizeLabel(recommended)} copper can be used at this load only with an overcurrent device listed for ${sizeLabel(recommended)} copper, or a Class CC, J, or T fuse. A continuous load cannot exceed ${condition.continuousAmps} A (NEC ${condition.section}).`,
      );
    }
  }

  return notes;
}
