/** The optional values topics (Extra topics): stored on the device only, and their facts on the result card. */

import { afterEach, describe, expect, it, vi } from "vitest";

import type { AnalysisResult } from "../src/api/client.js";
import { renderResult, valuesNodes } from "../src/popup/view.js";
import { loadValues, saveValues } from "../src/shared/settings.js";

function stubStorage(): Record<string, unknown> {
  const data: Record<string, unknown> = {};
  vi.stubGlobal("chrome", {
    storage: {
      local: {
        get: (key: string) => Promise.resolve(key in data ? { [key]: data[key] } : {}),
        set: (items: Record<string, unknown>) => {
          Object.assign(data, items);
          return Promise.resolve();
        },
      },
    },
  });
  return data;
}

const RAISED: AnalysisResult = {
  score: 60,
  explanation: "x",
  tier: "deep",
  verdict: {
    band: "concerns",
    label: "Worth a look",
    headline: "x",
    reasons: [],
    positives: [],
    risk: {
      level: 2,
      key: "overpaying",
      label: "Level 2 · Raised for Environment",
      raised_by: ["environment"],
      because: [{ type: "countdown", level: 1, title: "Fake countdown" }],
      explanation:
        "Level 1 because: Fake countdown. Raised to 2 because Environment is on: The EU energy label for this model (Lumo Widgets LW-100) is G on a scale of A–G.",
    },
    values: {
      topics: ["environment", "human_rights"],
      findings: [
        {
          topic: "environment",
          area: "materials",
          type: "materials_stated",
          effect: "note",
          text: "The page states the materials: 100% cotton.",
          source: "The page",
          date: "2026-11-30",
        },
        {
          topic: "environment",
          area: "energy_label",
          type: "energy_label_bottom",
          effect: "raises",
          text: "The EU energy label for this model (Lumo Widgets LW-100) is G on a scale of A–G.",
          source: "EU energy label database (EPREL)",
          source_url: "https://eprel.ec.europa.eu/qr/1234567",
          date: "2025-05-01",
        },
      ],
      not_found: ["Human rights & ethics: no public data found for this product."],
      raised: {
        topic: "environment",
        type: "energy_label_bottom",
        from_level: 1,
        to_level: 2,
        text: "Raised …",
      },
    },
  },
};

describe("Extra topics", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("are off by default, stored only as the known topics, in a fixed order", async () => {
    const data = stubStorage();
    expect(await loadValues()).toEqual([]);
    await saveValues(["human_rights", "environment"]);
    expect(data.values).toEqual(["environment", "human_rights"]);
    data.values = ["environment", "politics"];
    expect(await loadValues()).toEqual(["environment"]);
  });

  it("show each fact with its source and date, the one that raised the level first", () => {
    const root = document.createElement("div");
    renderResult(root, RAISED);
    const section = root.querySelector("section.values");
    expect(section?.querySelector("h2")?.textContent).toBe(
      "Your topics: Environment · Human rights & ethics",
    );
    const items = [...(section?.querySelectorAll("li") ?? [])];
    expect(items.map((li) => li.className)).toEqual(["values-raises", "values-note"]);
    expect(items[0]?.textContent).toContain("is G on a scale of A–G.");
    expect(items[0]?.querySelector(".source")?.textContent).toBe(
      "Source: EU energy label database (EPREL), 2025-05-01",
    );
    expect(section?.textContent).toContain("Human rights & ethics: no public data found for this product.");
    expect(root.querySelector(".headline")?.textContent).toContain("Raised to 2 because Environment is on");
    // Its own label, as the server wrote it, without a second "Risk level 2 of 4".
    expect(root.querySelector(".label")?.textContent).toBe("Level 2 · Raised for Environment");
    expect(root.querySelector(".level")).toBeNull();
    expect(root.textContent).not.toMatch(/scam|fraud|unethical/i);
  });

  it("show nothing when no topic was on", () => {
    expect(valuesNodes(null)).toEqual([]);
    expect(valuesNodes({ topics: [], findings: [] })).toEqual([]);
  });
});

describe("a shared result raised by a topic", () => {
  it("shows the raise and its reason in the preview, before anything goes public", async () => {
    const { renderSharePreview } = await import("../src/popup/view.js");
    const { SHARE_PREVIEW } = await import("./mock-server.js");
    const risk = RAISED.verdict?.risk ?? null;
    const preview = {
      ...SHARE_PREVIEW,
      result: { ...SHARE_PREVIEW.result, verdict: { ...SHARE_PREVIEW.result.verdict, risk } },
    };
    const root = document.createElement("div");
    renderSharePreview(root, preview);
    expect(root.querySelector(".label")?.textContent).toBe("Level 2 · Raised for Environment");
    expect(root.querySelector(".headline")?.textContent).toContain("Raised to 2 because Environment is on");
  });
});
