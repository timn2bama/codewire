import { calculatorReference } from "../content/calculatorReferences";

/**
 * NEC reference tables and worked examples shown under a calculator.
 * The same sections are prerendered as plain HTML for crawlers.
 */
export function CalculatorReference({ slug }: { slug: string }) {
  const reference = calculatorReference(slug);
  if (!reference) return null;

  return (
    <div className="calculator-reference">
      {reference.sections.map((section) => (
        <section key={section.heading} className="mt-8">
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
            <div key={table.caption} className="ref-table-wrap mt-4">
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
