import { lazy, type ComponentType } from "react";
import type { CalculatorReference as CalculatorReferenceData } from "../content/references/shared";

function ReferenceBody({ reference }: { reference: CalculatorReferenceData }) {
  return (
    <div className="calculator-reference">
      {reference.sections.map((section) => (
        <section
          key={section.heading}
          id={section.id}
          className="mt-8"
        >
          <h3 className="mb-2 text-lg font-bold">{section.heading}</h3>
          {section.paragraphs.map((paragraph) => (
            <p key={paragraph} className="mt-2 leading-relaxed text-slate-300">
              {paragraph}
            </p>
          ))}
          {section.bullets && (
            <ul className="mt-3 list-disc space-y-2 pl-5 text-slate-300">
              {section.bullets.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          )}
          {section.tables?.map((table) => (
            <div
              key={table.caption}
              className={
                table.fillChart
                  ? "ref-table-wrap ref-fill-chart mt-4"
                  : "ref-table-wrap mt-4"
              }
            >
              <table>
                <caption className="mb-2 text-left text-sm font-semibold text-slate-200">
                  {table.caption}
                </caption>
                <thead>
                  <tr>
                    {table.headers.map((header) => (
                      <th key={header} scope="col">
                        {header}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {table.rows.map((row) => (
                    <tr key={row.join("|")}>
                      {row.map((cell, index) => (
                        <td key={`${table.headers[index]}-${cell}`}>{cell}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
        </section>
      ))}
    </div>
  );
}

function referenceView(
  load: () => Promise<{ reference: CalculatorReferenceData }>,
): ComponentType {
  return lazy(() =>
    load().then((mod) => ({
      default: function LoadedReference() {
        return <ReferenceBody reference={mod.reference} />;
      },
    })),
  );
}

const REFERENCE_VIEWS: Record<string, ComponentType> = {
  "voltage-drop": referenceView(() => import("../content/references/voltage-drop")),
  "conduit-fill": referenceView(() => import("../content/references/conduit-fill")),
  bending: referenceView(() => import("../content/references/bending")),
  "box-fill": referenceView(() => import("../content/references/box-fill")),
  ampacity: referenceView(() => import("../content/references/ampacity")),
  "grounding-bonding": referenceView(
    () => import("../content/references/grounding-bonding"),
  ),
  "breaker-sizing": referenceView(
    () => import("../content/references/breaker-sizing"),
  ),
};

/**
 * NEC reference tables and worked examples shown under a calculator.
 * The same sections are prerendered as plain HTML for crawlers.
 * Each slug loads only its own tables so a calculator page does not
 * download the other calculators' reference data.
 */
export function CalculatorReference({ slug }: { slug: string }) {
  const View = REFERENCE_VIEWS[slug];
  if (!View) return null;
  return <View />;
}
