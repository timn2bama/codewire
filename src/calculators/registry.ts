import type { LucideIcon } from "lucide-react";
import { Activity, Cable, Box, Spline, Gauge, Unplug, ToggleLeft } from "lucide-react";
import { calculatorPath } from "../lib/calculatorRoutes";

export interface CalculatorMeta {
  id: string;
  title: string;
  path: string;
  blurb: string;
  /** NEC reference shown as a chip. */
  code: string;
  icon: LucideIcon;
  /** Search terms so "conduit fill" etc. land directly. */
  keywords: string[];
}

export const CALCULATORS: CalculatorMeta[] = [
  {
    id: "voltage-drop",
    title: "Voltage Drop",
    path: calculatorPath("voltage-drop"),
    blurb: "% drop and wire size for a run length",
    code: "210.19 / Ch.9",
    icon: Activity,
    keywords: ["voltage drop", "vd", "wire size", "dc voltage drop", "percent"],
  },
  {
    id: "conduit-fill",
    title: "Conduit Fill",
    path: calculatorPath("conduit-fill"),
    blurb: "Will the wires fit the pipe?",
    code: "Ch.9 Tbl 1, 4, 5",
    icon: Cable,
    keywords: [
      "conduit fill",
      "conduit fill chart",
      "conductor fill",
      "raceway",
      "emt",
      "pvc",
      "southwire",
      "pipe fill",
    ],
  },
  {
    id: "ampacity",
    title: "Wire Ampacity",
    path: calculatorPath("ampacity"),
    blurb: "Derated ampacity & minimum wire size",
    code: "310.16 / 310.15",
    icon: Gauge,
    keywords: ["ampacity", "wire size", "derate", "ampere", "conductor sizing"],
  },
  {
    id: "box-fill",
    title: "Box Fill",
    path: calculatorPath("box-fill"),
    blurb: "Cubic inches required vs box volume",
    code: "314.16",
    icon: Box,
    keywords: [
      "box fill",
      "box fill chart",
      "box fill calculator",
      "junction box",
      "device box",
      "cubic inch",
    ],
  },
  {
    id: "conduit-bending",
    title: "Conduit Bending",
    path: calculatorPath("conduit-bending"),
    blurb: "Offsets, saddles & 90° stub-ups",
    code: "Geometry",
    icon: Spline,
    keywords: ["bending", "offset", "saddle", "stub", "90", "multiplier"],
  },
  {
    id: "grounding-bonding",
    title: "Grounding & Bonding",
    path: calculatorPath("grounding-bonding"),
    blurb: "GEC and EGC size from Tables 250.66 and 250.122",
    code: "250.66 / 250.122",
    icon: Unplug,
    keywords: [
      "grounding",
      "bonding",
      "gec",
      "egc",
      "ground rod",
      "250.66",
      "250.122",
    ],
  },
  {
    id: "breaker-sizing",
    title: "Breaker & Wire Sizing",
    path: calculatorPath("breaker-sizing"),
    blurb: "Standard breaker and minimum wire from the load",
    code: "240.6 / 310.16",
    icon: ToggleLeft,
    keywords: [
      "breaker",
      "ocpd",
      "wire size",
      "240.6",
      "continuous load",
      "125%",
    ],
  },
];
