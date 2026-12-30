import {
  circularMilsOf,
  CONCRETE_ENCASED_CAP_COPPER,
  egcFromTable250_122,
  gecFromTable250_66,
  groundingSizeLabel,
  largerGroundingSize,
  ROD_PIPE_PLATE_CAP,
  sizeForCircularMils,
  table250_122Row,
  table250_66Row,
  type GroundingSize,
} from "../nec/2023/grounding";
import type { Material } from "../nec/types";

export type ElectrodeKind =
  | "water-pipe"
  | "building-steel"
  | "rod-pipe-plate"
  | "concrete-encased"
  | "ground-ring"
  | "other";

export interface GecInput {
  serviceMaterial: Material;
  serviceSize: GroundingSize;
  /** Parallel sets of service-entrance conductors. Table 250.66 Note 1. */
  parallelSets: number;
  gecMaterial: Material;
  electrode: ElectrodeKind;
  /**
   * True when this GEC portion is the sole connection to the named
   * electrode, which is when 250.66(A)/(B)/(C) caps apply.
   */
  soleConnection: boolean;
  /** Ground-ring conductor size, required for a 250.66(C) cap. */
  ringSize?: GroundingSize;
}

export interface GecResult {
  equivalentCm: number;
  tableRowLabel: string;
  tableCopper: GroundingSize;
  tableAluminum: GroundingSize;
  tableSize: GroundingSize;
  size: GroundingSize;
  capApplied: string | null;
  notes: string[];
}

export interface EgcInput {
  ocpdAmps: number;
  egcMaterial: Material;
  ungroundedMaterial: Material;
  /** Minimum ungrounded size required for ampacity, before voltage-drop upsizing. */
  minimumUngroundedSize: GroundingSize;
  /** Installed ungrounded size. Larger than minimum triggers 250.122(B). */
  installedUngroundedSize: GroundingSize;
}

export interface EgcResult {
  tableRowAmps: number;
  tableSize: GroundingSize;
  size: GroundingSize;
  upsizingApplied: boolean;
  requiredCm: number;
  notes: string[];
}

function serviceColumnLabel(
  material: Material,
  row: ReturnType<typeof table250_66Row>,
): string {
  return material === "cu" ? row.copperLabel : row.aluminumLabel;
}

/**
 * NEC 2023 Table 250.66 grounding electrode conductor, with Note 1
 * parallel sets and the 250.66(A)/(B)/(C) sole-connection caps.
 */
export function calcGec(input: GecInput): GecResult | null {
  if (
    !Number.isInteger(input.parallelSets) ||
    input.parallelSets < 1
  ) {
    return null;
  }

  const equivalentCm =
    circularMilsOf(input.serviceSize) * input.parallelSets;
  const row = table250_66Row(input.serviceMaterial, equivalentCm);
  const tableSize = gecFromTable250_66(
    input.serviceMaterial,
    input.gecMaterial,
    equivalentCm,
  );

  let size = tableSize;
  let capApplied: string | null = null;
  const notes: string[] = [
    `Table 250.66 sizes the grounding electrode conductor from the largest ungrounded service-entrance conductor, or from the equivalent area of parallel sets (Note 1).`,
  ];

  if (input.parallelSets > 1) {
    notes.push(
      `Note 1: ${input.parallelSets} parallel sets of ${groundingSizeLabel(input.serviceSize)} equal ${equivalentCm.toLocaleString("en-US")} circular mils.`,
    );
  }

  if (input.soleConnection && input.electrode === "rod-pipe-plate") {
    const cap = ROD_PIPE_PLATE_CAP[input.gecMaterial];
    if (circularMilsOf(size) > circularMilsOf(cap)) {
      size = cap;
      capApplied = "250.66(A)";
      notes.push(
        `250.66(A): a sole connection to a rod, pipe, or plate electrode is not required to be larger than ${groundingSizeLabel(cap)} ${input.gecMaterial === "cu" ? "copper" : "aluminum"}.`,
      );
    }
  }

  if (input.soleConnection && input.electrode === "concrete-encased") {
    if (input.gecMaterial === "al") {
      notes.push(
        "250.64(A) keeps an aluminum grounding electrode conductor out of contact with earth and masonry. Use copper for a concrete-encased electrode.",
      );
    }
    const cap = CONCRETE_ENCASED_CAP_COPPER;
    if (
      input.gecMaterial === "cu" &&
      circularMilsOf(size) > circularMilsOf(cap)
    ) {
      size = cap;
      capApplied = "250.66(B)";
      notes.push(
        "250.66(B): a sole connection to a concrete-encased electrode is not required to be larger than 4 AWG copper.",
      );
    }
  }

  if (input.soleConnection && input.electrode === "ground-ring") {
    if (!input.ringSize) return null;
    if (circularMilsOf(size) > circularMilsOf(input.ringSize)) {
      size = input.ringSize;
      capApplied = "250.66(C)";
      notes.push(
        `250.66(C): a sole connection to a ground ring is not required to be larger than the ring conductor (${groundingSizeLabel(input.ringSize)}).`,
      );
    }
  }

  return {
    equivalentCm,
    tableRowLabel: serviceColumnLabel(input.serviceMaterial, row),
    tableCopper: row.gecCopper,
    tableAluminum: row.gecAluminum,
    tableSize,
    size,
    capApplied,
    notes,
  };
}

/**
 * NEC 2023 Table 250.122 equipment grounding conductor, with optional
 * 250.122(B) proportional upsizing and the 250.122(A) cap.
 */
export function calcEgc(input: EgcInput): EgcResult | null {
  const row = table250_122Row(input.ocpdAmps);
  const tableSize = egcFromTable250_122(input.ocpdAmps, input.egcMaterial);
  if (!row || !tableSize) return null;

  const notes: string[] = [
    `Table 250.122 sizes the equipment grounding conductor from the overcurrent device ahead of the circuit, not from the load. A ${input.ocpdAmps} A device uses the ${row.ocpdAmps} A "not exceeding" row.`,
  ];

  const minCm = circularMilsOf(input.minimumUngroundedSize);
  const installedCm = circularMilsOf(input.installedUngroundedSize);
  let requiredCm = circularMilsOf(tableSize);
  let upsizingApplied = false;
  let size = tableSize;

  if (installedCm > minCm) {
    upsizingApplied = true;
    requiredCm = circularMilsOf(tableSize) * (installedCm / minCm);
    const upsized = sizeForCircularMils(requiredCm);
    if (!upsized) return null;
    size = largerGroundingSize(tableSize, upsized);
    notes.push(
      `250.122(B): ungrounded conductors increased from ${groundingSizeLabel(input.minimumUngroundedSize)} to ${groundingSizeLabel(input.installedUngroundedSize)} (${(installedCm / minCm).toFixed(3)}× circular mils). The equipment grounding conductor increases in the same proportion, to at least ${Math.ceil(requiredCm).toLocaleString("en-US")} circular mils.`,
    );
  } else if (installedCm < minCm) {
    notes.push(
      "The installed ungrounded conductor is smaller than the minimum size entered. 250.122(B) applies only when the ungrounded conductors are increased.",
    );
  }

  // 250.122(A): the EGC is not required to be larger than the circuit
  // conductors supplying the equipment.
  if (circularMilsOf(size) > installedCm) {
    size = input.installedUngroundedSize;
    notes.push(
      `250.122(A): the equipment grounding conductor is not required to be larger than the ungrounded circuit conductors (${groundingSizeLabel(input.installedUngroundedSize)}).`,
    );
  }

  return {
    tableRowAmps: row.ocpdAmps,
    tableSize,
    size,
    upsizingApplied,
    requiredCm,
    notes,
  };
}
