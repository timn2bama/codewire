import { FREE_JOB_LIMIT } from "./jobs";

/** One row of the Free vs Pro comparison. Copy matches what the app gates. */
export interface PlanComparisonRow {
  feature: string;
  free: string;
  pro: string;
}

/**
 * Benefits Codewire Pro actually gates today.
 *
 * The job report is the print view at `/jobs/:id/report` (Print / Save as PDF).
 * Saved jobs above {@link FREE_JOB_LIMIT} are blocked in the save sheet.
 * Cloud sync runs only for a signed-in Pro account (`sync_codewire`).
 * A file export of device data is available without Pro, so it is not listed.
 */
export const PRO_BENEFITS = [
  {
    id: "report",
    title: "PDF job report",
    text: "Print or save a PDF of a saved job: the job name, address, and each calculation's inputs and result, marked NEC 2023. Hand that sheet to an inspector or a customer. A free account is sent to the upgrade page instead of the report.",
  },
  {
    id: "jobs",
    title: "Saved jobs",
    text: `The free plan keeps ${FREE_JOB_LIMIT} jobs on this device. Pro saves as many jobs as the work needs, and any saved calculation reopens in its calculator.`,
  },
  {
    id: "sync",
    title: "Cloud sync across devices",
    text: "Sign in on Pro and the same jobs and calculations show up on your other devices. A free account keeps that data on the device only.",
  },
] as const;

/** Short Free vs Pro comparison. Prices stay on the checkout controls. */
export function proComparisonRows(): PlanComparisonRow[] {
  return [
    {
      feature: "NEC calculators",
      free: "All seven, offline",
      pro: "All seven, offline",
    },
    {
      feature: "Saved jobs",
      free: `${FREE_JOB_LIMIT} on this device`,
      pro: "Unlimited",
    },
    {
      feature: "Cloud sync",
      free: "This device only",
      pro: "Your other signed-in devices",
    },
    {
      feature: "Job report",
      free: "Not included",
      pro: "Print or save as PDF",
    },
  ];
}
