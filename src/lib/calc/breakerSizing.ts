import { smallConductorOcpdLimit } from "./ampacity";
import { calcAmpacity } from "./ampacity";
import {
  isStandardOcpd,
  loadAmpsFromPower,
  minimumCircuitAmpacity,
  nextStandardOcpd,
  standardOcpdAbove,
  type LoadPhase,
} from "../nec/2023/breakerSizing";
import { sizeLabel, WIRE_SIZES, type Material, type TempRating, type WireSize } from "../nec/types";

export type LoadUnit = "amps" | "watts";
export type TerminationChoice = 60 | 75;

export interface BreakerSizingInput {
  loadUnit: LoadUnit;
  continuous: number;
  noncontinuous: number;
  voltage: number;
  phase: LoadPhase;
  material: Material;
  terminationRating: TerminationChoice;
  insulationRating: TempRating;
  ambientC: number;
  currentCarrying: number;
  /** 240.4(B)(1): next-size-up is not allowed on these branch circuits. */
  multioutletReceptacleBranch: boolean;
}

export interface BreakerSizingResult {
  continuousAmps: number;
  noncontinuousAmps: number;
  minimumAmpacity: number;
  ocpdAmps: number;
  wireSize: WireSize;
  conductorAmpacity: number;
  terminationRating: TerminationChoice;
  nextSizeUpApplied: boolean;
  smallConductorCap: number | undefined;
  notes: string[];
}

function ampsFromInput(
  value: number,
  input: BreakerSizingInput,
): number | null {
  if (input.loadUnit === "amps") return value;
  return loadAmpsFromPower(value, input.voltage, input.phase);
}

/**
 * Usable ampacity at the termination column, after optional 310.15
 * correction. 110.14(C) never lets the 90 °C column become the usable
 * ampacity unless the termination is also 90 °C, which this calculator
 * does not offer.
 */
export function usableConductorAmpacity(
  input: Pick<
    BreakerSizingInput,
    | "material"
    | "terminationRating"
    | "insulationRating"
    | "ambientC"
    | "currentCarrying"
  >,
  size: WireSize,
): number | null {
  const result = calcAmpacity({
    material: input.material,
    size,
    tempRating: input.insulationRating,
    ambientC: input.ambientC,
    currentCarrying: input.currentCarrying,
    terminationRating: input.terminationRating,
  });
  return result.ampacity;
}

function conductorProtectsOcpd(
  ampacity: number,
  ocpdAmps: number,
  multioutletReceptacleBranch: boolean,
): { ok: boolean; nextSizeUp: boolean } {
  if (ampacity >= ocpdAmps) return { ok: true, nextSizeUp: false };
  if (ocpdAmps > 800) return { ok: false, nextSizeUp: false };
  if (multioutletReceptacleBranch) return { ok: false, nextSizeUp: false };
  if (isStandardOcpd(ampacity)) return { ok: false, nextSizeUp: false };
  const next = standardOcpdAbove(ampacity);
  if (next === ocpdAmps) return { ok: true, nextSizeUp: true };
  return { ok: false, nextSizeUp: false };
}

/**
 * NEC 2023 breaker and wire sizing:
 * 210.20(A) / 215.3 load, 240.6(A) standard rating, Table 310.16,
 * 110.14(C) terminations, 240.4(D) small-conductor caps, and
 * 240.4(B)/(C) protection rules.
 */
export function calcBreakerSizing(
  input: BreakerSizingInput,
): BreakerSizingResult | null {
  if (
    !(input.continuous >= 0) ||
    !(input.noncontinuous >= 0) ||
    !Number.isFinite(input.continuous) ||
    !Number.isFinite(input.noncontinuous)
  ) {
    return null;
  }
  if (input.loadUnit === "watts" && !(input.voltage > 0)) return null;
  if (
    !Number.isInteger(input.currentCarrying) ||
    input.currentCarrying < 1 ||
    !Number.isFinite(input.ambientC)
  ) {
    return null;
  }

  const continuousAmps = ampsFromInput(input.continuous, input);
  const noncontinuousAmps = ampsFromInput(input.noncontinuous, input);
  if (continuousAmps === null || noncontinuousAmps === null) return null;

  const minimumAmpacity = minimumCircuitAmpacity(
    continuousAmps,
    noncontinuousAmps,
  );
  if (!(minimumAmpacity > 0)) return null;

  const ocpdAmps = nextStandardOcpd(minimumAmpacity);
  if (ocpdAmps === null) return null;

  // 110.14(C): circuits over 100 A, or conductors larger than 1 AWG, are
  // evaluated at 75 °C unless the equipment is listed otherwise. This
  // calculator still honors a user-selected 60 °C rating, and notes when
  // the load is over 100 A.
  const notes: string[] = [
    `210.20(A) and 215.3: minimum circuit ampacity = 125% × continuous load + 100% × noncontinuous load = ${minimumAmpacity.toFixed(2)} A.`,
    `240.6(A): the next standard overcurrent rating at or above ${minimumAmpacity.toFixed(2)} A is ${ocpdAmps} A.`,
  ];

  if (minimumAmpacity > 100 && input.terminationRating === 60) {
    notes.push(
      "110.14(C): circuits over 100 A are normally evaluated at 75 °C unless the equipment is listed and marked for 60 °C. Confirm the termination marking.",
    );
  } else if (minimumAmpacity <= 100 && input.terminationRating === 60) {
    notes.push(
      "110.14(C): circuits 100 A and less, and conductors 14 AWG through 1 AWG, default to the 60 °C column unless 75 °C terminations are listed and selected.",
    );
  }

  notes.push(
    "Motor, HVAC, and welder circuits follow Articles 430, 440, and 630 rather than the general 240.4(D) small-conductor caps.",
  );

  for (const size of WIRE_SIZES) {
    const ampacity = usableConductorAmpacity(input, size);
    if (ampacity === null || ampacity < minimumAmpacity) continue;

    const cap = smallConductorOcpdLimit(input.material, size);
    if (cap !== undefined && cap < ocpdAmps) continue;

    const protection = conductorProtectsOcpd(
      ampacity,
      ocpdAmps,
      input.multioutletReceptacleBranch,
    );
    if (!protection.ok) continue;

    if (protection.nextSizeUp) {
      notes.push(
        `240.4(B): ${sizeLabel(size)} ampacity is ${ampacity.toFixed(1)} A, which is not a standard rating, so the next higher standard size ${ocpdAmps} A is permitted because the device is 800 A or less and this is not a multioutlet receptacle branch circuit.`,
      );
    } else if (ocpdAmps > 800) {
      notes.push(
        `240.4(C): the overcurrent device is over 800 A, so the conductor ampacity (${ampacity.toFixed(1)} A) must be at least the ${ocpdAmps} A rating.`,
      );
    }

    if (cap !== undefined) {
      notes.push(
        `240.4(D) limits ${sizeLabel(size)} ${input.material === "cu" ? "copper" : "aluminum"} to a ${cap} A overcurrent device.`,
      );
    }

    return {
      continuousAmps,
      noncontinuousAmps,
      minimumAmpacity,
      ocpdAmps,
      wireSize: size,
      conductorAmpacity: ampacity,
      terminationRating: input.terminationRating,
      nextSizeUpApplied: protection.nextSizeUp,
      smallConductorCap: cap,
      notes,
    };
  }

  return null;
}
