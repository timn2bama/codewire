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
import { calcEgc, calcGec, type ElectrodeKind } from "../../lib/calc/grounding";
import {
  GROUND_RING_SIZES,
  GROUNDING_SIZES,
  groundingSizeLabel,
  type GroundingSize,
} from "../../lib/nec/2023/grounding";
import type { Material } from "../../lib/nec/types";

type Mode = "gec" | "egc";

interface State {
  mode: Mode;
  serviceMaterial: Material;
  serviceSize: GroundingSize;
  parallelSets: number | "";
  gecMaterial: Material;
  electrode: ElectrodeKind;
  soleConnection: "yes" | "no";
  ringSize: GroundingSize;
  ocpdAmps: number | "";
  egcMaterial: Material;
  ungroundedMaterial: Material;
  minimumUngroundedSize: GroundingSize;
  installedUngroundedSize: GroundingSize;
}

const SERVICE_SIZES = GROUNDING_SIZES.filter(
  (size) => size !== "18" && size !== "16",
);

const DEFAULT: State = {
  mode: "gec",
  serviceMaterial: "cu",
  serviceSize: "3/0",
  parallelSets: 1,
  gecMaterial: "cu",
  electrode: "rod-pipe-plate",
  soleConnection: "yes",
  ringSize: "2",
  ocpdAmps: 20,
  egcMaterial: "cu",
  ungroundedMaterial: "cu",
  minimumUngroundedSize: "12",
  installedUngroundedSize: "12",
};

const materials: readonly Material[] = ["cu", "al"];
const modes: readonly Mode[] = ["gec", "egc"];
const electrodes: readonly ElectrodeKind[] = [
  "water-pipe",
  "building-steel",
  "rod-pipe-plate",
  "concrete-encased",
  "ground-ring",
  "other",
];
const yesNo = ["yes", "no"] as const;

const sizeOptions = SERVICE_SIZES.map((size) => ({
  value: size,
  label: groundingSizeLabel(size),
}));
const ringOptions = GROUND_RING_SIZES.map((size) => ({
  value: size,
  label: groundingSizeLabel(size),
}));

function reviveState(raw: unknown): State {
  const value = (raw ?? {}) as Partial<State>;
  return {
    mode: listedValue(value.mode, modes, DEFAULT.mode),
    serviceMaterial: listedValue(
      value.serviceMaterial,
      materials,
      DEFAULT.serviceMaterial,
    ),
    serviceSize: listedValue(value.serviceSize, SERVICE_SIZES, DEFAULT.serviceSize),
    parallelSets: value.parallelSets ?? DEFAULT.parallelSets,
    gecMaterial: listedValue(value.gecMaterial, materials, DEFAULT.gecMaterial),
    electrode: listedValue(value.electrode, electrodes, DEFAULT.electrode),
    soleConnection: listedValue(
      value.soleConnection,
      yesNo,
      DEFAULT.soleConnection,
    ),
    ringSize: listedValue(value.ringSize, GROUND_RING_SIZES, DEFAULT.ringSize),
    ocpdAmps: value.ocpdAmps ?? DEFAULT.ocpdAmps,
    egcMaterial: listedValue(value.egcMaterial, materials, DEFAULT.egcMaterial),
    ungroundedMaterial: listedValue(
      value.ungroundedMaterial,
      materials,
      DEFAULT.ungroundedMaterial,
    ),
    minimumUngroundedSize: listedValue(
      value.minimumUngroundedSize,
      SERVICE_SIZES,
      DEFAULT.minimumUngroundedSize,
    ),
    installedUngroundedSize: listedValue(
      value.installedUngroundedSize,
      SERVICE_SIZES,
      DEFAULT.installedUngroundedSize,
    ),
  };
}

export default function GroundingBondingPage() {
  const [s, setS] = usePersistentState<State>(
    "cw:grounding-bonding",
    DEFAULT,
    reviveState,
  );
  useLoadSavedState<State>((loaded) => setS(reviveState(loaded)));
  const set = <K extends keyof State>(k: K, v: State[K]) =>
    setS((p) => ({ ...p, [k]: v }));

  const parallelSets = s.parallelSets === "" ? 0 : s.parallelSets;
  const parallelInvalid =
    s.parallelSets === "" ||
    !Number.isInteger(parallelSets) ||
    parallelSets < 1;
  const ocpd = s.ocpdAmps === "" ? 0 : s.ocpdAmps;
  const ocpdInvalid =
    s.ocpdAmps === "" || !Number.isFinite(ocpd) || ocpd <= 0 || ocpd > 6000;

  const gec =
    s.mode === "gec" && !parallelInvalid
      ? calcGec({
          serviceMaterial: s.serviceMaterial,
          serviceSize: s.serviceSize,
          parallelSets,
          gecMaterial: s.gecMaterial,
          electrode: s.electrode,
          soleConnection: s.soleConnection === "yes",
          ringSize: s.ringSize,
        })
      : null;
  const egc =
    s.mode === "egc" && !ocpdInvalid
      ? calcEgc({
          ocpdAmps: ocpd,
          egcMaterial: s.egcMaterial,
          ungroundedMaterial: s.ungroundedMaterial,
          minimumUngroundedSize: s.minimumUngroundedSize,
          installedUngroundedSize: s.installedUngroundedSize,
        })
      : null;

  const ringInvalid =
    s.mode === "gec" &&
    s.electrode === "ground-ring" &&
    s.soleConnection === "yes" &&
    !GROUND_RING_SIZES.includes(s.ringSize);
  const egcUpsizingExceeded =
    s.mode === "egc" && !ocpdInvalid && egc === null;
  const invalid =
    s.mode === "gec"
      ? parallelInvalid || ringInvalid || !gec
      : ocpdInvalid || !egc;
  const primary =
    s.mode === "gec"
      ? gec
        ? groundingSizeLabel(gec.size)
        : "—"
      : egc
        ? groundingSizeLabel(egc.size)
        : "—";

  return (
    <CalculatorShell
      title={calculatorHeading("grounding-bonding")}
      subtitle="Tables 250.66 and 250.122"
      saveData={
        invalid
          ? undefined
          : {
              calculatorId: "grounding-bonding",
              path: calculatorPath("grounding-bonding"),
              defaultTitle: "Grounding & Bonding",
              summary:
                s.mode === "gec"
                  ? `GEC · ${s.serviceMaterial.toUpperCase()} ${groundingSizeLabel(s.serviceSize)} × ${parallelSets}`
                  : `EGC · ${ocpd} A · ${s.egcMaterial.toUpperCase()}`,
              result: primary,
              state: s,
            }
      }
      result={
        invalid ? (
          <div
            className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-200"
            role="status"
          >
            {s.mode === "gec"
              ? ringInvalid
                ? "A ground ring conductor must be bare copper, 2 AWG or larger."
                : "Enter a whole number of parallel sets (1 or more)."
              : ocpdInvalid
                ? "Enter an overcurrent rating from 1 A through 6000 A."
                : egcUpsizingExceeded
                  ? "The upsized equipment grounding conductor exceeds standard 2000 kcmil single-conductor sizing. Use parallel equipment grounding conductors."
                  : "Enter an overcurrent rating from 1 A through 6000 A."}
          </div>
        ) : (
          <ResultCard
            primary={primary}
            primaryLabel={
              s.mode === "gec"
                ? "Grounding electrode conductor"
                : "Equipment grounding conductor"
            }
            stats={
              s.mode === "gec" && gec
                ? [
                    { label: "Table 250.66", value: groundingSizeLabel(gec.tableSize) },
                    {
                      label: "Cap",
                      value: gec.capApplied ?? "none",
                    },
                  ]
                : egc
                  ? [
                      {
                        label: "Table 250.122",
                        value: groundingSizeLabel(egc.tableSize),
                      },
                      {
                        label: "250.122(B)",
                        value: egc.upsizingApplied ? "upsized" : "not applied",
                      },
                    ]
                  : []
            }
          />
        )
      }
    >
      <Segmented
        label="Calculation"
        value={s.mode}
        onChange={(v) => set("mode", v)}
        options={[
          { value: "gec", label: "GEC 250.66" },
          { value: "egc", label: "EGC 250.122" },
        ]}
      />

      {s.mode === "gec" ? (
        <>
          <Segmented
            label="Service conductor"
            value={s.serviceMaterial}
            onChange={(v) => set("serviceMaterial", v)}
            options={[
              { value: "cu", label: "Copper" },
              { value: "al", label: "Aluminum" },
            ]}
          />
          <FieldGroup>
            <div className="grid grid-cols-2 gap-4">
              <SelectField
                label="Largest ungrounded"
                value={s.serviceSize}
                options={sizeOptions}
                onChange={(v) => set("serviceSize", v)}
              />
              <NumberField
                label="Parallel sets"
                value={s.parallelSets}
                min={1}
                step={1}
                invalid={parallelInvalid}
                error="Enter a whole number of sets (1 or more)."
                onChange={(v) => set("parallelSets", v)}
              />
            </div>
          </FieldGroup>
          <Segmented
            label="GEC material"
            value={s.gecMaterial}
            onChange={(v) => set("gecMaterial", v)}
            options={[
              { value: "cu", label: "Copper" },
              { value: "al", label: "Aluminum" },
            ]}
          />
          <SelectField
            label="Electrode"
            value={s.electrode}
            options={[
              { value: "water-pipe", label: "Metal water pipe" },
              { value: "building-steel", label: "Building steel" },
              { value: "rod-pipe-plate", label: "Rod, pipe, or plate" },
              { value: "concrete-encased", label: "Concrete-encased (Ufer)" },
              { value: "ground-ring", label: "Ground ring" },
              { value: "other", label: "Other / full-size GEC" },
            ]}
            onChange={(v) => set("electrode", v)}
          />
          <Segmented
            label="Sole connection to that electrode"
            value={s.soleConnection}
            onChange={(v) => set("soleConnection", v)}
            options={[
              { value: "yes", label: "Yes" },
              { value: "no", label: "No" },
            ]}
          />
          {s.electrode === "ground-ring" && s.soleConnection === "yes" && (
            <SelectField
              label="Ground ring conductor"
              value={s.ringSize}
              options={ringOptions}
              onChange={(v) => set("ringSize", v)}
            />
          )}
          {s.electrode === "ground-ring" && (
            <p className="text-xs leading-5 text-slate-400">
              NEC 250.52(A)(4) requires a ground ring of bare copper not smaller
              than 2 AWG. 250.64(A) keeps an aluminum grounding electrode
              conductor out of contact with earth.
            </p>
          )}
        </>
      ) : (
        <>
          <NumberField
            label="OCPD rating"
            unit="A"
            value={s.ocpdAmps}
            min={1}
            invalid={ocpdInvalid}
            error="Enter an overcurrent rating from 1 A through 6000 A."
            onChange={(v) => set("ocpdAmps", v)}
          />
          <Segmented
            label="EGC material"
            value={s.egcMaterial}
            onChange={(v) => set("egcMaterial", v)}
            options={[
              { value: "cu", label: "Copper" },
              { value: "al", label: "Aluminum" },
            ]}
          />
          <Segmented
            label="Ungrounded conductor"
            value={s.ungroundedMaterial}
            onChange={(v) => set("ungroundedMaterial", v)}
            options={[
              { value: "cu", label: "Copper" },
              { value: "al", label: "Aluminum" },
            ]}
          />
          <FieldGroup>
            <div className="grid grid-cols-2 gap-4">
              <SelectField
                label="Minimum ungrounded"
                value={s.minimumUngroundedSize}
                options={sizeOptions}
                onChange={(v) => set("minimumUngroundedSize", v)}
              />
              <SelectField
                label="Installed ungrounded"
                value={s.installedUngroundedSize}
                options={sizeOptions}
                onChange={(v) => set("installedUngroundedSize", v)}
              />
            </div>
          </FieldGroup>
        </>
      )}

      {!invalid && (
        <div className="space-y-2 text-xs leading-5 text-slate-400">
          {(s.mode === "gec" ? gec?.notes : egc?.notes)?.map((note) => (
            <p key={note}>{note}</p>
          ))}
          <p>
            Need conductor ampacity first?{" "}
            <Link
              to="/wire-ampacity-calculator"
              className="inline-flex min-h-6 items-center font-semibold text-brand underline-offset-2 hover:underline"
            >
              Wire ampacity calculator
            </Link>
            {" · "}
            <Link
              to="/breaker-sizing-calculator"
              className="inline-flex min-h-6 items-center font-semibold text-brand underline-offset-2 hover:underline"
            >
              Breaker and wire sizing
            </Link>
          </p>
        </div>
      )}
    </CalculatorShell>
  );
}
