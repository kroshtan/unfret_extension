import { describe, expect, it } from "vitest";

import { existsSync, readFileSync } from "node:fs";

import type { AnalysisResult, DeepCheck } from "../src/api/client.js";
import { manifest } from "../scripts/manifest.mjs";
import { badgeFor } from "../src/background/badge.js";
import { bandOf } from "../src/shared/bands.js";
import {
  buildChecklist,
  CHECKLIST,
  checklistDone,
  deepHintOf,
  renderResult,
  renderSharePreview,
  riskFindings,
  shownThumbnails,
  updateChecklist,
} from "../src/popup/view.js";
import { SHARE_PREVIEW } from "./mock-server.js";

const JUNK: AnalysisResult = {
  score: 12,
  explanation: "Waarschijnlijk generieke fabrieksspullen.",
  charged: true,
  verdict: {
    band: "junk_or_scam",
    label: "Veel waarschuwingssignalen",
    headline: "Duizenden reviews voor een product van zes weken oud en een titel vol zoekwoorden.",
    reasons: [
      {
        type: "review_velocity",
        title: "Verdacht veel reviews",
        detail: "4.800 beoordelingen voor een product dat pas 6 weken te koop staat.",
        severity: "high",
      },
      {
        type: "word_soup",
        title: "Titel vol zoekwoorden",
        detail: "De titel is een opsomming van zoekwoorden.",
        severity: "medium",
      },
    ],
    positives: [
      {
        type: "sold_by_brand",
        title: "Verkocht door het merk",
        detail: "Wordt verkocht door het merk zelf.",
      },
    ],
    language: "nl",
  },
  assessment: {
    risk_score: 0.88,
    confidence: 0.79,
    model_version: "v1-20261108-C",
    flags: [
      {
        type: "content.title_word_soup",
        evidence: "",
        weight: 1.4,
        label: "Titel vol zoekwoorden",
        kind: "signal",
        severity: "high",
      },
      {
        type: "listing.is_marketplace",
        evidence: "",
        weight: 0.6,
        label: "Aanbod op een marktplaats",
        kind: "context",
        severity: "low",
      },
    ],
  },
};

const RELIABLE: AnalysisResult = {
  score: 95,
  explanation: "Nothing worrying stood out on this page.",
  charged: false,
  verdict: {
    band: "reliable",
    label: "Looks fine",
    headline: "A known brand sold by the brand itself; nothing worrying stood out.",
    reasons: [
      {
        type: "implausible_claims",
        title: "Hard-to-believe claims",
        detail: "“99% fewer bacteria”.",
        severity: "medium",
      },
    ],
    positives: [{ type: "known_brand", title: "Known brand", detail: "“Philips” is an established brand." }],
    language: "en",
  },
};

function rendered(result: AnalysisResult): HTMLElement {
  const root = document.createElement("div");
  renderResult(root, result);
  return root;
}

describe("result view", () => {
  it("shows the server's verdict as it comes (here Dutch), a symbol, and the reasons strongest first", () => {
    const root = rendered(JUNK);
    const verdict = root.querySelector(".verdict");
    expect(verdict?.className).toBe("verdict junk_or_scam");
    expect(root.querySelector(".verdict .label")?.textContent).toBe("Veel waarschuwingssignalen");
    expect(root.querySelector(".verdict .symbol")?.textContent).toBe("✕"); // not colour alone
    expect(root.querySelector(".headline")?.textContent).toContain("Duizenden reviews");
    const headings = [...root.querySelectorAll("h2")].map((h) => h.textContent);
    // The extension's own words are English; the verdict's text isn't translated.
    expect(headings).toEqual(["What we noticed", "What looks good"]); // concerns before positives
    expect([...root.querySelectorAll(".reasons li strong")].map((s) => s.textContent)).toEqual([
      "Verdacht veel reviews",
      "Titel vol zoekwoorden",
    ]);
  });

  it("puts what looks good first for a reliable result", () => {
    const root = rendered(RELIABLE);
    expect([...root.querySelectorAll("h2")].map((h) => h.textContent)).toEqual([
      "What looks good",
      "What we noticed",
    ]);
  });

  it("keeps details behind a disclosure, with server labels and neutral context", () => {
    const root = rendered(JUNK);
    const details = root.querySelector("details");
    expect(details?.querySelector("summary")?.textContent).toBe("Show details");
    expect(details?.textContent).toContain("Model v1-20261108-C · confidence 79%");
    expect(details?.querySelector("li.context")?.textContent).toBe("Aanbod op een marktplaats");
    expect(details?.textContent).not.toMatch(/content\.|listing\.|=\s*\d/u); // no feature names or raw values
  });

  it("explains an unassessable page", () => {
    const root = rendered({ score: -1, explanation: "There's no product on this page", charged: false });
    expect(root.querySelector(".verdict .label")?.textContent).toBe("Not assessed");
    expect(root.querySelector(".headline")?.textContent).toBe("There's no product on this page");
    expect(root.querySelector("details")).toBeNull();
  });

  it("still works with an older server that sends no verdict", () => {
    const root = rendered({ score: 30, explanation: "Several warning signs." });
    expect(bandOf({ score: 30 })).toBe("careful");
    expect(root.querySelector(".verdict .label")?.textContent).toBe("Think twice");
    expect(root.querySelector(".headline")?.textContent).toBe("Several warning signs.");
    // A verdict below "Looks fine" always names a reason, even when the result has none.
    expect([...root.querySelectorAll(".reasons strong")].map((s) => s.textContent)).toEqual([
      "Several small things together",
    ]);
  });

  it("always shows a reason for the middle verdicts, never for a reliable page without one", () => {
    for (const [score, band, label] of [
      [60, "concerns", "Worth a look"],
      [30, "careful", "Think twice"],
    ] as const) {
      const root = rendered({
        score,
        explanation: "",
        verdict: { band, label, headline: "x", reasons: [], positives: [], language: "en" },
      });
      expect(root.querySelector(".verdict .label")?.textContent).toBe(label);
      expect([...root.querySelectorAll(".reasons strong")].map((s) => s.textContent)).toEqual([
        "Several small things together",
      ]);
    }
    const fine = rendered({
      score: 90,
      explanation: "",
      verdict: {
        band: "reliable",
        label: "Looks fine",
        headline: "x",
        reasons: [],
        positives: [],
        language: "en",
      },
    });
    expect(fine.querySelector(".reasons")).toBeNull();
  });

  it("names the four verdicts in the website's words when the server sends none", () => {
    expect(
      [90, 60, 30, 10].map(
        (score) => rendered({ score, explanation: "" }).querySelector(".label")?.textContent,
      ),
    ).toEqual(["Looks fine", "Worth a look", "Think twice", "Serious concerns"]);
  });
});

describe("photo thumbnails", () => {
  const API = "https://unfret.net";
  const PHOTO: AnalysisResult = {
    score: 20,
    explanation: "",
    verdict: {
      band: "junk_or_scam",
      label: "Serious concerns",
      headline: "Serious concerns: photo used elsewhere.",
      reasons: [
        {
          type: "photo_on_other_shops",
          title: "Photo used by other shops",
          detail: "The same photo is on 4 other shops.",
          severity: "medium",
          thumbnails: [
            `${API}/v1/images/1/thumbnail.jpg`,
            "https://evil.example/v1/images/2/thumbnail.jpg",
            `${API}/v1/credits`,
            `${API}/v1/images/3/thumbnail.jpg`,
            "not a url",
          ],
        },
      ],
      positives: [],
    },
  };

  it("shows only thumbnails from the API's own image proxy, at most three", () => {
    expect(shownThumbnails(PHOTO.verdict?.reasons[0]?.thumbnails, API)).toEqual([
      `${API}/v1/images/1/thumbnail.jpg`,
      `${API}/v1/images/3/thumbnail.jpg`,
    ]);
    expect(shownThumbnails(PHOTO.verdict?.reasons[0]?.thumbnails, undefined)).toEqual([]);
    expect(shownThumbnails(undefined, API)).toEqual([]);
  });

  it("renders them under the reason, without a referrer", () => {
    const root = document.createElement("div");
    renderResult(root, PHOTO, API);
    const imgs = [...root.querySelectorAll<HTMLImageElement>(".reasons li .thumbs img")];
    expect(imgs.map((i) => i.getAttribute("src"))).toEqual([
      `${API}/v1/images/1/thumbnail.jpg`,
      `${API}/v1/images/3/thumbnail.jpg`,
    ]);
    expect(imgs.every((i) => i.referrerPolicy === "no-referrer" && i.alt.length > 0)).toBe(true);
  });

  it("renders no images without an API origin", () => {
    const root = document.createElement("div");
    renderResult(root, PHOTO);
    expect(root.querySelector(".thumbs")).toBeNull();
  });
});

describe("result card", () => {
  const API = "https://unfret.net";
  const CARD: AnalysisResult = {
    score: 35,
    explanation: "",
    charged: true,
    verdict: {
      band: "careful",
      label: "Think twice",
      headline: "A brand-new shop, and the same product elsewhere.",
      reasons: [
        {
          type: "new_domain",
          title: "Brand-new web shop",
          detail: "This web shop's address was registered only 23 days ago.",
          severity: "high",
          source: "Domain registry (RDAP)",
        },
        {
          type: "photo_reused",
          title: "Same photo on other shops",
          detail: "The main product photo is the same photo as on 1 other shop (cheap.shop).",
          severity: "medium",
          thumbnails: [`${API}/v1/images/1/thumbnail.jpg`],
          source: "Unfret's image index",
        },
      ],
      positives: [],
      same_product: {
        title: "Looks like the same product, sold elsewhere for $12.99",
        detail:
          "The main photo is the same photo as on cheap.shop. Unfret saw it there for $12.99 on 7 November 2026.",
        where: "cheap.shop",
        domain: "cheap.shop",
        price_text: "$12.99",
        image: `${API}/v1/images/1/thumbnail.jpg`,
        own_image: `${API}/v1/images/2/thumbnail.jpg`,
      },
      next_step: {
        type: "shop_reviews",
        text: "Look for reviews of the shop itself on other sites before you pay.",
      },
      checklist: [
        { key: "who", label: "Who's behind the shop", status: "concern", note: "Brand-new web shop" },
        { key: "reviews", label: "Reviews", status: "not_checked", note: "The page shows no reviews." },
        { key: "tricks", label: "Hidden tricks", status: "checked", note: "" },
      ],
      checks_run: 11,
    },
  };

  it("shows the same product first with both photos, then the findings with their sources", () => {
    const root = document.createElement("div");
    renderResult(root, CARD, API);
    const first = root.querySelector(".headline")?.nextElementSibling;
    expect(first?.className).toBe("same-product");
    expect(first?.querySelector("strong")?.textContent).toBe(
      "Looks like the same product, sold elsewhere for $12.99",
    );
    const photos = [...(first?.querySelectorAll<HTMLImageElement>("img") ?? [])];
    expect(photos.map((i) => i.getAttribute("src"))).toEqual([
      `${API}/v1/images/2/thumbnail.jpg`,
      `${API}/v1/images/1/thumbnail.jpg`,
    ]);
    expect([...(first?.querySelectorAll("figcaption") ?? [])].map((c) => c.textContent)).toEqual([
      "This page",
      "cheap.shop",
    ]);
    expect([...root.querySelectorAll(".reasons .source")].map((s) => s.textContent)).toEqual([
      "Source: Domain registry (RDAP)",
      "Source: Unfret's image index",
    ]);
    expect(root.querySelector(".reasons .thumbs")).toBeNull(); // the photo is shown once, up top
  });

  it("ends with one next step and what was checked, ticked, marked or not checked and why", () => {
    const root = document.createElement("div");
    renderResult(root, CARD, API);
    expect([...root.querySelectorAll("h2")].map((h) => h.textContent)).toEqual([
      "What we noticed",
      "What you can do",
      "What we checked · 11 checks",
    ]);
    expect(root.querySelector(".next-step p")?.textContent).toContain("reviews of the shop itself");
    const items = [...root.querySelectorAll(".checked-list li")];
    expect(items.map((li) => li.className)).toEqual(["concern", "not_checked", "checked"]);
    expect(items[1]?.textContent).toBe("Reviews: not checkedThe page shows no reviews.");
  });

  it("says how many checks found nothing on a clean result", () => {
    const root = document.createElement("div");
    const clean: AnalysisResult = {
      score: 92,
      explanation: "",
      verdict: {
        band: "reliable",
        label: "Looks fine",
        headline: "Nothing worrying.",
        reasons: [],
        positives: [],
        checks_run: 14,
      },
    };
    renderResult(root, clean, API);
    expect(root.querySelector(".clean")?.textContent).toBe("Nothing worrying in 14 checks.");
  });

  it("adds up what was checked: the heading's number is the areas' counts", () => {
    const root = document.createElement("div");
    const counted = structuredClone(CARD);
    if (counted.verdict) {
      counted.verdict.checklist = [
        {
          key: "who",
          label: "Who's behind the shop",
          status: "concern",
          note: "Brand-new web shop",
          checks: 4,
        },
        {
          key: "reviews",
          label: "Reviews",
          status: "not_checked",
          note: "The page shows no reviews.",
          checks: 0,
        },
        { key: "tricks", label: "Hidden tricks", status: "checked", note: "", checks: 3 },
      ];
      counted.verdict.checks_run = 7;
    }
    renderResult(root, counted, API);
    expect([...root.querySelectorAll("h2")].at(-1)?.textContent).toBe("What we checked: 7 checks in 2 areas");
    const items = [...root.querySelectorAll(".checked-list li")].map((li) => li.textContent);
    expect(items).toEqual([
      "Who's behind the shop · 4 checks: something to noteBrand-new web shop",
      "Reviews: not checkedThe page shows no reviews.",
      "Hidden tricks · 3 checks: nothing to note",
    ]);
  });

  it("says, under the headline, when part of the check didn't finish", () => {
    const root = document.createElement("div");
    const text =
      "Part of this check didn't finish (the AI read of the page), so this answer may be milder than it should be.";
    const partial = structuredClone(CARD);
    if (partial.verdict) partial.verdict.incomplete = { steps: ["content"], text };
    renderResult(root, partial, API);
    const next = root.querySelector(".headline")?.nextElementSibling;
    expect(next?.className).toBe("incomplete");
    expect(next?.textContent).toBe(text);
    renderResult(root, CARD, API);
    expect(root.querySelector(".incomplete")).toBeNull();
  });

  it("says that a deep check was free, in the server's words, last", () => {
    const root = document.createElement("div");
    renderResult(
      root,
      { ...CARD, charged: false, free_check: true, charge_note: "Deep checks are free." },
      API,
    );
    expect([...root.querySelectorAll(".charge-note")].map((n) => n.textContent)).toEqual([
      "Deep checks are free.",
    ]);
    const plain = document.createElement("div");
    renderResult(plain, { ...CARD, charged: false }, API);
    expect(plain.querySelector(".charge-note")).toBeNull(); // nothing about money without the server's sentence
    const quick = document.createElement("div");
    renderResult(
      quick,
      { ...CARD, tier: "quick", charged: false, charge_note: "Quick checks are free." },
      API,
    );
    expect(quick.querySelector(".charge-note")?.textContent).toBe(
      "Quick check: Unfret read only this page, by its rules, without looking the shop up elsewhere. " +
        "Quick checks are free.",
    );
  });

  it("leaves the same product out without an API origin or from another origin", () => {
    const root = document.createElement("div");
    renderResult(root, CARD);
    expect(root.querySelector(".same-product")).toBeNull();
    const elsewhere = structuredClone(CARD);
    if (elsewhere.verdict?.same_product)
      elsewhere.verdict.same_product.image = "https://evil.example/v1/images/1/x.jpg";
    renderResult(root, elsewhere, API);
    expect(root.querySelector(".same-product")).toBeNull();
  });

  it("renders an older result (no card fields) as before", () => {
    const root = rendered(JUNK);
    expect(root.querySelector(".same-product, .next-step, .checked-list, .clean")).toBeNull();
  });
});

describe("deep-check suggestion under a quick result", () => {
  const OFFER: DeepCheck = {
    suggested: true,
    reason: "on_the_fence",
    quiet: false,
    adds: [
      { key: "shop_age", area: "who", label: "how old this shop is" },
      { key: "photo_elsewhere", area: "product", label: "whether its product photo appears on other shops" },
    ],
    text: "A deep check also looks at how old this shop is and whether its product photo appears on other shops.",
    cost: "Free deep checks are paused until tomorrow.",
    action: "donate",
    action_label: "Support Unfret",
  };
  const VERDICT: NonNullable<AnalysisResult["verdict"]> = {
    band: "concerns",
    label: "Worth a look",
    headline: "A big discount.",
    reasons: [{ type: "big_discount", title: "Big discount", detail: "70% off.", severity: "medium" }],
    positives: [],
    deep_check: OFFER,
  };
  const QUICK: AnalysisResult = {
    score: 45,
    explanation: "",
    charged: false,
    tier: "quick",
    verdict: VERDICT,
  };

  function withHint(result: AnalysisResult, actions: string[] = []): HTMLElement {
    const root = document.createElement("div");
    renderResult(root, result, undefined, (action) => actions.push(action));
    return root;
  }

  it("shows the server's words once, last, with one real button that runs its action", () => {
    const actions: string[] = [];
    const root = withHint(QUICK, actions);
    const hints = root.querySelectorAll(".deep-hint");
    expect(hints).toHaveLength(1);
    const hint = hints[0] as HTMLElement;
    expect(root.lastElementChild).toBe(hint);
    expect(hint.getAttribute("aria-labelledby")).toBe("deep-hint-text");
    expect(hint.querySelector("#deep-hint-text")?.textContent).toBe(OFFER.text);
    expect(hint.querySelector(".cost")?.textContent).toBe(OFFER.cost);
    const button = hint.querySelector("button");
    expect(button?.type).toBe("button");
    expect(button?.textContent).toBe("Support Unfret");
    button?.click();
    expect(actions).toEqual(["donate"]);
    expect(hint.classList.contains("quiet")).toBe(false);
  });

  it("is quiet for a result that looks fine, and runs a deep check", () => {
    const actions: string[] = [];
    const offer = {
      ...OFFER,
      quiet: true,
      action: "run_deep" as const,
      action_label: null,
      cost: "Deep checks are free.",
    };
    const root = withHint({ ...QUICK, verdict: { ...VERDICT, deep_check: offer } }, actions);
    expect(root.querySelector(".deep-hint.quiet button")?.textContent).toBe("Run a deep check");
    root.querySelector<HTMLButtonElement>(".deep-hint button")?.click();
    expect(actions).toEqual(["run_deep"]);
    expect(deepHintOf({ ...QUICK, verdict: { ...VERDICT, deep_check: offer } })?.quiet).toBe(true);
  });

  it("shows nothing without a suggestion: not suggested, a deep result, an older server, the share preview", () => {
    const none = { ...OFFER, suggested: false, reason: "serious_concerns", text: "" };
    for (const result of [
      { ...QUICK, verdict: { ...VERDICT, deep_check: none } },
      { ...QUICK, tier: "deep" as const },
      { ...QUICK, verdict: { ...VERDICT, deep_check: null } },
    ]) {
      expect(withHint(result).querySelector(".deep-hint")).toBeNull();
    }
    expect(rendered(QUICK).querySelector(".deep-hint")).toBeNull(); // no action to run: nothing to offer
  });

  it("an action this version doesn't know (an older pack offer, or none while paused): the words, no button", () => {
    for (const action of ["get_checks", null] as const) {
      const root = withHint({ ...QUICK, verdict: { ...VERDICT, deep_check: { ...OFFER, action } } });
      expect(root.querySelector(".deep-hint #deep-hint-text")?.textContent).toBe(OFFER.text);
      expect(root.querySelector(".deep-hint button")).toBeNull();
    }
  });
});

describe("progress checklist", () => {
  it("is a fixed list of plain items that tick off, updated in place", () => {
    const list = document.createElement("ul");
    buildChecklist(list);
    expect([...list.children].map((li) => li.textContent)).toEqual([
      "Reviews",
      "Seller",
      "Price",
      "Page code",
      "Company details",
    ]);
    const first = list.children[0];
    updateChecklist(list, checklistDone(["reviews", "listing"], false));
    buildChecklist(list); // no rebuild: screen readers aren't re-read the list
    expect(list.children[0]).toBe(first);
    expect([...list.children].map((li) => li.classList.contains("done"))).toEqual([
      true,
      true,
      false,
      false,
      false,
    ]);
    expect(list.children[0]?.getAttribute("aria-label")).toBe("Reviews: done");
    updateChecklist(list, checklistDone([], true));
    expect(list.querySelectorAll(".done")).toHaveLength(CHECKLIST.length);
  });
});

describe("share preview", () => {
  const API = "https://unfret.net";

  it("shows exactly what becomes public: product, shop, day and the verdict, without a score", () => {
    const root = document.createElement("div");
    renderSharePreview(root, SHARE_PREVIEW, API);
    expect(root.querySelector(".share-title")?.textContent).toBe("NOVAXEL Smart Watch");
    expect(root.querySelector(".share-meta")?.textContent).toBe(
      "amazon.com · https://www.amazon.com/dp/B0WATCH123",
    );
    expect(root.textContent).toContain(
      "Checked by an Unfret user on 10 November 2026; the page may have changed.",
    );
    // The shared page's "warning" band looks like the popup's "Serious concerns".
    expect(root.querySelector(".verdict")?.className).toBe("verdict junk_or_scam");
    expect(root.querySelector(".verdict .symbol")?.textContent).toBe("✕");
    expect(root.querySelector(".verdict .label")?.textContent).toBe("Serious concerns");
    expect([...root.querySelectorAll(".reasons strong")].map((s) => s.textContent)).toEqual([
      "Suspicious number of reviews",
    ]);
    expect(root.querySelector("details li")?.textContent).toBe("Steep discount"); // labels only, no evidence
    expect(root.textContent).not.toMatch(/\b18\b|score/iu);
  });

  it("shows the risk level, as the public page does", () => {
    const root = document.createElement("div");
    const verdict = SHARE_PREVIEW.result.verdict;
    renderSharePreview(
      root,
      {
        ...SHARE_PREVIEW,
        result: {
          ...SHARE_PREVIEW.result,
          verdict: {
            ...verdict,
            risk: {
              level: 4,
              key: "may_not_arrive",
              label: "May not arrive, or may not be safe",
              because: [{ type: "review_count", level: 4, title: "Suspicious number of reviews" }],
              explanation: "Level 4 because: suspicious number of reviews.",
            },
          },
        },
      },
      API,
    );
    expect(root.querySelector(".verdict .label")?.textContent).toBe("May not arrive, or may not be safe");
    expect(root.querySelector(".verdict")?.getAttribute("data-level")).toBe("4");
    expect(root.textContent).toContain("Risk level 4 of 4");
    expect(root.textContent).not.toContain("Serious concerns");
  });
});

describe("English only", () => {
  it("ships no translations: no _locales, and the manifest's text is plain English", () => {
    expect(existsSync("src/_locales")).toBe(false);
    const m = manifest("chrome", { version: "0.9.0", description: "Spot junk." });
    expect(m).not.toHaveProperty("default_locale");
    expect(m.description).toBe("Spot junk.");
    for (const page of ["src/popup/popup.html", "src/options/options.html"]) {
      const html = readFileSync(page, "utf8");
      expect(html, page).not.toMatch(/data-i18n|__MSG_/u);
      expect(html, page).toContain('<html lang="en">');
    }
  });
});

describe("the risk level", () => {
  const RISK_RESULT: AnalysisResult = {
    score: 22,
    explanation: "",
    charged: false,
    tier: "deep",
    verdict: {
      band: "concerns", // deprecated: the level is what shows, whatever the band says
      label: "Worth a look",
      headline: "The band's headline.",
      reasons: [
        {
          type: "hidden_ai_text",
          title: "Hidden text to fool checks",
          detail: "The page hides text aimed at AI tools.",
          severity: "high",
          level: 4,
          source: "The page's code",
        },
        {
          type: "timer_resets",
          title: "Fake countdown",
          detail: "This countdown restarts when you reload the page.",
          severity: "high",
          level: 1,
          source: "The page",
        },
      ],
      positives: [
        { type: "protected_payment", title: "Card payment", detail: "You can get your money back." },
      ],
      risk: {
        level: 4,
        key: "wont_arrive",
        label: "May not arrive, or may not be safe",
        because: [
          { type: "hidden_ai_text", level: 4, title: "Hidden text to fool checks" },
          { type: "origin_doubt", level: 3, title: "'Made in USA' doubtful", source: "The product's labels" },
          { type: "generic_brand", level: 2, title: "Unknown brand" },
          { type: "dropshipping_tools", level: 2, title: "Dropshipping" },
          { type: "supplier_links", level: 2, title: "Supplier traces" },
          { type: "returns_abroad", level: 2, title: "Returns go abroad" },
          { type: "timer_resets", level: 1, title: "Fake countdown" },
        ],
        combined: null,
        modifier: {
          direction: "raised",
          type: "irreversible_payment_only",
          text: "Raised: only payments you can't get back.",
        },
        explanation: "Level 4 because: Hidden text to fool checks + 'Made in USA' doubtful + Unknown brand.",
        source: "band",
      },
    },
  };

  it("shows no score, band or scorer details next to a level", () => {
    const root = document.createElement("div");
    const withScorer: AnalysisResult = {
      ...RISK_RESULT,
      assessment: { risk_score: 0.78, confidence: 0.9, model_version: "v1-test", flags: [] },
    };
    renderResult(root, withScorer);
    expect(root.querySelector("details.details")).toBeNull();
    const text = root.textContent;
    expect(text).not.toMatch(/confidence|\b22\b|Worth a look|The band's headline/u);
  });

  it("shows the level in words, its explanation and every finding behind it, worst first, with sources", () => {
    const root = document.createElement("div");
    renderResult(root, RISK_RESULT);
    const head = root.querySelector(".verdict");
    expect(head?.className).toBe("verdict junk_or_scam");
    expect(head?.getAttribute("data-level")).toBe("4");
    expect(root.querySelector(".verdict .label")?.textContent).toBe("May not arrive, or may not be safe");
    expect(root.querySelector(".verdict .level")?.textContent).toBe("Risk level 4 of 4");
    expect(root.querySelector(".headline")?.textContent).toBe(
      "Level 4 because: Hidden text to fool checks + 'Made in USA' doubtful + Unknown brand.",
    );
    expect(root.textContent).not.toContain("The band's headline.");
    expect(root.textContent).not.toContain("Worth a look");
    expect([...root.querySelectorAll(".risk-step")].map((n) => n.textContent)).toEqual([
      "Raised: only payments you can't get back.",
    ]);
    const shown = [...root.querySelectorAll("ul.reasons:not(.more-reasons ul) > li")];
    expect(shown.map((li) => li.querySelector("strong")?.textContent)).toEqual([
      "Hidden text to fool checks Level 4",
      "'Made in USA' doubtful Level 3",
      "Unknown brand Level 2",
      "Dropshipping Level 2",
      "Supplier traces Level 2",
      "Returns go abroad Level 2",
    ]);
    expect(shown[0]?.querySelector(".source")?.textContent).toBe("Source: The page's code");
    // Every finding behind the level has its source, not only the card's reasons (an older server: none sent).
    expect(shown[1]?.querySelector(".source")?.textContent).toBe("Source: The product's labels");
    expect(shown[2]?.querySelector(".source")).toBeNull();
    expect(shown[0]?.querySelector(".detail")?.textContent).toBe("The page hides text aimed at AI tools.");
    // The rest folds away, still worst first.
    const more = root.querySelector("details.more-reasons");
    expect(more?.querySelector("summary")?.textContent).toBe("Show 1 more");
    expect(more?.querySelector("li strong")?.textContent).toBe("Fake countdown Level 1");
    expect(more?.querySelector("li .source")?.textContent).toBe("Source: The page");
    expect([...root.querySelectorAll("h2")].map((h) => h.textContent)).toEqual(["Why", "What looks good"]);
  });

  it("a level with nothing to name (no explanation): the headline, never an empty line", () => {
    // Backend 0.16.2 drops the vague "Level 1 because: small signs" and sends no explanation when nothing can be named.
    const root = document.createElement("div");
    const bare = structuredClone(RISK_RESULT);
    if (!bare.verdict?.risk) throw new Error("no risk");
    bare.verdict.headline = "A brand and seller we don't know.";
    bare.verdict.risk = {
      level: 1,
      key: "manipulation",
      label: "Pressure and tricks",
      because: [],
      explanation: "",
    };
    renderResult(root, bare);
    expect(root.querySelector(".headline")?.textContent).toBe("A brand and seller we don't know.");
  });

  it("level 0: no concerns found, what looks good first, no level line", () => {
    const root = document.createElement("div");
    const none = structuredClone(RISK_RESULT);
    if (!none.verdict?.risk) throw new Error("no risk");
    none.verdict.reasons = [];
    none.verdict.risk = {
      level: 0,
      key: "none",
      label: "No concerns found",
      because: [],
      explanation: "No concerns found.",
    };
    renderResult(root, none);
    expect(root.querySelector(".verdict")?.className).toBe("verdict reliable");
    expect(root.querySelector(".verdict .level")).toBeNull();
    expect([...root.querySelectorAll("h2")].map((h) => h.textContent)).toEqual(["What looks good"]);
  });

  it("colours the badge by the level, never by the deprecated band", () => {
    const at = (level: number): ReturnType<typeof badgeFor> => {
      const result = structuredClone(RISK_RESULT);
      if (result.verdict?.risk) result.verdict.risk.level = level;
      return badgeFor({ status: "done", findings: [], result });
    };
    expect([0, 1, 2, 3, 4].map((l) => at(l)?.text)).toEqual(["✓", "!", "!", "⚠", "✕"]);
    expect([0, 1, 2, 3, 4].map((l) => at(l)?.color)).toEqual([
      "#1e7d32",
      "#b26a00",
      "#b26a00",
      "#c62828",
      "#c62828",
    ]);
  });

  it("an older server without a level: the band, as before", () => {
    const old = structuredClone(RISK_RESULT);
    if (old.verdict) delete old.verdict.risk;
    const root = document.createElement("div");
    renderResult(root, old);
    expect(root.querySelector(".verdict .label")?.textContent).toBe("Worth a look");
    expect(root.querySelector(".headline")?.textContent).toBe("The band's headline.");
    expect(riskFindings).toBeTypeOf("function");
  });

  it("never calls a shop a scam in the extension's own words", () => {
    for (const file of [
      "src/popup/popup.html",
      "src/popup/view.ts",
      "src/popup/popup.ts",
      "src/shared/text.ts",
    ]) {
      expect(readFileSync(file, "utf8"), file).not.toMatch(/\bscam\b/iu);
    }
  });
});
