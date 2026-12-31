import { expect, test } from "@playwright/test";

test("sizes a rod GEC with the 250.66(A) cap", async ({ page }) => {
  await page.goto("/grounding-bonding-calculator");
  await expect(
    page.getByRole("heading", { level: 1, name: "Grounding and Bonding Calculator" }),
  ).toBeVisible();
  await page.getByLabel("Largest ungrounded").selectOption("500");
  await expect(
    page.getByTestId("calc-result").getByText("Grounding electrode conductor"),
  ).toBeVisible();
  await expect(page.getByTestId("calc-result")).toContainText("6 AWG");
  await expect(page.getByText("250.66(A)", { exact: false }).first()).toBeVisible();
});

test("upsizes an EGC under 250.122(B) after voltage-drop growth", async ({
  page,
}) => {
  await page.goto("/grounding-bonding-calculator");
  await page.getByRole("button", { name: "EGC 250.122" }).click();
  await page.getByLabel("OCPD rating").fill("20");
  await page.getByLabel("Minimum ungrounded").selectOption("12");
  await page.getByLabel("Installed ungrounded").selectOption("10");
  await expect(
    page.getByTestId("calc-result").getByText("Equipment grounding conductor"),
  ).toBeVisible();
  await expect(page.getByTestId("calc-result")).toContainText("10 AWG");
  await expect(page.getByText("250.122(B)").first()).toBeVisible();
});

test("sizes a 40 A continuous EV load to 50 A and 6 AWG copper", async ({
  page,
}) => {
  await page.goto("/breaker-sizing-calculator");
  await expect(
    page.getByRole("heading", {
      level: 1,
      name: "Circuit Breaker and Wire Sizing Calculator",
    }),
  ).toBeVisible();
  await page.getByRole("spinbutton", { name: "Continuous load A", exact: true }).fill("40");
  await page.getByRole("spinbutton", { name: "Noncontinuous load A", exact: true }).fill("0");
  await expect(
    page.getByTestId("calc-result").getByText("Standard breaker / fuse"),
  ).toBeVisible();
  await expect(page.getByTestId("calc-result")).toContainText("50 A");
  await expect(page.getByTestId("calc-result")).toContainText("6 AWG");
});

test("saves a breaker calculation on the canonical path", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => localStorage.clear());
  await page.goto("/breaker-sizing-calculator");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await page.getByLabel("Job / project name *").fill("EV charger");
  await page.getByRole("button", { name: "Save to job" }).click();
  await expect(page.getByRole("button", { name: "Saved" })).toBeVisible();
  const stored = await page.evaluate(() => localStorage.getItem("cw:data-v1"));
  expect(stored).toContain('"/breaker-sizing-calculator"');
  expect(stored).toContain('"breaker-sizing"');
});
