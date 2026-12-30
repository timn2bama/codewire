import { describe, expect, it } from "vitest";
import {
  INSTALL_PROMPT_DISMISSED_KEY,
  isIosHomeScreenCandidate,
  isStandaloneDisplay,
  persistInstallPromptDismissed,
  readInstallPromptDismissed,
  shouldSuppressInstallPrompt,
} from "./installPrompt";

describe("install prompt helpers", () => {
  it("treats standalone display mode as already installed", () => {
    expect(isStandaloneDisplay({ matches: true }, false)).toBe(true);
    expect(isStandaloneDisplay({ matches: false }, true)).toBe(true);
    expect(isStandaloneDisplay({ matches: false }, false)).toBe(false);
  });

  it("offers the iOS tip only outside standalone mode", () => {
    expect(
      isIosHomeScreenCandidate(
        "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0)",
        "iPhone",
        5,
        false,
      ),
    ).toBe(true);
    expect(
      isIosHomeScreenCandidate(
        "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0)",
        "iPhone",
        5,
        true,
      ),
    ).toBe(false);
    expect(
      isIosHomeScreenCandidate(
        "Mozilla/5.0 (Linux; Android 14)",
        "Linux armv8l",
        5,
        false,
      ),
    ).toBe(false);
  });

  it("persists dismissal in storage", () => {
    const store = new Map<string, string>();
    const storage = {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => {
        store.set(key, value);
      },
    };

    expect(readInstallPromptDismissed(storage)).toBe(false);
    persistInstallPromptDismissed(storage);
    expect(store.get(INSTALL_PROMPT_DISMISSED_KEY)).toBe("1");
    expect(readInstallPromptDismissed(storage)).toBe(true);
  });

  it("hides the tip on calculators and printable reports", () => {
    expect(shouldSuppressInstallPrompt("/voltage-drop-calculator")).toBe(true);
    expect(shouldSuppressInstallPrompt("/jobs/job_1/report")).toBe(true);
    expect(shouldSuppressInstallPrompt("/")).toBe(false);
    expect(shouldSuppressInstallPrompt("/upgrade")).toBe(false);
  });
});
