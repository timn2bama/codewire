import { describe, expect, it } from "vitest";
import { FREE_JOB_LIMIT } from "./jobs";
import { PRO_BENEFITS, proComparisonRows } from "./proPitch";

describe("Pro pitch copy", () => {
  it("compares only the gates the app enforces", () => {
    const features = proComparisonRows().map((row) => row.feature);

    expect(features).toEqual([
      "NEC calculators",
      "Saved jobs",
      "Cloud sync",
      "Job report",
    ]);
  });

  it("states the free job cap from FREE_JOB_LIMIT and unlimited Pro jobs", () => {
    const jobs = proComparisonRows().find((row) => row.feature === "Saved jobs");

    expect(jobs?.free).toBe(`${FREE_JOB_LIMIT} on this device`);
    expect(jobs?.pro).toBe("Unlimited");
    expect(FREE_JOB_LIMIT).toBe(2);
  });

  it("describes the printable report, the job cap, and signed-in cloud sync", () => {
    const byId = new Map(PRO_BENEFITS.map((benefit) => [benefit.id, benefit.text]));

    expect(byId.get("report")).toMatch(/print or save a pdf/i);
    expect(byId.get("report")).toMatch(/inspector or a customer/i);
    expect(byId.get("jobs")).toContain(String(FREE_JOB_LIMIT));
    expect(byId.get("sync")).toMatch(/sign in on pro/i);
    expect(byId.get("sync")).toMatch(/other devices/i);
  });
});
