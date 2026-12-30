/**
 * NEC 2023 240.6(A) standard ampere ratings for fuses and inverse-time
 * circuit breakers.
 */
export const STANDARD_OCPD_RATINGS = [
  10, 15, 20, 25, 30, 35, 40, 45, 50, 60, 70, 80, 90, 100, 110, 125, 150, 175, 200,
  225, 250, 300, 350, 400, 450, 500, 600, 700, 800, 1000, 1200, 1600, 2000, 2500,
  3000, 4000, 5000, 6000,
] as const;

export type StandardOcpdRating = (typeof STANDARD_OCPD_RATINGS)[number];

/** Smallest 240.6(A) rating that is at least `amps`, or null above 6000 A. */
export function nextStandardOcpd(amps: number): StandardOcpdRating | null {
  if (!(amps > 0)) return null;
  for (const rating of STANDARD_OCPD_RATINGS) {
    if (rating >= amps) return rating;
  }
  return null;
}

/** Smallest 240.6(A) rating strictly greater than `amps`. */
export function standardOcpdAbove(amps: number): StandardOcpdRating | null {
  for (const rating of STANDARD_OCPD_RATINGS) {
    if (rating > amps) return rating;
  }
  return null;
}

export function isStandardOcpd(amps: number): amps is StandardOcpdRating {
  return (STANDARD_OCPD_RATINGS as readonly number[]).includes(amps);
}

/**
 * NEC 2023 210.20(A) and 215.3: branch-circuit and feeder rating is not
 * less than the noncontinuous load plus 125 percent of the continuous load.
 */
export function minimumCircuitAmpacity(
  continuousAmps: number,
  noncontinuousAmps: number,
): number {
  return 1.25 * continuousAmps + noncontinuousAmps;
}

export type LoadPhase = "single" | "three";

/**
 * Convert watts or volt-amperes to amperes.
 * Single-phase: I = P / V. Three-phase: I = P / (V × √3).
 */
export function loadAmpsFromPower(
  watts: number,
  voltage: number,
  phase: LoadPhase,
): number | null {
  if (!(watts >= 0) || !(voltage > 0)) return null;
  if (phase === "three") return watts / (voltage * Math.sqrt(3));
  return watts / voltage;
}
