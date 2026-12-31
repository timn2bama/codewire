import { CalculatorShell } from "../../components/CalculatorShell";
import { calculatorHeading } from "../../content/calculatorHeading";
import { ResultCard } from "../../components/ResultCard";
import { NumberField, SelectField, Segmented } from "../../components/fields";
import { listedValue, usePersistentState } from "../../lib/usePersistentState";
import { calculatorPath } from "../../lib/calculatorRoutes";
import { useLoadSavedState } from "../../lib/useLoadSavedState";
import {
  calcFourPointSaddle,
  calcOffset,
  calcStub90,
  calcThreePointSaddle,
  OFFSET_ANGLES,
  TAKE_UP,
} from "../../lib/calc/conduitBending";

type Mode = "offset" | "saddle3" | "saddle4" | "stub";

interface State {
  mode: Mode;
  offsetHeight: number | "";
  angle: number;
  saddleDepth: number | "";
  saddle4Depth: number | "";
  saddle4Angle: number;
  stubHeight: number | "";
  takeUpSize: string;
}

const DEFAULT: State = {
  mode: "offset",
  offsetHeight: 6,
  angle: 30,
  saddleDepth: 4,
  saddle4Depth: 3,
  saddle4Angle: 22.5,
  stubHeight: 12,
  takeUpSize: '1/2"',
};

const angleOptions = OFFSET_ANGLES.map((a) => ({
  value: String(a),
  label: `${a}°`,
}));
const takeUpOptions = Object.keys(TAKE_UP).map((k) => ({
  value: k,
  label: `${k} (${TAKE_UP[k]}")`,
}));

const inch = (n: number) => `${n.toFixed(2)}"`;

const bendingModes: readonly Mode[] = ["offset", "saddle3", "saddle4", "stub"];

/**
 * Repairs stored state before it is used. An angle this build does not offer
 * used to reach the trig, so an offset rendered a negative distance between
 * marks. Dimensions are left alone: the modes already reject non-positive and
 * non-finite ones.
 */
function reviveState(raw: unknown): State {
  const value = (raw ?? {}) as Partial<State>;
  return {
    mode: listedValue(value.mode, bendingModes, DEFAULT.mode),
    offsetHeight: value.offsetHeight ?? DEFAULT.offsetHeight,
    angle: listedValue<number>(value.angle, OFFSET_ANGLES, DEFAULT.angle),
    saddleDepth: value.saddleDepth ?? DEFAULT.saddleDepth,
    saddle4Depth: value.saddle4Depth ?? DEFAULT.saddle4Depth,
    saddle4Angle: listedValue<number>(
      value.saddle4Angle,
      OFFSET_ANGLES,
      DEFAULT.saddle4Angle,
    ),
    stubHeight: value.stubHeight ?? DEFAULT.stubHeight,
    takeUpSize: listedValue(
      value.takeUpSize,
      Object.keys(TAKE_UP),
      DEFAULT.takeUpSize,
    ),
  };
}

export default function ConduitBendingPage() {
  const [s, setS] = usePersistentState<State>("cw:bending", DEFAULT, reviveState);
  useLoadSavedState<State>((loaded) => setS(reviveState(loaded)));
  const set = <K extends keyof State>(k: K, v: State[K]) =>
    setS((p) => ({ ...p, [k]: v }));
  const num = (v: number | "") => (v === "" ? 0 : v);

  // A zero or blank bend dimension rendered a flat 0.00" result, which reads
  // like a computed answer. Every mode needs a positive, finite dimension.
  const incomplete = (v: number | "") =>
    v === "" || !Number.isFinite(num(v)) || num(v) <= 0;
  const incompleteResult = (message: string) => (
    <div
      className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-200"
      role="status"
    >
      {message}
    </div>
  );

  // Assigned in every branch of the exhaustive mode chain below.
  let invalid: boolean;

  let result;
  let inputs;
  let saveSummary: string;
  let saveResult: string;

  if (s.mode === "offset") {
    const r = calcOffset(num(s.offsetHeight), s.angle);
    invalid = incomplete(s.offsetHeight);
    saveSummary = `Offset · ${inch(num(s.offsetHeight))} @ ${s.angle}°`;
    saveResult = `${inch(r.distanceBetweenMarks)} between marks · ${inch(r.shrink)} shrink`;
    result = invalid ? (
      incompleteResult(
        "Enter a positive, finite offset height to calculate the bend.",
      )
    ) : (
      <ResultCard
        primary={inch(r.distanceBetweenMarks)}
        primaryLabel="Distance between marks"
        stats={[
          { label: "Shrink", value: inch(r.shrink) },
          { label: "×", value: r.multiplier.toFixed(2) },
        ]}
      />
    );
    inputs = (
      <>
        <NumberField
          label="Offset height"
          unit="in"
          step={0.25}
          value={s.offsetHeight}
          invalid={invalid}
          error="Enter an offset height greater than zero."
          onChange={(v) => set("offsetHeight", v)}
        />
        <SelectField
          label="Bend angle"
          value={String(s.angle)}
          options={angleOptions}
          onChange={(v) => set("angle", Number(v))}
        />
      </>
    );
  } else if (s.mode === "saddle3") {
    const r = calcThreePointSaddle(num(s.saddleDepth));
    invalid = incomplete(s.saddleDepth);
    saveSummary = `3-pt saddle · ${inch(num(s.saddleDepth))} deep`;
    saveResult = `${inch(r.outerMarkDistance)} to outer marks · ${inch(r.shrink)} shrink`;
    result = invalid ? (
      incompleteResult(
        "Enter a positive, finite obstruction depth to calculate the bend.",
      )
    ) : (
      <ResultCard
        primary={inch(r.outerMarkDistance)}
        primaryLabel="Center → each outer mark"
        stats={[{ label: "Shrink", value: inch(r.shrink) }]}
      />
    );
    inputs = (
      <>
        <NumberField
          label="Obstruction depth"
          unit="in"
          step={0.25}
          value={s.saddleDepth}
          invalid={invalid}
          error="Enter an obstruction depth greater than zero."
          onChange={(v) => set("saddleDepth", v)}
        />
        <p className="text-sm text-slate-400">
          45° center bend, two 22.5° outer bends.
        </p>
      </>
    );
  } else if (s.mode === "saddle4") {
    const r = calcFourPointSaddle(num(s.saddle4Depth), s.saddle4Angle);
    invalid = incomplete(s.saddle4Depth);
    saveSummary = `4-pt saddle · ${inch(num(s.saddle4Depth))} @ ${s.saddle4Angle}°`;
    saveResult = `${inch(r.riseDistance)} outer→inner · ${inch(r.shrink)} shrink`;
    result = invalid ? (
      incompleteResult(
        "Enter a positive, finite obstruction depth to calculate the bend.",
      )
    ) : (
      <ResultCard
        primary={inch(r.riseDistance)}
        primaryLabel="Each outer → inner mark"
        stats={[
          { label: "Total shrink", value: inch(r.shrink) },
          { label: "×", value: r.multiplier.toFixed(2) },
        ]}
      />
    );
    inputs = (
      <>
        <NumberField
          label="Obstruction depth"
          unit="in"
          step={0.25}
          value={s.saddle4Depth}
          invalid={invalid}
          error="Enter an obstruction depth greater than zero."
          onChange={(v) => set("saddle4Depth", v)}
        />
        <SelectField
          label="Bend angle"
          value={String(s.saddle4Angle)}
          options={angleOptions}
          onChange={(v) => set("saddle4Angle", Number(v))}
        />
      </>
    );
  } else {
    const takeUp = TAKE_UP[s.takeUpSize];
    const mark = calcStub90(num(s.stubHeight), takeUp);
    // The mark is measured from the end of the conduit, so a stub shorter than
    // the take-up subtracts past the conduit end and the formula returns a
    // negative mark (-2.00" for a 3" stub on 1/2" EMT). That is not a bend
    // anyone can make, and it used to render as an ordinary result. A stub
    // exactly equal to the take-up (mark 0.00") is the documented minimum stub
    // and stays valid.
    const stubTooShort = !incomplete(s.stubHeight) && mark < 0;
    invalid = incomplete(s.stubHeight) || stubTooShort;
    saveSummary = `90° stub · ${inch(num(s.stubHeight))} on ${s.takeUpSize}`;
    saveResult = `Mark at ${inch(mark)} (take-up ${inch(takeUp)})`;
    result = invalid ? (
      incompleteResult(
        stubTooShort
          ? `A ${inch(num(s.stubHeight))} stub is shorter than the ${s.takeUpSize} take-up of ${inch(
              takeUp,
            )} — a bend this short cannot be made.`
          : "Enter a positive, finite stub height to calculate the bend.",
      )
    ) : (
      <ResultCard
        primary={inch(mark)}
        primaryLabel="Mark from end of conduit"
        stats={[{ label: "Take-up", value: inch(takeUp) }]}
      />
    );
    inputs = (
      <>
        <NumberField
          label="Desired stub height"
          unit="in"
          step={0.25}
          value={s.stubHeight}
          invalid={invalid}
          error={
            stubTooShort
              ? `Enter a stub height of at least ${inch(takeUp)} for ${s.takeUpSize} conduit.`
              : "Enter a stub height greater than zero."
          }
          onChange={(v) => set("stubHeight", v)}
        />
        <SelectField
          label="Conduit size (take-up)"
          value={s.takeUpSize}
          options={takeUpOptions}
          onChange={(v) => set("takeUpSize", v)}
        />
      </>
    );
  }

  return (
    <CalculatorShell
      title={calculatorHeading("bending")}
      subtitle="Offsets, saddles & stubs"
      result={result}
      saveData={
        invalid
          ? undefined
          : {
              calculatorId: "conduit-bending",
              path: calculatorPath("conduit-bending"),
              defaultTitle: "Conduit Bend",
              summary: saveSummary,
              result: saveResult,
              state: s,
            }
      }
    >
      <Segmented
        label="Bend type"
        value={s.mode}
        onChange={(v) => set("mode", v)}
        options={[
          { value: "offset", label: "Offset" },
          { value: "saddle3", label: "3-pt" },
          { value: "saddle4", label: "4-pt" },
          { value: "stub", label: "90°" },
        ]}
      />
      <div className="grid grid-cols-1 gap-4">{inputs}</div>
    </CalculatorShell>
  );
}
