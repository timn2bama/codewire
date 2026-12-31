/**
 * Crawlable NEC reference blocks for the calculator pages.
 *
 * Each calculator lives in its own module so a page downloads only the tables
 * it shows. Prerender and tests still import this barrel.
 */
import { reference as voltageDrop } from "./references/voltage-drop";
import { reference as conduitFill } from "./references/conduit-fill";
import { reference as bending } from "./references/bending";
import { reference as boxFill } from "./references/box-fill";
import { reference as ampacity } from "./references/ampacity";
import { reference as grounding } from "./references/grounding-bonding";
import { reference as breakerSizing } from "./references/breaker-sizing";
import type { CalculatorReference, ReferenceTable } from "./references/shared";

export type { CalculatorReference, ReferenceSection, ReferenceTable } from "./references/shared";

const REFERENCES: CalculatorReference[] = [
  voltageDrop,
  conduitFill,
  bending,
  boxFill,
  ampacity,
  grounding,
  breakerSizing,
];

export function calculatorReference(slug: string): CalculatorReference | undefined {
  return REFERENCES.find((entry) => entry.slug === slug);
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function renderTable(table: ReferenceTable): string {
  const head = table.headers
    .map((header) => `<th scope="col">${escapeHtml(header)}</th>`)
    .join("");
  const body = table.rows
    .map(
      (row) =>
        `<tr>${row.map((cell) => `<td>${escapeHtml(cell)}</td>`).join("")}</tr>`,
    )
    .join("");
  const wrapClass = table.fillChart
    ? "ref-table-wrap ref-fill-chart"
    : "ref-table-wrap";
  return `<div class="${wrapClass}"><table><caption>${escapeHtml(table.caption)}</caption><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></div>`;
}

/** Semantic HTML for crawlers. React renders the same sections as components. */
export function renderCalculatorReferenceHtml(slug: string): string {
  const reference = calculatorReference(slug);
  if (!reference) return "";
  return reference.sections
    .map((section) => {
      const paragraphs = section.paragraphs
        .map((paragraph) => `<p>${escapeHtml(paragraph)}</p>`)
        .join("");
      const bullets = section.bullets
        ? `<ul>${section.bullets.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>`
        : "";
      const tables = (section.tables ?? []).map(renderTable).join("");
      const idAttr = section.id ? ` id="${escapeHtml(section.id)}"` : "";
      return `<section${idAttr}><h3>${escapeHtml(section.heading)}</h3>${paragraphs}${bullets}${tables}</section>`;
    })
    .join("");
}

function skipUntilTagClose(html: string, from: number, tag: string): number {
  const lower = html.toLowerCase();
  const close = `</${tag}`;
  const closeAt = lower.indexOf(close, from);
  if (closeAt === -1) return html.length;
  const end = html.indexOf(">", closeAt + close.length);
  return end === -1 ? html.length : end + 1;
}

export function visibleWordCount(html: string): number {
  let text = "";
  let index = 0;
  while (index < html.length) {
    if (html[index] !== "<") {
      text += html[index];
      index += 1;
      continue;
    }
    const tagEnd = html.indexOf(">", index + 1);
    if (tagEnd === -1) break;
    const rawTag = html.slice(index + 1, tagEnd).trim().toLowerCase();
    const tagName = rawTag.split(/\s/, 1)[0]?.replace(/\/$/, "") ?? "";
    if (tagName === "script" || tagName === "style") {
      index = skipUntilTagClose(html, tagEnd + 1, tagName);
    } else {
      index = tagEnd + 1;
    }
    text += " ";
  }
  const words = text
    .replace(/&[a-z]+;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!words) return 0;
  return words.split(" ").length;
}
