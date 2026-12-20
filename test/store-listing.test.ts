// @vitest-environment node
// The listing text for addons.mozilla.org: the texts from store/, the privacy page as text, and only changed
// fields sent. No request leaves the test: fetch is a fake.
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import {
  HOMEPAGE,
  listingChanges,
  listingTexts,
  privacyText,
  section,
  SUMMARY_MAX,
  updateListing,
} from "../scripts/store-listing.mjs";
import { httpClient } from "../scripts/store-publish.mjs";

const store = join(import.meta.dirname, "..", "store");
const texts = listingTexts({
  listing: readFileSync(join(store, "listing.en.md"), "utf8"),
  amo: readFileSync(join(store, "AMO.md"), "utf8"),
});

const PRIVACY_HTML = `<html><body><header>menu</header><main>
  <h1>Privacy</h1>
  <p><em>Last updated: today.</em> Questions:
    <a href="mailto:a@b">a@b</a> &amp; more.</p>
  <h2>What we keep</h2>
  <ul><li>Not the <strong>pages</strong> you check.</li>
  <li>Price history.</li></ul>
</main><footer>links</footer></body></html>`;

describe("the listing texts", () => {
  it("come from store/listing.en.md and store/AMO.md", () => {
    expect(texts.name).toBe("Unfret");
    expect(texts.summary.length).toBeLessThanOrEqual(SUMMARY_MAX);
    expect(texts.description).toMatch(/^Is it safe to buy this/);
    expect(texts.description).toMatch(/Website: https:\/\/unfret\.net$/);
    expect(texts.description).not.toContain("## ");
  });

  it("never call a shop a scam, fake or fraud", () => {
    for (const text of [texts.summary, texts.description]) {
      expect(text).not.toMatch(/scam|fake|fraud/i);
    }
  });

  it("refuses a missing section", () => {
    expect(() => section("## Name\n\nUnfret\n", "Description")).toThrow(/Description/);
  });
});

describe("privacyText", () => {
  it("keeps the main text as blocks, list items as bullets", () => {
    expect(privacyText(PRIVACY_HTML, "https://x/privacy")).toBe(
      [
        "The current version is at https://x/privacy.",
        "Privacy",
        "Last updated: today. Questions: a@b & more.",
        "What we keep",
        "• Not the pages you check.\n• Price history.",
      ].join("\n\n"),
    );
  });

  it("refuses a page without main", () => {
    expect(() => privacyText("<p>hi</p>")).toThrow(/<main>/);
  });
});

describe("listingChanges", () => {
  const privacy = privacyText(PRIVACY_HTML);
  it("sends only what differs", () => {
    const addon = {
      name: { "en-US": "Unfret" },
      summary: { "en-US": "old" },
      description: { "en-US": `${texts.description}\n` },
      homepage: null,
      support_email: { "en-US": "hello@unfret.net" },
    };
    const { addonPatch, policyPatch } = listingChanges({
      addon,
      policy: { privacy_policy: { "en-US": privacy } },
      texts,
      privacy,
    });
    expect(addonPatch).toEqual({ summary: { "en-US": texts.summary }, homepage: { "en-US": HOMEPAGE } });
    expect(policyPatch).toEqual({});
  });

  it("reads v5 URL fields", () => {
    const { addonPatch } = listingChanges({
      addon: { homepage: { url: { "en-US": HOMEPAGE }, outgoing: { "en-US": "x" } } },
      policy: null,
      texts,
      privacy,
    });
    expect(addonPatch).not.toHaveProperty("homepage");
  });
});

describe("updateListing", () => {
  function fakeFetch(listing: Record<string, unknown>) {
    const calls: { url: string; method: string; body: unknown }[] = [];
    const fetchFn = (input: string, init?: RequestInit) => {
      const url = input;
      const method = init?.method ?? "GET";
      calls.push({ url, method, body: init?.body });
      if (method === "PATCH") return Promise.resolve(new Response("{}", { status: 200 }));
      if (url.includes("/eula_policy/")) {
        return Promise.resolve(new Response(JSON.stringify({ privacy_policy: null }), { status: 200 }));
      }
      if (url.includes("/addon/"))
        return Promise.resolve(new Response(JSON.stringify(listing), { status: 200 }));
      return Promise.resolve(new Response(PRIVACY_HTML, { status: 200 }));
    };
    return { calls, fetchFn: fetchFn as unknown as typeof fetch };
  }

  it("dry run: reads, sends nothing", async () => {
    const { calls, fetchFn } = fakeFetch({});
    const lines: string[] = [];
    const http = httpClient({ fetch: fetchFn, dryRun: true, log: (l) => lines.push(l) });
    const result = await updateListing({
      http,
      fetch: fetchFn,
      texts,
      dryRun: true,
      credentials: { issuer: "", secret: "" },
      log: () => undefined,
    });
    expect(calls.every((c) => c.method === "GET")).toBe(true);
    expect(lines.filter((l) => l.startsWith("[dry run] PATCH"))).toHaveLength(2);
    expect(result).toMatch(
      /would update name, summary, description, homepage, support_email, privacy_policy/,
    );
  });

  it("real run: PATCHes JSON with a JWT", async () => {
    const { calls, fetchFn } = fakeFetch({});
    const http = httpClient({ fetch: fetchFn, log: () => undefined });
    await updateListing({
      http,
      fetch: fetchFn,
      texts,
      credentials: { issuer: "user:1", secret: "s3cret" },
      log: () => undefined,
    });
    const patches = calls.filter((c) => c.method === "PATCH");
    expect(patches.map((c) => c.url)).toEqual([
      "https://addons.mozilla.org/api/v5/addons/addon/unfret/",
      "https://addons.mozilla.org/api/v5/addons/addon/unfret/eula_policy/",
    ]);
    const body = JSON.parse(String(patches[0]?.body)) as Record<string, Record<string, string>>;
    expect(body.summary?.["en-US"]).toBe(texts.summary);
  });

  it("nothing to change sends nothing", async () => {
    const privacy = privacyText(PRIVACY_HTML);
    const listing = {
      name: { "en-US": texts.name },
      summary: { "en-US": texts.summary },
      description: { "en-US": texts.description },
      homepage: { url: { "en-US": HOMEPAGE } },
      support_email: { "en-US": "hello@unfret.net" },
    };
    const { calls, fetchFn: base } = fakeFetch(listing);
    const fetchFn = ((input: string, init?: RequestInit) =>
      input.includes("/eula_policy/")
        ? Promise.resolve(
            new Response(JSON.stringify({ privacy_policy: { "en-US": privacy } }), { status: 200 }),
          )
        : base(input, init)) as unknown as typeof fetch;
    const http = httpClient({ fetch: fetchFn, log: () => undefined });
    const result = await updateListing({
      http,
      fetch: fetchFn,
      texts,
      credentials: { issuer: "u", secret: "s" },
      log: () => undefined,
    });
    expect(result).toMatch(/nothing sent/);
    expect(calls.some((c) => c.method === "PATCH")).toBe(false);
  });
});
