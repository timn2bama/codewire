import {
  BOX_FILL_ALLOWANCE,
  CIRCULAR_MILS,
  K_CONSTANT,
  type ConduitType,
} from "../../lib/nec/2023";
import type { WireSize } from "../../lib/nec/types";

export interface ReferenceTable {
  caption: string;
  headers: string[];
  rows: string[][];
  /** Wide same-size fill charts pin the header and the trade-size column. */
  fillChart?: boolean;
}

export interface ReferenceSection {
  id?: string;
  heading: string;
  paragraphs: string[];
  bullets?: string[];
  tables?: ReferenceTable[];
}

export interface CalculatorReference {
  slug: string;
  sections: ReferenceSection[];
}

export const FILL_CONDUIT_TYPES: ConduitType[] = [
  "EMT",
  "PVC40",
  "PVC80",
  "RMC",
  "IMC",
  "FMC",
];

export const FILL_CHART_CONDUIT_TYPES: ConduitType[] = [
  "EMT",
  "PVC40",
  "PVC80",
  "RMC",
];

export const FILL_CHART_SIZES: WireSize[] = [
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
];

export const REFERENCE_SIZES: WireSize[] = [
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
];

export const BEND_CHART_ANGLES = [10, 15, 22.5, 30, 45, 60] as const;

export function fmtFixed(value: number, digits: number): string {
  return value.toFixed(digits);
}

export function area(value: number): string {
  return fmtFixed(value, 4).replace(/0+$/, "").replace(/\.$/, "");
}

export function ampCell(value: number | null): string {
  return value === null ? "—" : String(value);
}

export function factorCell(value: number | null): string {
  return value === null ? "—" : fmtFixed(value, 2);
}

export function maxConductors(volume: number, size: WireSize): string {
  const allowance = BOX_FILL_ALLOWANCE[size];
  if (!allowance) return "—";
  return String(Math.floor(volume / allowance));
}

export function kResistanceOhmPerKft(material: "cu" | "al", size: WireSize): string {
  const ohmsPerFoot = K_CONSTANT[material] / CIRCULAR_MILS[size];
  return fmtFixed(ohmsPerFoot * 1000, 4);
}

