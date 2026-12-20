/**
 * The turned-on add-ons (Environment, Ethics, Data) under a result, as the website shows them (check-render.js
 * addonsOf/addonsNodes): the consumer protection level before them, each add-on's own level (or "Not enough data"),
 * then each one's facts with their source and date. Pure DOM, tested in jsdom.
 */

export interface AddOnLine {
  name: string;
  level: number | null;
  label: string;
}

export interface AddOnsView {
  protection: AddOnLine | null;
  results: (AddOnLine & {
    explanation: string;
    findings: { text: string; kind: "concern" | "positive" | "note"; source: string }[];
  })[];
}

const level = (value: unknown): number | null =>
  typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= 4 ? value : null;
const text = (value: unknown): string => (typeof value === "string" ? value : "");
const record = (value: unknown): Record<string, unknown> =>
  typeof value === "object" && value !== null ? (value as Record<string, unknown>) : {};
const items = (value: unknown): Record<string, unknown>[] => (Array.isArray(value) ? value.map(record) : []);

/**
 * What to show of a verdict's add-ons, or null when none was on (or an older server's result). Read defensively: the
 * server's answer is shown as it comes, and a field it leaves out shows as empty.
 */
export function addonsOf(verdict: { addons?: unknown } | undefined): AddOnsView | null {
  const shown = record(verdict?.addons);
  const results = items(shown.results);
  if (results.length === 0) return null;
  const protection = record(shown.protection);
  const protectionLevel = level(protection.level);
  return {
    protection:
      protectionLevel === null
        ? null
        : { name: "Consumer protection", level: protectionLevel, label: text(protection.label) },
    results: results.map((r) => ({
      name: text(r.name) || text(r.addon),
      level: level(r.level),
      label: text(r.label),
      explanation: text(r.explanation),
      findings: items(r.findings)
        .filter((f) => text(f.text))
        .map((f) => ({
          text: text(f.text),
          kind: f.effect === "concern" || f.effect === "positive" ? f.effect : "note",
          source: [text(f.source), text(f.date) ? `found on ${text(f.date)}` : ""].filter(Boolean).join(", "),
        })),
    })),
  };
}

function element<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function levelLine(line: AddOnLine): HTMLLIElement {
  const li = element("li", line.level === null ? "none" : `l${String(line.level)}`);
  const num = element("span", "addon-level", line.level === null ? "–" : String(line.level));
  num.setAttribute("aria-hidden", "true");
  li.append(num, element("span", undefined, `${line.name}: ${line.label}`));
  if (line.level !== null) li.append(element("span", "visually-hidden", ` (level ${String(line.level)})`));
  return li;
}

/** The add-ons' section: the levels, then each add-on's facts behind a disclosure. */
export function addonsNode(view: AddOnsView): HTMLElement {
  const section = element("section", "addons");
  section.append(element("h2", undefined, "Add-ons"));
  const levels = element("ul", "addon-levels");
  if (view.protection) levels.append(levelLine(view.protection));
  for (const r of view.results) levels.append(levelLine(r));
  section.append(levels);
  for (const r of view.results) {
    if (r.findings.length === 0) {
      if (r.explanation) section.append(element("p", "addon-detail", `${r.name}: ${r.explanation}`));
      continue;
    }
    const more = element("details", "addon");
    more.append(element("summary", undefined, `${r.name}: what we found`));
    const facts = element("ul", "addon-facts");
    for (const f of r.findings) {
      const li = element("li", f.kind);
      li.append(element("span", undefined, f.text));
      if (f.source) li.append(element("span", "source", f.source));
      facts.append(li);
    }
    more.append(facts);
    section.append(more);
  }
  return section;
}
