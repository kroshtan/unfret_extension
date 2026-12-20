/**
 * The background's analysis per tab: a check of a page the tab has left shows nothing, a new check of the new page
 * starts at once, closing the tab stops the proof of work, and a page the browser won't let it read says so.
 */

import { beforeAll, describe, expect, it, vi } from "vitest";

import { ANALYSIS_PORT, type BackgroundUpdate, type TabState } from "../src/shared/messages.js";
import { PowAborted } from "../src/shared/pow.js";
import { UNREADABLE } from "../src/shared/text.js";

vi.mock("../src/shared/settings.js", () => ({
  loadSettings: () => Promise.resolve({ apiBase: "https://unfret.test" }),
  consentGiven: () => Promise.resolve(true),
  forgetOldAccount: () => Promise.resolve(),
  loadAddons: () => Promise.resolve(["ethics"]),
}));
vi.mock("../src/background/icon-hint.js", () => ({ registerMarketplaceHint: () => Promise.resolve() }));

const extract = vi.hoisted(() => ({ fail: new Set<number>() }));
vi.mock("../src/background/inject.js", () => ({
  extractFromTab: (tabId: number) =>
    extract.fail.has(tabId)
      ? Promise.reject(new Error("Cannot access contents of the page."))
      : Promise.resolve({
          facts: { url: `https://shop.example/tab-${String(tabId)}` },
          text: "A product.",
        }),
}));

/** Every proof of work the background starts: its options (the signal) and how it ended. */
const solves = vi.hoisted(() => [] as { signal?: AbortSignal; done: Promise<unknown> }[]);
vi.mock("../src/shared/pow.js", async (original) => {
  const pow = await original<typeof import("../src/shared/pow.js")>();
  return {
    ...pow,
    solve: (
      challenge: string,
      bits: number,
      options: { signal?: AbortSignal; onSlice?: () => void } = {},
    ) => {
      const done = pow.solve(challenge, bits, options);
      solves.push({
        ...(options.signal ? { signal: options.signal } : {}),
        done: done.catch((e: unknown) => e),
      });
      return done;
    },
  };
});

type Listener = (...args: never[]) => void;
const listeners: Record<string, Listener[]> = {};
const on = (name: string) => ({
  addListener: (fn: Listener) => {
    (listeners[name] ??= []).push(fn);
  },
});
const fire = (name: string, ...args: unknown[]): void => {
  for (const fn of listeners[name] ?? []) (fn as (...a: unknown[]) => void)(...args);
};

const badges: { tabId: number; text: string }[] = [];
let platformCalls = 0;

/** Streams that wait to be answered: the test decides when a check's result arrives. */
const streams: { body: unknown; signal?: AbortSignal; answer: (score: number) => void }[] = [];

function sse(score: number): Response {
  const result = { score, explanation: `score ${String(score)}`, tier: "quick" };
  return new Response(`event: result\ndata: ${JSON.stringify(result)}\n\n`, {
    headers: { "Content-Type": "text/event-stream" },
  });
}

const fetchMock = vi.fn((input: string, init?: RequestInit): Promise<Response> => {
  if (input.endsWith("/v1/analyze/challenge")) {
    // Far more work than the test waits for: only an abort ends it.
    return Promise.resolve(Response.json({ challenge: "c", bits: 60, expires_at: 0, paused: false }));
  }
  if (input.endsWith("/v1/analyze/stream")) {
    // Ignores the abort on purpose: whatever the network does, a stale result must not be shown.
    return new Promise((resolve) => {
      streams.push({
        body: JSON.parse(init?.body as string) as unknown,
        ...(init?.signal ? { signal: init.signal } : {}),
        answer: (score) => {
          resolve(sse(score));
        },
      });
    });
  }
  return Promise.reject(new Error(`unexpected ${input}`));
});

/** What the popup's port received for a tab, in order. */
function connect(): { states: (tabId: number) => TabState[]; send: (message: object) => void } {
  const received: BackgroundUpdate[] = [];
  let onMessage: ((message: object) => void) | undefined;
  const port = {
    name: ANALYSIS_PORT,
    sender: { id: "unfret" },
    postMessage: (update: BackgroundUpdate) => received.push(update),
    onMessage: { addListener: (fn: (message: object) => void) => (onMessage = fn) },
    onDisconnect: { addListener: () => undefined },
  };
  fire("onConnect", port);
  return {
    states: (tabId) => received.filter((u) => u.tabId === tabId).map((u) => u.state),
    send: (message) => onMessage?.(message),
  };
}

beforeAll(async () => {
  vi.stubGlobal("fetch", fetchMock);
  vi.stubGlobal("chrome", {
    runtime: {
      id: "unfret",
      onConnect: on("onConnect"),
      onInstalled: on("onInstalled"),
      onStartup: on("onStartup"),
      getPlatformInfo: () => {
        platformCalls++;
        return Promise.resolve({});
      },
    },
    tabs: {
      onUpdated: on("onUpdated"),
      onRemoved: on("onRemoved"),
      get: (tabId: number) =>
        Promise.resolve({ id: tabId, url: `https://shop.example/tab-${String(tabId)}` }),
    },
    storage: {
      session: {
        get: () => Promise.resolve({}),
        set: () => Promise.resolve(),
        remove: () => Promise.resolve(),
      },
    },
    action: {
      setBadgeText: (badge: { tabId: number; text: string }) => {
        badges.push(badge);
        return Promise.resolve();
      },
      setBadgeBackgroundColor: () => Promise.resolve(),
    },
  });
  await import("../src/background/index.js");
});

const last = <T>(list: T[]): T | undefined => list[list.length - 1];

describe("background: a check belongs to the page it was started on", () => {
  it("a result for a page the tab has left is never shown, and a check of the new page isn't dropped", async () => {
    const tab = 11;
    const popup = connect();
    popup.send({ type: "analyze", tabId: tab, tier: "quick" });
    await vi.waitFor(() => {
      expect(streams).toHaveLength(1);
    });
    const shopA = streams[0];
    expect(shopA?.signal).toBeDefined();
    // The add-ons go with deep checks only: a quick check is sent without them.
    expect(shopA?.body).not.toHaveProperty("addons");

    // Shop B opens in the same tab while A's check runs; B is checked at once.
    fire("onUpdated", tab, { status: "loading" });
    expect(shopA?.signal?.aborted).toBe(true);
    popup.send({ type: "analyze", tabId: tab, tier: "quick" });
    await vi.waitFor(() => {
      expect(streams).toHaveLength(2);
    });

    // A's answer comes in late: it shows nowhere.
    const before = popup.states(tab).length;
    const badgesBefore = badges.length;
    shopA?.answer(10);
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(popup.states(tab).slice(before)).toEqual([]);
    expect(badges.slice(badgesBefore)).toEqual([]);

    // B's answer is the tab's result.
    streams[1]?.answer(90);
    await vi.waitFor(() => {
      expect(last(popup.states(tab))?.status).toBe("done");
    });
    const done = last(popup.states(tab));
    expect(done?.status === "done" ? done.result.score : null).toBe(90);
    expect(popup.states(tab).some((s) => s.status === "done" && s.result.score === 10)).toBe(false);
  });

  it("closing the tab stops the proof of work", async () => {
    const tab = 12;
    const popup = connect();
    popup.send({ type: "analyze", tabId: tab });
    await vi.waitFor(() => {
      expect(solves).toHaveLength(1);
    });
    const pow = solves[0];
    expect(pow?.signal?.aborted).toBe(false);
    await vi.waitFor(() => {
      expect(platformCalls).toBeGreaterThan(0); // it is working
    });

    fire("onRemoved", tab);
    expect(pow?.signal?.aborted).toBe(true);
    expect(await pow?.done).toBeInstanceOf(PowAborted);
    const calls = platformCalls;
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(platformCalls).toBe(calls);
    expect(last(popup.states(tab))?.status).toBe("preparing");
  });

  it("a page the browser won't let it read says so, not that Unfret is unreachable", async () => {
    const tab = 13;
    extract.fail.add(tab);
    const popup = connect();
    const sent = fetchMock.mock.calls.length;
    popup.send({ type: "analyze", tabId: tab, tier: "quick" });
    await vi.waitFor(() => {
      expect(last(popup.states(tab))?.status).toBe("error");
    });
    expect(last(popup.states(tab))).toEqual({ status: "error", message: UNREADABLE });
    expect(fetchMock.mock.calls.length).toBe(sent); // nothing was sent
  });
});
