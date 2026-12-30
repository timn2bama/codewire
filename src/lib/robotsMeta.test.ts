import { describe, expect, it } from "vitest";
import { isAppInternalPath, robotsContentForPath } from "./robotsMeta";

describe("robots meta for app routes", () => {
  it("marks account, jobs, login, and job reports noindex", () => {
    for (const path of [
      "/account",
      "/login",
      "/jobs",
      "/jobs/job_1",
      "/jobs/job_1/report",
    ]) {
      expect(isAppInternalPath(path), path).toBe(true);
      expect(robotsContentForPath(path, true), path).toBe("noindex, nofollow");
    }
  });

  it("keeps public calculator and marketing pages indexable", () => {
    expect(robotsContentForPath("/", true)).toBe("index, follow");
    expect(robotsContentForPath("/upgrade", true)).toBe("index, follow");
    expect(robotsContentForPath("/voltage-drop-calculator", true)).toBe(
      "index, follow",
    );
  });

  it("noindexes unknown paths", () => {
    expect(robotsContentForPath("/does-not-exist-xyz", false)).toBe(
      "noindex, nofollow",
    );
  });
});
