import { renderToStaticMarkup } from "react-dom/server";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import JobReport from "./JobReport";
import type { Job, SavedCalc } from "../lib/jobs";

const job: Job = {
  id: "job_1",
  name: "Panel upgrade",
  createdAt: 1,
  updatedAt: 1,
};

const calc: SavedCalc = {
  id: "calc_1",
  jobId: "job_1",
  calculatorId: "ampacity",
  path: "/ampacity",
  title: "Feeder",
  summary: "75°C copper",
  result: "4 AWG",
  state: {},
  createdAt: 1,
  updatedAt: 1,
};

const mocks = vi.hoisted(() => ({
  jobId: "job_1" as string | undefined,
  jobs: [] as Job[],
  calcs: [] as SavedCalc[],
  subscription: {
    isPro: false,
    loading: false,
  },
}));

vi.mock("react-router-dom", () => ({
  Link: ({ children, to }: { children: ReactNode; to: string }) => (
    <a href={to}>{children}</a>
  ),
  useParams: () => ({ id: mocks.jobId }),
}));

vi.mock("../lib/jobs", async () => {
  const actual = await vi.importActual<typeof import("../lib/jobs")>("../lib/jobs");
  return {
    ...actual,
    useJobs: () => mocks.jobs,
    useSavedCalcs: () => mocks.calcs,
  };
});

vi.mock("../lib/subscription", () => ({
  useSubscription: () => mocks.subscription,
}));

function visibleText(markup: string): string {
  return markup
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

describe("JobReport Pro gate", () => {
  beforeEach(() => {
    mocks.jobId = "job_1";
    mocks.jobs = [job];
    mocks.calcs = [calc];
    mocks.subscription.isPro = false;
    mocks.subscription.loading = false;
  });

  it("shows the upgrade path instead of the printable report for a free account", () => {
    const markup = renderToStaticMarkup(<JobReport />);
    const text = visibleText(markup);

    expect(markup).toContain('href="/upgrade"');
    expect(text).toMatch(/pdf export is a pro feature/i);
    expect(text).toMatch(/export pdf \(pro\)/i);
    expect(text).not.toMatch(/print \/ save as pdf/i);
    expect(text).not.toContain("4 AWG");
  });

  it("waits for the plan check before showing either the report or the upgrade path", () => {
    mocks.subscription.loading = true;
    mocks.subscription.isPro = true;

    const text = visibleText(renderToStaticMarkup(<JobReport />));

    expect(text).toMatch(/checking your plan/i);
    expect(text).not.toMatch(/print \/ save as pdf/i);
    expect(text).not.toMatch(/export pdf \(pro\)/i);
  });

  it("renders the printable report for a Pro account", () => {
    mocks.subscription.isPro = true;

    const text = visibleText(renderToStaticMarkup(<JobReport />));

    expect(text).toMatch(/print \/ save as pdf/i);
    expect(text).toContain("Panel upgrade");
    expect(text).toContain("4 AWG");
    expect(text).not.toMatch(/export pdf \(pro\)/i);
  });

  it("prints grounding and breaker calculations saved on a job", () => {
    mocks.subscription.isPro = true;
    mocks.calcs = [
      {
        ...calc,
        id: "calc_gec",
        calculatorId: "grounding-bonding",
        path: "/grounding-bonding-calculator",
        title: "Service GEC",
        summary: "GEC · CU 500 kcmil × 1",
        result: "6 AWG",
      },
      {
        ...calc,
        id: "calc_breaker",
        calculatorId: "breaker-sizing",
        path: "/breaker-sizing-calculator",
        title: "EV charger",
        summary: "50.0 A min · CU · 60°C",
        result: "50 A · 6 AWG",
      },
    ];

    const text = visibleText(renderToStaticMarkup(<JobReport />));
    expect(text).toContain("Service GEC");
    expect(text).toContain("6 AWG");
    expect(text).toContain("EV charger");
    expect(text).toContain("50 A · 6 AWG");
  });

  it("keeps a missing job on the jobs list", () => {
    mocks.jobId = "missing";

    const markup = renderToStaticMarkup(<JobReport />);

    expect(visibleText(markup)).toMatch(/job not found/i);
    expect(markup).toContain('href="/jobs"');
  });
});
