// @vitest-environment jsdom
/**
 * The add-ons (Environment, Ethics, Data): the switches kept in storage.local only (off by default), and their levels
 * and facts under a result, as the website shows them.
 */

import { afterEach, describe, expect, it, vi } from "vitest";

import { addonsNode, addonsOf } from "../src/popup/addons.js";
import { loadAddons, saveAddons, validAddons } from "../src/shared/settings.js";

const VERDICT = {
  addons: {
    requested: ["environment", "ethics"],
    protection: { level: 1, label: "Pressure and tricks" },
    results: [
      {
        addon: "environment",
        name: "Environment",
        level: 2,
        label: "Costs the planet more than it lets on",
        explanation: "The EU energy label for this model is in its two worst classes.",
        findings: [
          {
            addon: "environment",
            type: "energy_label_bottom",
            effect: "concern",
            level: 2,
            text: "The EU energy label for this model is G.",
            source: "EU energy label database (EPREL)",
            date: "2026-12-20",
          },
          { addon: "environment", type: "x", effect: "positive", text: "", source: "The page" },
        ],
      },
      {
        addon: "ethics",
        name: "Ethics",
        level: null,
        label: "Not enough data",
        explanation: "The page names no company by its legal name.",
        findings: [],
      },
    ],
    raised_by: ["environment"],
  },
};

describe("add-ons: the switches", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  function stubStorage(kept: Record<string, unknown>): void {
    vi.stubGlobal("chrome", {
      storage: {
        local: {
          get: (key: string) => Promise.resolve(key in kept ? { [key]: kept[key] } : {}),
          set: (items: Record<string, unknown>) => {
            Object.assign(kept, items);
            return Promise.resolve();
          },
          remove: (key: string) => {
            // eslint-disable-next-line @typescript-eslint/no-dynamic-delete
            delete kept[key];
            return Promise.resolve();
          },
        },
      },
    });
  }

  it("are off by default, keep only known names in order, and keep nothing when all are off", async () => {
    const kept: Record<string, unknown> = {};
    stubStorage(kept);
    expect(await loadAddons()).toEqual([]);
    expect(await saveAddons(["data", "nope", "environment"])).toEqual(["environment", "data"]);
    expect(kept).toEqual({ addons: ["environment", "data"] });
    expect(await loadAddons()).toEqual(["environment", "data"]);
    expect(await saveAddons([])).toEqual([]);
    expect(kept).toEqual({});
    expect(validAddons("ethics")).toEqual([]);
  });

  it("are off when storage isn't available", async () => {
    vi.stubGlobal("chrome", {
      storage: { local: { get: () => Promise.reject(new Error("no storage")) } },
    });
    expect(await loadAddons()).toEqual([]);
  });
});

describe("add-ons: under the result", () => {
  it("shows the consumer protection level, each add-on's level and its dated facts", () => {
    const view = addonsOf(VERDICT);
    expect(view?.protection).toEqual({ name: "Consumer protection", level: 1, label: "Pressure and tricks" });
    expect(view?.results.map((r) => [r.name, r.level, r.label])).toEqual([
      ["Environment", 2, "Costs the planet more than it lets on"],
      ["Ethics", null, "Not enough data"],
    ]);
    expect(view?.results[0]?.findings).toEqual([
      {
        text: "The EU energy label for this model is G.",
        kind: "concern",
        source: "EU energy label database (EPREL), found on 2026-12-20",
      },
    ]);
    const node = addonsNode(view ?? { protection: null, results: [] });
    const lines = [...node.querySelectorAll(".addon-levels li")].map((li) => li.textContent);
    expect(lines).toEqual([
      "1Consumer protection: Pressure and tricks (level 1)",
      "2Environment: Costs the planet more than it lets on (level 2)",
      "–Ethics: Not enough data",
    ]);
    expect(node.querySelector("details.addon summary")?.textContent).toBe("Environment: what we found");
    expect(node.querySelector(".addon-detail")?.textContent).toBe(
      "Ethics: The page names no company by its legal name.",
    );
  });

  it("shows nothing without add-ons or for an older server's result", () => {
    expect(addonsOf(undefined)).toBeNull();
    expect(addonsOf({})).toBeNull();
    expect(addonsOf({ addons: null })).toBeNull();
    expect(addonsOf({ addons: { results: [] } })).toBeNull();
    expect(addonsOf({ addons: { results: "x" } })).toBeNull();
  });
});
