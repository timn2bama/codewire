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
import { sizeLabel, WIRE_SIZES } from "../../lib/nec/types";
import type { Material, TempRating, WireSize } from "../../lib/nec/types";
import {
  calcAmpacity,
  recommendAmpacitySize,
  smallConductorNotes,
  smallConductorOcpdLimit,
} from "../../lib/calc/ampacity";

interface State {
  material: Material;
  size: WireSize;
  tempRating: TempRating;
  ambientC: number | "";
  currentCarrying: number | "";
  terminationRating: TempRating;
  load: number | "";
}

const DEFAULT: State = {
  material: "cu",
  size: "10",
  tempRating: 90,
  ambientC: 30,
  currentCarrying: 3,
  terminationRating: 75,
  load: 30,
};

const sizeOptions = WIRE_SIZES.map((s) => ({ value: s, label: sizeLabel(s) }));
const tempOptions = [
  { value: "60", label: "60 °C" },
  { value: "75", label: "75 °C" },
  { value: "90", label: "90 °C" },
];
const materials: readonly Material[] = ["cu", "al"];
const tempRatings: readonly TempRating[] = [60, 75, 90];

/**
 * Repairs stored state before it is used. A size or temperature column this
 * build does not list used to reach the Table 310.16 lookup, throw during
 * render and leave a blank page.
 */
function reviveState(raw: unknown): State {
  const value = (raw ?? {}) as Partial<State>;
  return {
    material: listedValue(value.material, materials, DEFAULT.material),
    size: listedValue(value.size, WIRE_SIZES, DEFAULT.size),
    tempRating: listedValue(value.tempRating, tempRatings, DEFAULT.tempRating),
    ambientC: value.ambientC ?? DEFAULT.ambientC,
    currentCarrying: value.currentCarrying ?? DEFAULT.currentCarrying,
    terminationRating: listedValue(
      value.terminationRating,
      tempRatings,
      DEFAULT.terminationRating,
    ),
    load: value.load ?? DEFAULT.load,
  };
}

export default function AmpacityPage() {
  const [s, setS] = usePersistentState<State>("cw:ampacity", DEFAULT, reviveState);
  useLoadSavedState<State>((loaded) => setS(reviveState(loaded)));
  const set = <K extends keyof State>(k: K, v: State[K]) =>
    setS((p) => ({ ...p, [k]: v }));

  const num = (v: number | "") => (v === "" ? 0 : v);

  // 310.15(C)(1) adjusts for a real bundled count. 0 or blank is an incomplete
  // input; it used to be silently coerced to 1 (the no-adjustment case) and a
  // result was still rendered, which reads like a computed answer.
  const currentCarrying = num(s.currentCarrying);
  const currentCarryingInvalid =
    s.currentCarrying === "" ||
    !Number.isFinite(currentCarrying) ||
    !Number.isInteger(currentCarrying) ||
    currentCarrying < 1;

  // A blank ambient was silently read as 0 °C, which the 310.15(B)(1) table
  // maps to its coldest row — a correction factor above 1. The card then
  // showed a "Derated" figure larger than the base ampacity, something no
  // derating table can produce. Blank is an incomplete input, so the result
  // is withheld rather than computed from an assumed temperature.
  const ambientC = num(s.ambientC);
  const ambientInvalid = s.ambientC === "" || !Number.isFinite(ambientC);
  const invalid = ambientInvalid || currentCarryingInvalid;

  const suggestionInput = {
    material: s.material,
    tempRating: s.tempRating,
    ambientC,
    currentCarrying: currentCarrying || 1,
    terminationRating: s.terminationRating,
  };
  const input = { ...suggestionInput, size: s.size };

  const r = calcAmpacity(input);
  const load = num(s.load);
  const recommended =
    load > 0 && !invalid
      ? recommendAmpacitySize(suggestionInput, load)
      : null;
  const suggestionNotes =
    recommended !== null
      ? smallConductorNotes(suggestionInput, load, recommended)
      : [];

  // toFixed(0) rounded the usable ampacity to the nearest ampere, so a derated
  // 24.6 A was shown as "25 A" while carriesLoad compared the unrounded 24.6 —
  // the card could read "USABLE AMPACITY 25 A" and "< 25 A" at once, reporting
  // an ampacity above the real one. NEC 310.15 gives the ampacity as the
  // derated value and no rule rounds it up, so truncate to a tenth of an ampere
  // (normalising float noise so 54.599999999999994 stays 54.6) and never
  // display a figure larger than the computed ampacity.
  const ocpdLimit = smallConductorOcpdLimit(s.material, s.size);
  const ampacityStr = r.terminationUnlisted
    ? "N/A"
    : r.ampacity === null
      ? "—"
      : `${Math.floor(Number((r.ampacity * 10).toFixed(6))) / 10} A`;
  const ampacityCoversLoad =
    r.ampacity !== null && load > 0 && r.ampacity >= load;
  const ocpdCoversLoad = ocpdLimit === undefined || ocpdLimit >= load;
  const carriesLoad = ampacityCoversLoad && ocpdCoversLoad;
  const failText = r.terminationUnlisted
    ? "not permitted"
    : ampacityCoversLoad && ocpdLimit !== undefined && ocpdLimit < load
      ? `240.4(D) max ${ocpdLimit} A`
      : `< ${load} A`;
  const showOcpdLimit =
    ocpdLimit !== undefined && r.ampacity !== null && !r.terminationUnlisted;

  return (
    <CalculatorShell
      title={calculatorHeading("ampacity")}
      subtitle="Table 310.16 with derating"
      saveData={
        invalid
          ? undefined
          : {
              calculatorId: "ampacity",
              path: calculatorPath("ampacity"),
              defaultTitle: "Wire Ampacity",
              summary: `${s.material.toUpperCase()} ${sizeLabel(s.size)} @${s.tempRating}°C · ${ambientC}°C ambient · ${currentCarrying} cond`,
              result: `${ampacityStr} usable`,
              state: s,
            }
      }
      result={
        invalid ? (
          <div
            className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-200"
            role="status"
          >
            {ambientInvalid
              ? "Enter an ambient temperature in °C (Table 310.15(B)(1) is based on 30 °C)."
              : "Enter a whole number of current-carrying conductors (1 or more)."}
          </div>
        ) : (
        <ResultCard
          primary={ampacityStr}
          primaryLabel="Usable ampacity"
          stats={[
            { label: "Base", value: r.base === null ? "—" : `${r.base} A` },
            {
              label: "Derated",
              value: r.derated === null ? "—" : `${r.derated.toFixed(1)} A`,
            },
            ...(showOcpdLimit
              ? [{ label: "240.4(D)", value: `${ocpdLimit} A` }]
              : []),
          ]}
          pass={load > 0 ? carriesLoad : undefined}
          passText={`carries ${load} A`}
          failText={failText}
        />
        )
      }
    >
      <Segmented
        label="Conductor"
        value={s.material}
        onChange={(v) => set("material", v)}
        options={[
          { value: "cu", label: "Copper" },
          { value: "al", label: "Aluminum" },
        ]}
      />
      <FieldGroup>
        <div className="grid grid-cols-2 gap-4">
          <SelectField
            label="Wire size"
            value={s.size}
            options={sizeOptions}
            onChange={(v) => set("size", v)}
          />
          <SelectField
            label="Insulation column"
            value={String(s.tempRating)}
            options={tempOptions}
            onChange={(v) => set("tempRating", Number(v) as TempRating)}
          />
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
            invalid={currentCarryingInvalid}
            error="Enter a whole number of conductors (1 or more)."
            onChange={(v) => set("currentCarrying", v)}
          />
          <SelectField
            label="Termination rating"
            value={String(s.terminationRating)}
            options={tempOptions}
            onChange={(v) => set("terminationRating", Number(v) as TempRating)}
          />
          <NumberField
            label="Load (optional)"
            unit="A"
            value={s.load}
            onChange={(v) => set("load", v)}
          />
        </div>
      </FieldGroup>

      {/* Withheld while the input is invalid: `recommended` is null for an
          incomplete conductor count or ambient temperature, which used to
          print "none in table" — an engineering claim that no wire in the
          table carries the load, when the real cause was missing input. */}
      {!invalid && (
        <div className="rounded-xl border border-slate-800 bg-slate-900 p-3 text-sm">
          <div>
            <span className="text-slate-400">
              Smallest size for {load || 0} A:{" "}
            </span>
            {load > 0 && recommended ? (
              <button
                type="button"
                className="inline-flex min-h-6 items-center font-semibold text-brand underline-offset-2 hover:underline"
                aria-describedby={
                  suggestionNotes.length > 0 ? "ampacity-size-notes" : undefined
                }
                onClick={() => set("size", recommended)}
              >
                {sizeLabel(recommended)} →
              </button>
            ) : (
              <span className="text-slate-400">
                {load > 0 ? "none in table" : "enter a load"}
              </span>
            )}
          </div>
          {suggestionNotes.length > 0 && (
            <div id="ampacity-size-notes" className="mt-2 space-y-1">
              {suggestionNotes.map((note) => (
                <p key={note} className="text-xs leading-5 text-slate-300">
                  {note}
                </p>
              ))}
            </div>
          )}
        </div>
      )}

      {!invalid && (
        <p className="text-xs text-slate-400">
          Factors: ambient {r.ambientFactor ?? "—"} × bundling{" "}
          {r.bundlingFactor}.{" "}
          {r.terminationUnlisted
            ? `Not permitted at a ${s.terminationRating} °C termination. This size is not listed in that column, so 110.14(C) gives it no usable ampacity.`
            : "Final ampacity is limited by the termination temperature per 110.14(C)."}
        </p>
      )}
    </CalculatorShell>
  );
}
