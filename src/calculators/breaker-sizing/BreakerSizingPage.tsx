import { Link } from "react-router-dom";
import { CalculatorShell } from "../../components/CalculatorShell";
import { calculatorHeading } from "../../content/calculatorHeading";
import { ResultCard } from "../../components/ResultCard";
import {
  FieldGroup,
  NumberField,
  SelectField,
  Segmented,
} from "../../components/fields";
import { listedValue, usePersistentState } from "../../lib/usePersistentState";
import { calculatorPath } from "../../lib/calculatorRoutes";
import { useLoadSavedState } from "../../lib/useLoadSavedState";
import {
  calcBreakerSizing,
  type LoadUnit,
  type TerminationChoice,
} from "../../lib/calc/breakerSizing";
import type { LoadPhase } from "../../lib/nec/2023/breakerSizing";
import { sizeLabel } from "../../lib/nec/types";
import type { Material } from "../../lib/nec/types";

interface State {
  loadUnit: LoadUnit;
  continuous: number | "";
  noncontinuous: number | "";
  voltage: number | "";
  phase: LoadPhase;
  material: Material;
  terminationRating: TerminationChoice;
  ambientC: number | "";
  currentCarrying: number | "";
  multioutlet: "yes" | "no";
}

const DEFAULT: State = {
  loadUnit: "amps",
  continuous: 40,
  noncontinuous: 0,
  voltage: 240,
  phase: "single",
  material: "cu",
  terminationRating: 60,
  ambientC: 30,
  currentCarrying: 3,
  multioutlet: "no",
};

const units: readonly LoadUnit[] = ["amps", "watts"];
const phases: readonly LoadPhase[] = ["single", "three"];
const materials: readonly Material[] = ["cu", "al"];
const terminations: readonly TerminationChoice[] = [60, 75];
const yesNo = ["yes", "no"] as const;

function reviveState(raw: unknown): State {
  const value = (raw ?? {}) as Partial<State>;
  return {
    loadUnit: listedValue(value.loadUnit, units, DEFAULT.loadUnit),
    continuous: value.continuous ?? DEFAULT.continuous,
    noncontinuous: value.noncontinuous ?? DEFAULT.noncontinuous,
    voltage: value.voltage ?? DEFAULT.voltage,
    phase: listedValue(value.phase, phases, DEFAULT.phase),
    material: listedValue(value.material, materials, DEFAULT.material),
    terminationRating: listedValue(
      value.terminationRating,
      terminations,
      DEFAULT.terminationRating,
    ),
    ambientC: value.ambientC ?? DEFAULT.ambientC,
    currentCarrying: value.currentCarrying ?? DEFAULT.currentCarrying,
    multioutlet: listedValue(value.multioutlet, yesNo, DEFAULT.multioutlet),
  };
}

export default function BreakerSizingPage() {
  const [s, setS] = usePersistentState<State>(
    "cw:breaker-sizing",
    DEFAULT,
    reviveState,
  );
  useLoadSavedState<State>((loaded) => setS(reviveState(loaded)));
  const set = <K extends keyof State>(k: K, v: State[K]) =>
    setS((p) => ({ ...p, [k]: v }));

  const continuous = s.continuous === "" ? 0 : s.continuous;
  const noncontinuous = s.noncontinuous === "" ? 0 : s.noncontinuous;
  const voltage = s.voltage === "" ? 0 : s.voltage;
  const ambientC = s.ambientC === "" ? NaN : s.ambientC;
  const currentCarrying = s.currentCarrying === "" ? 0 : s.currentCarrying;

  const loadInvalid =
    s.continuous === "" ||
    s.noncontinuous === "" ||
    !Number.isFinite(continuous) ||
    !Number.isFinite(noncontinuous) ||
    continuous < 0 ||
    noncontinuous < 0 ||
    continuous + noncontinuous <= 0;
  const voltageInvalid =
    s.loadUnit === "watts" &&
    (s.voltage === "" || !Number.isFinite(voltage) || voltage <= 0);
  const ambientInvalid = s.ambientC === "" || !Number.isFinite(ambientC);
  const cccInvalid =
    s.currentCarrying === "" ||
    !Number.isInteger(currentCarrying) ||
    currentCarrying < 1;
  const invalid = loadInvalid || voltageInvalid || ambientInvalid || cccInvalid;

  const result = invalid
    ? null
    : calcBreakerSizing({
        loadUnit: s.loadUnit,
        continuous,
        noncontinuous,
        voltage,
        phase: s.phase,
        material: s.material,
        terminationRating: s.terminationRating,
        insulationRating: 90,
        ambientC,
        currentCarrying,
        multioutletReceptacleBranch: s.multioutlet === "yes",
      });

  const unit = s.loadUnit === "amps" ? "A" : "W";

  return (
    <CalculatorShell
      title={calculatorHeading("breaker-sizing")}
      subtitle="210.20(A), 240.6(A), 310.16"
      saveData={
        !result
          ? undefined
          : {
              calculatorId: "breaker-sizing",
              path: calculatorPath("breaker-sizing"),
              defaultTitle: "Breaker & Wire Sizing",
              summary: `${result.minimumAmpacity.toFixed(1)} A min · ${s.material.toUpperCase()} · ${s.terminationRating}°C`,
              result: `${result.ocpdAmps} A · ${sizeLabel(result.wireSize)}`,
              state: s,
            }
      }
      result={
        invalid ? (
          <div
            className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-200"
            role="status"
          >
            {loadInvalid
              ? "Enter continuous and noncontinuous load. At least one must be greater than zero."
              : voltageInvalid
                ? "Enter the system voltage when the load is in watts or VA."
                : ambientInvalid
                  ? "Enter an ambient temperature in °C."
                  : "Enter a whole number of current-carrying conductors (1 or more)."}
          </div>
        ) : !result ? (
          <div
            className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-200"
            role="status"
          >
            No single Table 310.16 conductor carries this load under the selected
            termination and 240.4 rules. Use parallel sets and the wire ampacity
            calculator.
          </div>
        ) : (
          <ResultCard
            primary={`${result.ocpdAmps} A`}
            primaryLabel="Standard breaker / fuse"
            stats={[
              {
                label: "Min ampacity",
                value: `${result.minimumAmpacity.toFixed(1)} A`,
              },
              { label: "Wire", value: sizeLabel(result.wireSize) },
              {
                label: "Conductor",
                value: `${result.conductorAmpacity.toFixed(1)} A`,
              },
            ]}
          />
        )
      }
    >
      <Segmented
        label="Load unit"
        value={s.loadUnit}
        onChange={(v) => set("loadUnit", v)}
        options={[
          { value: "amps", label: "Amps" },
          { value: "watts", label: "Watts / VA" },
        ]}
      />
      <FieldGroup>
        <div className="grid grid-cols-2 gap-4">
          <NumberField
            label="Continuous load"
            unit={unit}
            value={s.continuous}
            min={0}
            invalid={loadInvalid}
            error="Enter a continuous load of 0 or more."
            onChange={(v) => set("continuous", v)}
          />
          <NumberField
            label="Noncontinuous load"
            unit={unit}
            value={s.noncontinuous}
            min={0}
            onChange={(v) => set("noncontinuous", v)}
          />
        </div>
      </FieldGroup>
      {s.loadUnit === "watts" && (
        <>
          <NumberField
            label="Voltage"
            unit="V"
            value={s.voltage}
            min={1}
            invalid={voltageInvalid}
            error="Enter the system voltage."
            onChange={(v) => set("voltage", v)}
          />
          <Segmented
            label="Phase"
            value={s.phase}
            onChange={(v) => set("phase", v)}
            options={[
              { value: "single", label: "Single-phase" },
              { value: "three", label: "Three-phase" },
            ]}
          />
        </>
      )}
      <Segmented
        label="Conductor"
        value={s.material}
        onChange={(v) => set("material", v)}
        options={[
          { value: "cu", label: "Copper" },
          { value: "al", label: "Aluminum" },
        ]}
      />
      <SelectField
        label="Termination rating"
        value={String(s.terminationRating)}
        options={[
          { value: "60", label: "60 °C" },
          { value: "75", label: "75 °C" },
        ]}
        onChange={(v) => set("terminationRating", Number(v) as TerminationChoice)}
      />
      <p className="text-xs leading-5 text-slate-400">
        Ambient and bundling derating starts from the 90 °C column of Table
        310.16. The termination rating still caps usable ampacity under
        110.14(C).
      </p>
      <FieldGroup>
        <div className="grid grid-cols-2 gap-4">
          <NumberField
            label="Ambient temp"
            unit="°C"
            value={s.ambientC}
            invalid={ambientInvalid}
            error="Enter an ambient temperature in °C."
            onChange={(v) => set("ambientC", v)}
          />
          <NumberField
            label="# current-carrying"
            value={s.currentCarrying}
            min={1}
            step={1}
            invalid={cccInvalid}
            error="Enter a whole number of conductors (1 or more)."
            onChange={(v) => set("currentCarrying", v)}
          />
        </div>
      </FieldGroup>
      <Segmented
        label="Multioutlet receptacle branch"
        value={s.multioutlet}
        onChange={(v) => set("multioutlet", v)}
        options={[
          { value: "no", label: "No" },
          { value: "yes", label: "Yes" },
        ]}
      />

      {result && (
        <div className="space-y-2 text-xs leading-5 text-slate-400">
          {result.notes.map((note) => (
            <p key={note}>{note}</p>
          ))}
          <p>
            For a full derating check, open the{" "}
            <Link
              to="/wire-ampacity-calculator"
              className="inline-flex min-h-6 items-center font-semibold text-brand underline-offset-2 hover:underline"
            >
              wire ampacity calculator
            </Link>
            . Grounding conductors are sized in the{" "}
            <Link
              to="/grounding-bonding-calculator"
              className="inline-flex min-h-6 items-center font-semibold text-brand underline-offset-2 hover:underline"
            >
              grounding and bonding calculator
            </Link>
            .
          </p>
        </div>
      )}
    </CalculatorShell>
  );
}
