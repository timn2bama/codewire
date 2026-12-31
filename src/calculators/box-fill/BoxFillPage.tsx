import { Plus, Trash2 } from "lucide-react";
import { CalculatorShell } from "../../components/CalculatorShell";
import { calculatorHeading } from "../../content/calculatorHeading";
import { ResultCard } from "../../components/ResultCard";
import { NumberField, SelectField } from "../../components/fields";
import { listedValue, usePersistentState } from "../../lib/usePersistentState";
import { calculatorPath } from "../../lib/calculatorRoutes";
import { useLoadSavedState } from "../../lib/useLoadSavedState";
import { sizeLabel } from "../../lib/nec/types";
import type { WireSize } from "../../lib/nec/types";
import { BOX_FILL_SIZES, COMMON_BOXES } from "../../lib/nec/2023/boxFill";
import { calcBoxFill } from "../../lib/calc/boxFill";

interface Row {
  size: WireSize;
  quantity: number;
}
interface State {
  boxVolume: number | "";
  conductors: Row[];
  devices: number | "";
  hasClamps: boolean;
  groundSize: WireSize | "none";
}

const DEFAULT: State = {
  boxVolume: 18,
  conductors: [{ size: "12", quantity: 3 }],
  devices: 1,
  hasClamps: true,
  groundSize: "12",
};

const sizeOptions = BOX_FILL_SIZES.map((s) => ({ value: s, label: sizeLabel(s) }));
const groundOptions = [
  { value: "none", label: "No EGC" },
  ...BOX_FILL_SIZES.map((s) => ({ value: s, label: sizeLabel(s) })),
];
const groundChoices: readonly (WireSize | "none")[] = ["none", ...BOX_FILL_SIZES];

/**
 * Repairs stored state before it is used. A size this build does not list used
 * to be read as a zero-volume conductor, so a box that does not fit could
 * still be reported as "Fits". Sizes come from the selects, so the only way to
 * store an unlisted one is an older build, a saved calculation restored from
 * JobDetail, or another device; every conductor counts once it is repaired.
 */
function reviveState(raw: unknown): State {
  const value = (raw ?? {}) as Partial<State>;
  const rows = Array.isArray(value.conductors)
    ? value.conductors
    : DEFAULT.conductors;
  return {
    boxVolume: value.boxVolume ?? DEFAULT.boxVolume,
    conductors: rows.map((conductor) => ({
      size: listedValue(
        conductor?.size,
        BOX_FILL_SIZES,
        DEFAULT.conductors[0].size,
      ),
      quantity: conductor?.quantity ?? DEFAULT.conductors[0].quantity,
    })),
    devices: value.devices ?? DEFAULT.devices,
    hasClamps: value.hasClamps ?? DEFAULT.hasClamps,
    groundSize: listedValue(
      value.groundSize,
      groundChoices,
      DEFAULT.groundSize,
    ),
  };
}

export default function BoxFillPage() {
  const [s, setS] = usePersistentState<State>("cw:box-fill", DEFAULT, reviveState);
  useLoadSavedState<State>((loaded) => setS(reviveState(loaded)));
  const num = (v: number | "") => (v === "" ? 0 : v);

  const updateRow = (i: number, patch: Partial<Row>) =>
    setS((p) => ({
      ...p,
      conductors: p.conductors.map((c, idx) =>
        idx === i ? { ...c, ...patch } : c,
      ),
    }));
  const addRow = () =>
    setS((p) => ({
      ...p,
      conductors: [...p.conductors, { size: "12", quantity: 1 }],
    }));
  const removeRow = (i: number) =>
    setS((p) => ({
      ...p,
      conductors: p.conductors.filter((_, idx) => idx !== i),
    }));

  const boxVolume = num(s.boxVolume);

  // A zero box volume or a zero conductor quantity is an incomplete input, not
  // a 0% fill. Previously both rendered "Too small" with "Fill: 0%", which
  // looked like a real result for an input that cannot be evaluated.
  const boxVolumeInvalid =
    s.boxVolume === "" || !Number.isFinite(boxVolume) || boxVolume <= 0;
  // A blank, negative or fractional yoke count is the same kind of incomplete
  // input: it used to be read as zero devices, so a box that does not fit once
  // the user's devices are counted could still be reported as "Fits". A
  // fractional count (1.5 yokes) is impossible and used to render a
  // plausible-looking required volume for an input that cannot be evaluated.
  const devicesInvalid =
    s.devices === "" ||
    !Number.isFinite(num(s.devices)) ||
    !Number.isInteger(num(s.devices)) ||
    num(s.devices) < 0;
  const quantityInvalid = (c: Row) =>
    !Number.isFinite(num(c.quantity)) ||
    !Number.isInteger(num(c.quantity)) ||
    num(c.quantity) <= 0;
  const valid =
    !boxVolumeInvalid && !devicesInvalid && !s.conductors.some(quantityInvalid);

  const r = valid
    ? calcBoxFill({
        boxVolume,
        conductors: s.conductors.map((c) => ({
          size: c.size,
          quantity: num(c.quantity),
        })),
        devices: num(s.devices),
        hasClamps: s.hasClamps,
        groundSize: s.groundSize === "none" ? undefined : s.groundSize,
      })
    : null;

  return (
    <CalculatorShell
      title={calculatorHeading("box-fill")}
      subtitle="NEC 314.16"
      saveData={
        r ? {
        calculatorId: "box-fill",
        path: calculatorPath("box-fill"),
        defaultTitle: "Box Fill",
        summary: `${boxVolume} in³ box · ${s.conductors.reduce(
          (n, c) => n + num(c.quantity),
          0,
        )} conductors · ${num(s.devices)} device(s)`,
        result: `${r.requiredVolume.toFixed(2)} in³ required — ${r.pass ? "fits" : "too small"}`,
        state: s,
      } : undefined
      }
      result={
        r ? (
          <ResultCard
            primary={`${r.requiredVolume.toFixed(2)} in³`}
            primaryLabel={`Required (box ${boxVolume} in³)`}
            stats={[
              { label: "Remaining", value: `${r.remaining.toFixed(2)} in³` },
              { label: "Fill", value: `${r.fillPercent.toFixed(0)}%` },
            ]}
            pass={r.pass}
            passText="Fits"
            failText="Too small"
          />
        ) : (
          <div
            className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-200"
            role="status"
          >
            Enter a box volume greater than zero and a positive whole-number
            quantity for every conductor. Enter a whole number of devices (0 or
            more).
          </div>
        )
      }
    >
      <div className="grid grid-cols-2 gap-4">
        <NumberField
          label="Box volume"
          unit="in³"
          step={0.5}
          value={s.boxVolume}
          invalid={boxVolumeInvalid}
          error="Enter a box volume greater than zero."
          onChange={(v) => setS((p) => ({ ...p, boxVolume: v }))}
        />
        <SelectField
          label="Pick a box"
          value=""
          options={[
            { value: "", label: "Common boxes…" },
            ...COMMON_BOXES.map((b) => ({
              value: b.label,
              label: `${b.label} — ${b.volume} in³`,
            })),
          ]}
          onChange={(v) => {
            const box = COMMON_BOXES.find((b) => b.label === v);
            if (box) setS((p) => ({ ...p, boxVolume: box.volume }));
          }}
        />
      </div>

      <div>
        <div className="mb-2 flex items-center justify-between">
          <span className="field-label mb-0">Conductors</span>
          <button
            onClick={addRow}
            className="flex items-center gap-1 rounded-lg bg-slate-800 px-2.5 py-1.5 text-sm font-medium text-slate-200 active:bg-slate-700"
          >
            <Plus size={16} /> Add
          </button>
        </div>
        <div className="space-y-2">
          {s.conductors.map((c, i) => (
            <div
              key={i}
              className="grid grid-cols-[1fr_auto_auto] items-end gap-2 rounded-xl border border-slate-800 bg-slate-900 p-2"
            >
              <SelectField
                label="Size"
                value={c.size}
                options={sizeOptions}
                onChange={(v) => updateRow(i, { size: v })}
              />
              <div className="w-20">
                <NumberField
                  label="Qty"
                  min={1}
                  value={c.quantity}
                  invalid={quantityInvalid(c)}
                  error="Enter a whole-number quantity greater than zero."
                  onChange={(v) => updateRow(i, { quantity: v === "" ? 0 : v })}
                />
              </div>
              <button
                onClick={() => removeRow(i)}
                className="mb-1 rounded-lg p-2.5 text-slate-400 active:bg-slate-800"
                aria-label="Remove conductor"
                disabled={s.conductors.length === 1}
              >
                <Trash2 size={18} />
              </button>
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <NumberField
          label="Devices (yokes)"
          value={s.devices}
          min={0}
          invalid={devicesInvalid}
          error="Enter a whole number of devices (0 or more)."
          onChange={(v) => setS((p) => ({ ...p, devices: v }))}
        />
        <SelectField
          label="Largest EGC"
          value={s.groundSize}
          options={groundOptions}
          onChange={(v) =>
            setS((p) => ({ ...p, groundSize: v as WireSize | "none" }))
          }
        />
      </div>

      <label className="flex items-center gap-3 rounded-xl border border-slate-800 bg-slate-900 p-3">
        <input
          type="checkbox"
          className="h-6 w-6 accent-brand"
          checked={s.hasClamps}
          onChange={(e) => setS((p) => ({ ...p, hasClamps: e.target.checked }))}
        />
        <span className="text-sm">Internal cable clamps present</span>
      </label>
    </CalculatorShell>
  );
}
