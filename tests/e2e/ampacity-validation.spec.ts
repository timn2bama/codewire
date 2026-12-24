import { expect, test } from "@playwright/test";

test("a zero current-carrying count suppresses the ampacity result", async ({
  page,
}) => {
  await page.goto("/wire-ampacity-calculator");

  const currentCarrying = page.getByLabel("# current-carrying");
  const save = page.getByRole("button", { name: "Save", exact: true });
  const result = page.getByText("Usable ampacity", { exact: true });

  // 0 was silently coerced to 1 (the no-bundling-adjustment case), so the card
  // presented a real ampacity for a count that cannot occur in the field.
  await currentCarrying.fill("0");
  await expect(
    page.getByText("Enter a whole number of conductors (1 or more)."),
  ).toBeVisible();
  await expect(
    page.getByText(
      "Enter a whole number of current-carrying conductors (1 or more).",
    ),
  ).toBeVisible();
  await expect(result).toHaveCount(0);
  await expect(save).toHaveCount(0);

  await currentCarrying.fill("");
  await expect(result).toHaveCount(0);
  await expect(save).toHaveCount(0);

  // The sizing suggestion was rendered unconditionally, and `recommended` is
  // null for an incomplete count, so it printed "none in table" — telling the
  // user no wire in Table 310.16 carries the load when the input was merely
  // incomplete. It is withheld with the rest of the result.
  await expect(page.getByText("Smallest size for")).toHaveCount(0);
  await expect(page.getByText("none in table")).toHaveCount(0);

  // A real bundled count restores the result, the suggestion and the save
  // affordance.
  await currentCarrying.fill("3");
  await expect(result).toBeVisible();
  await expect(save).toBeVisible();
  await expect(page.getByText("Smallest size for")).toBeVisible();
});

test("a blank ambient temperature suppresses the ampacity result", async ({
  page,
}) => {
  await page.goto("/wire-ampacity-calculator");

  const ambient = page.getByLabel("Ambient temp");
  const save = page.getByRole("button", { name: "Save", exact: true });
  const result = page.getByText("Usable ampacity", { exact: true });

  await expect(result).toBeVisible();

  // Blank was read as 0 °C, the coldest 310.15(B)(1) row, whose correction
  // factor is above 1 — so the card reported a "Derated" figure larger than
  // the "Base" ampacity, which no derating table can produce.
  await ambient.fill("");
  await expect(
    page.getByText("Enter an ambient temperature in °C."),
  ).toBeVisible();
  await expect(
    page.getByText(
      "Enter an ambient temperature in °C (Table 310.15(B)(1) is based on 30 °C).",
    ),
  ).toBeVisible();
  await expect(page.getByText("Derated:")).toHaveCount(0);
  await expect(result).toHaveCount(0);
  await expect(save).toHaveCount(0);

  // The factors footnote read the same blank as 0 °C — the coldest
  // 310.15(B)(1) row, whose factor is 1.15 — and printed "ambient 1.15" right
  // beside the message saying the temperature was missing. An incomplete
  // input must not display a correction factor either.
  await expect(page.getByText("Factors: ambient")).toHaveCount(0);
  // Same incomplete input used to leave the size suggestion on screen, where
  // a null recommendation read as "none in table".
  await expect(page.getByText("Smallest size for")).toHaveCount(0);
  await expect(page.getByText("none in table")).toHaveCount(0);

  // A real ambient temperature restores the result and the save affordance.
  await ambient.fill("30");
  await expect(result).toBeVisible();
  await expect(save).toBeVisible();
  await expect(page.getByText("Factors: ambient")).toBeVisible();
  await expect(page.getByText("Smallest size for")).toBeVisible();
});

test("a derated ampacity is never rounded up past its own load badge", async ({
  page,
}) => {
  await page.goto("/wire-ampacity-calculator");

  // 12 AWG Cu in the 90 °C column is 30 A (Table 310.16); a 50 °C ambient
  // applies the 310.15(B)(1) factor 0.82, giving 24.6 A. The headline used
  // toFixed(0) and so displayed "25 A" while `carriesLoad` compared the
  // unrounded 24.6 — the card read "USABLE AMPACITY 25 A" beside "< 25 A",
  // advertising an ampacity above the one it had actually computed.
  await page.getByLabel("Wire size").selectOption("12");
  await page.getByLabel("Insulation column").selectOption("90");
  await page.getByLabel("Ambient temp").fill("50");
  await page.getByLabel("# current-carrying").fill("3");
  await page.getByLabel("Termination rating").selectOption("90");
  await page.getByLabel("Load (optional)").fill("25");

  await expect(page.getByText("Derated:")).toBeVisible();
  // The exact computed ampacity is shown (the Derated stat carries it too).
  const result = page.getByTestId("calc-result");
  await expect(result.getByText("24.6 A").first()).toBeVisible();
  // Not rounded up to the load it fails.
  await expect(result.getByText("25 A", { exact: true })).toHaveCount(0);
  await expect(result.getByText("< 25 A")).toBeVisible();

  // A whole-ampere ampacity still reads as a whole number in the headline
  // (two exact "30 A" nodes: the headline and the "Base" stat — a headline of
  // "30.0 A" would leave only one).
  await page.getByLabel("Ambient temp").fill("30");
  await expect(result.getByText("30 A", { exact: true })).toHaveCount(2);
  // Ampacity is 30 A, above this 25 A load, but 240.4(D)(4) limits 12 AWG
  // copper to a 20 A overcurrent device. The badge follows that cap.
  await expect(page.getByText("240.4(D) max 20 A")).toBeVisible();
});

test("the size suggestion follows 240.4(D) and says why", async ({ page }) => {
  await page.goto("/wire-ampacity-calculator");

  const load = page.getByLabel("Load (optional)");
  const suggestion = (name: string) =>
    page.getByRole("button", { name, exact: false });

  // 30 A is exactly the 10 AWG copper allowance. Usable ampacity is the
  // 35 A termination limit; the card also shows the 30 A overcurrent cap.
  // The suggestion row does not claim an upsize.
  await expect(page.getByText("35 A")).toBeVisible();
  await expect(page.getByText("240.4(D):")).toBeVisible();
  await expect(suggestion("10 AWG")).toBeVisible();
  await expect(page.locator("#ampacity-size-notes")).toHaveCount(0);

  // 14 AWG copper carries 20 A at a 75 °C termination, but 240.4(D)(3) limits
  // its overcurrent device to 15 A. The card says so, and the suggestion
  // steps up to 12 AWG.
  await load.fill("20");
  await page.getByLabel("Wire size").selectOption("14");
  await expect(page.getByText("240.4(D) max 15 A")).toBeVisible();
  await expect(suggestion("12 AWG")).toBeVisible();
  await expect(page.locator("#ampacity-size-notes")).toContainText(
    /limits 14 AWG copper to a 15 A/,
  );
  await suggestion("12 AWG").click();
  await expect(page.getByLabel("Wire size")).toHaveValue("12");

  // 12 AWG aluminum carries that same 20 A, and 240.4(D)(6) limits it to 15 A.
  // 10 AWG aluminum is the smallest size that can be protected at 20 A.
  await page.getByRole("button", { name: "Aluminum" }).click();
  await expect(suggestion("10 AWG")).toBeVisible();
  await expect(page.locator("#ampacity-size-notes")).toContainText(
    /limits 12 AWG aluminum and copper-clad aluminum to a 15 A/,
  );

  // 10 AWG aluminum's 75 °C ampacity is 30 A, but 240.4(D)(7) stops at 25 A.
  await load.fill("30");
  await expect(suggestion("8 AWG")).toBeVisible();
  await expect(page.locator("#ampacity-size-notes")).toContainText(
    /limits 10 AWG aluminum and copper-clad aluminum to a 25 A/,
  );

  // 18 AWG copper is listed only in the 90 °C column. The default 75 °C
  // termination therefore has no usable ampacity (110.14(C)), and a 5 A
  // load is offered 14 AWG instead.
  await page.getByRole("button", { name: "Copper" }).click();
  await page.getByLabel("Wire size").selectOption("18");
  await page.getByLabel("Termination rating").selectOption("75");
  await load.fill("5");
  await expect(page.getByText("N/A")).toBeVisible();
  await expect(
    page.getByText(/Not permitted at a 75 °C termination/),
  ).toBeVisible();
  await expect(page.getByText("not permitted", { exact: true })).toBeVisible();
  await expect(suggestion("14 AWG")).toBeVisible();

  // A 90 °C termination lists 18 AWG. The card shows the 14 A table ampacity
  // and the 7 A overcurrent cap, and the suggestion names 18 AWG with the
  // 240.4(D)(1) conditions.
  await page.getByLabel("Termination rating").selectOption("90");
  await expect(page.getByText("N/A")).toHaveCount(0);
  await expect(suggestion("18 AWG")).toBeVisible();
  await expect(page.locator("#ampacity-size-notes")).toContainText(
    /cannot exceed 5\.6 A/,
  );
  await expect(page.locator("#ampacity-size-notes")).toContainText(
    /NEC 240\.4\(D\)\(1\)/,
  );
  await expect(page.getByText("240.4(D):")).toBeVisible();

  // Clearing ambient withdraws the suggestion and the code note together.
  await page.getByLabel("Ambient temp").fill("");
  await expect(page.getByText("Smallest size for")).toHaveCount(0);
  await expect(page.locator("#ampacity-size-notes")).toHaveCount(0);

  await page.getByLabel("Ambient temp").fill("30");
  await expect(suggestion("18 AWG")).toBeVisible();
  await expect(page.locator("#ampacity-size-notes")).toContainText(
    /NEC 240\.4\(D\)\(1\)/,
  );
});
