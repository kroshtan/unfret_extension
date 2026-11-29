/**
 * Parity with the backend: the TypeScript extractors must produce the same PageFacts as the Python ones for the
 * same HTML. Expectations come from `make parity` (the backend's extractors over test/fixtures/*.html).
 */

import { readFileSync } from "node:fs";
import { join } from "node:path";

import { Ajv } from "ajv";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { extractFacts } from "../src/extract/generic.js";
import schema from "../src/shared/pagefacts.schema.json";

const FIXTURES = join(import.meta.dirname, "fixtures");
const index = JSON.parse(readFileSync(join(FIXTURES, "index.json"), "utf8")) as Record<string, string>;

const ajv = new Ajv({ strict: false, allErrors: true });
ajv.addFormat("date", /^\d{4}-\d{2}-\d{2}$/u);
const validate = ajv.compile(schema);

function load(name: string): { html: string; expected: unknown; url: string } {
  return {
    html: readFileSync(join(FIXTURES, `${name}.html`), "utf8"),
    expected: JSON.parse(readFileSync(join(FIXTURES, `${name}.expected.json`), "utf8")) as unknown,
    url: index[name] ?? "",
  };
}

// "On the platform for 4 months" counts back from today: the same day as scripts/gen_parity.py's PARITY_TODAY.
const PARITY_TODAY = new Date(2026, 10, 15, 12, 0, 0);

describe("parity with the backend's extractors", () => {
  beforeAll(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(PARITY_TODAY);
  });
  afterAll(() => {
    vi.useRealTimers();
  });

  it.each(Object.keys(index))("%s", (name) => {
    const { html, expected, url } = load(name);
    const doc = new DOMParser().parseFromString(html, "text/html");

    const facts = extractFacts(doc, html, url);

    expect(facts).toEqual(expected);
    expect(validate(facts), JSON.stringify(validate.errors)).toBe(true);
  });

  // The facts the scorer and the shopper's reasons read (price and reference price, rating and reviews, seller,
  // brand): named one by one, so a mismatch says which reading differs.
  it.each(Object.keys(index))("%s: the scorer's fields", (name) => {
    const { html, expected, url } = load(name);
    const facts = extractFacts(
      new DOMParser().parseFromString(html, "text/html"),
      html,
      url,
    ) as unknown as Record<string, unknown>;
    const want = expected as Record<string, unknown>;
    const differing = SCORER_FIELDS.filter(
      (field) => JSON.stringify(facts[field]) !== JSON.stringify(want[field]),
    );
    expect(
      differing,
      differing.map((f) => `${f}: ${JSON.stringify(facts[f])} ≠ ${JSON.stringify(want[f])}`).join("; "),
    ).toEqual([]);
  });
});

const SCORER_FIELDS = [
  "platform",
  "title",
  "brand",
  "seller",
  "seller_rating",
  "ships_from",
  "price",
  "list_price",
  "currency",
  "date_first_available",
  "rating",
  "rating_count",
  "rating_histogram",
  "reviews",
  "variations",
  "image_urls",
  "json_ld",
  "seller_profile",
  "listing",
  "payment_methods",
  "payment_offered",
];

// Buyer protection (backend #389): a method is recourse only when the page shows it as offered, in a visible
// payment-methods area or its structured data; mentions count only where the shopper can see them. The fixtures'
// expectations come from the backend; these name what each case is for, so a regenerated expectation that loses it
// fails here too.
describe("payment methods offered, as the backend reads them", () => {
  const read = (name: string): { methods: string[]; offered: string[] } => {
    const { html, url } = load(name);
    const facts = extractFacts(new DOMParser().parseFromString(html, "text/html"), html, url);
    return { methods: facts.payment_methods, offered: facts.payment_offered };
  };

  it("hidden Visa and PayPal text, hidden icons and a hidden payment area count for nothing", () => {
    expect(read("payment-hidden-text")).toEqual({ methods: ["bank_transfer"], offered: [] });
  });

  it("free-text mentions are mentions, not offered methods", () => {
    const { methods, offered } = read("payment-free-text");
    expect(new Set(methods)).toEqual(new Set(["paypal", "visa", "apple_pay", "bank_transfer"]));
    expect(offered).toEqual([]);
  });

  it("visible payment icons are offered (alt, aria-label, title, an SVG's title), not hidden or checkout ones", () => {
    const { offered } = read("payment-icons");
    expect(offered).toEqual(expect.arrayContaining(["visa", "paypal", "mastercard", "google_pay", "sofort"]));
    expect(offered).not.toContain("klarna");
    expect(offered).not.toContain("ideal");
  });

  it("structured data's paymentAccepted and acceptedPaymentMethod are offered", () => {
    expect(read("payment-structured")).toEqual({
      methods: ["bank_transfer"],
      offered: ["paypal", "credit_card", "mastercard", "klarna", "cash"],
    });
  });
});
