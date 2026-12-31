import {
  conduitArea,
  conductorArea,
  maxFillPercent,
  tradeSizesFor,
} from "../nec/2023";
import type { ConduitType, TradeSize } from "../nec/2023/conduitAreas";
import type { Insulation } from "../nec/2023/insulationAreas";
import type { WireSize } from "../nec/types";

/** Chapter 9 Note 7 rounds a same-size count up when the decimal is at least 0.8. */
const NOTE_7_FRACTION = 0.8;
const NOTE_7_EPSILON = 1e-9;

export interface ConductorEntry {
  insulation: Insulation;
  size: WireSize;
  quantity: number;
}

export interface ConduitFillInput {
  type: ConduitType;
  tradeSize: TradeSize;
  conductors: ConductorEntry[];
}

export interface ConduitFillResult {
  conductorCount: number;
  usedArea: number; // sq in of conductors
  conduitArea: number; // total interior area (100%)
  allowableArea: number; // conduit area * Table 1 %
  allowablePercent: number; // Table 1 % (0–1)
  fillPercent: number; // used / conduit area (0–100)
  pass: boolean;
  /** True when every conductor is the same size and insulation, so Note 7 applies. */
  note7Applied: boolean;
  /** Maximum same-size count from Note 7, or null for a mixed set. */
  note7MaxCount: number | null;
  note: string;
}

export function isValidConductorSet(
  conductors: ConductorEntry[],
): boolean {
  return (
    conductors.length > 0 &&
    conductors.every(
      (conductor) =>
        Number.isInteger(conductor.quantity) &&
        conductor.quantity > 0 &&
        conductorArea(conductor.insulation, conductor.size) > 0,
    )
  );
}

export function isValidConduitFillInput(input: ConduitFillInput): boolean {
  if (!isValidConductorSet(input.conductors)) return false;

  try {
    return conduitArea(input.type, input.tradeSize) > 0;
  } catch {
    return false;
  }
}

export function totalConductors(conductors: ConductorEntry[]): number {
  if (!isValidConductorSet(conductors)) {
    throw new RangeError("Conductor quantities must be positive whole numbers");
  }
  return conductors.reduce((n, c) => n + c.quantity, 0);
}

export function conductorsArea(conductors: ConductorEntry[]): number {
  if (!isValidConductorSet(conductors)) {
    throw new RangeError("Conductor quantities must be positive whole numbers");
  }
  return conductors.reduce(
    (a, c) => a + conductorArea(c.insulation, c.size) * c.quantity,
    0,
  );
}

/** True when every entry is the same insulation and the same size. */
export function isSameSizeInsulationSet(conductors: ConductorEntry[]): boolean {
  if (!isValidConductorSet(conductors)) return false;
  const first = conductors[0]!;
  return conductors.every(
    (conductor) =>
      conductor.insulation === first.insulation && conductor.size === first.size,
  );
}

/**
 * Chapter 9 Note 7 count: n = allowable / conductorArea.
 * A decimal of 0.8 or larger uses the next higher whole number.
 */
export function note7ConductorCount(
  allowableArea: number,
  conductorCrossSection: number,
): number {
  if (allowableArea <= 0 || conductorCrossSection <= 0) return 0;
  const raw = allowableArea / conductorCrossSection;
  const nearest = Math.round(raw);
  if (Math.abs(raw - nearest) <= NOTE_7_EPSILON) return nearest;
  const whole = Math.floor(raw);
  const fraction = raw - whole;
  if (fraction + NOTE_7_EPSILON >= NOTE_7_FRACTION) return whole + 1;
  return whole;
}

export function calcConduitFill(input: ConduitFillInput): ConduitFillResult {
  if (!isValidConduitFillInput(input)) {
    throw new RangeError("Conduit-fill inputs are invalid");
  }

  const count = totalConductors(input.conductors);
  const used = conductorsArea(input.conductors);
  const area = conduitArea(input.type, input.tradeSize) ?? 0;
  const allowablePercent = maxFillPercent(count);
  const allowableArea = area * allowablePercent;
  const sameSize = isSameSizeInsulationSet(input.conductors);
  const note7MaxCount = sameSize
    ? maxSameSizeConductors(
        input.type,
        input.tradeSize,
        input.conductors[0]!.insulation,
        input.conductors[0]!.size,
      )
    : null;
  const areaPass = used <= allowableArea && area > 0;
  const pass =
    note7MaxCount === null ? areaPass : count <= note7MaxCount && area > 0;
  const note = sameSize
    ? `Same size and insulation: Chapter 9 Note 7 allows up to ${note7MaxCount} of these conductors. A calculated decimal of 0.8 or larger rounds up. Mixed sizes or insulations use the area check only.`
    : "Mixed sizes or insulations use the Table 1 area check. Chapter 9 Note 7 applies only when every conductor is the same size and insulation.";

  return {
    conductorCount: count,
    usedArea: used,
    conduitArea: area,
    allowableArea,
    allowablePercent,
    fillPercent: area > 0 ? (used / area) * 100 : 0,
    pass,
    note7Applied: sameSize,
    note7MaxCount,
    note,
  };
}

/**
 * Reverse mode: smallest trade size of the given conduit type that fits the
 * conductor set. Returns null if even the largest listed size won't pass.
 */
export function recommendConduitSize(
  type: ConduitType,
  conductors: ConductorEntry[],
): TradeSize | null {
  if (!isValidConductorSet(conductors)) return null;

  for (const size of tradeSizesFor(type)) {
    const r = calcConduitFill({ type, tradeSize: size, conductors });
    if (r.pass) return size;
  }
  return null;
}

/**
 * Largest quantity of one insulation and size permitted in the raceway.
 * Table 1 is not monotonic: two conductors use 31%, while three or more
 * use 40%. Same-size counts use Chapter 9 Note 7.
 */
export function maxSameSizeConductors(
  type: ConduitType,
  tradeSize: TradeSize,
  insulation: Insulation,
  size: WireSize,
): number {
  const raceway = conduitArea(type, tradeSize) ?? 0;
  const conductor = conductorArea(insulation, size);
  if (raceway <= 0 || conductor <= 0) return 0;

  const one = note7ConductorCount(raceway * maxFillPercent(1), conductor);
  const two = note7ConductorCount(raceway * maxFillPercent(2), conductor);
  const many = note7ConductorCount(raceway * maxFillPercent(3), conductor);

  let max = 0;
  if (one >= 1) max = 1;
  if (two >= 2) max = 2;
  if (many >= 3) max = many;
  return max;
}
