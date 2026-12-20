/**
 * The only things the extension stores: the API base URL, which version of the consent screen was accepted and which
 * add-ons are on. No account, no pass, no browsing data, no analysis results, no history.
 */

// Set by the build: the dev deployment for "Unfret Dev", production for everything else (and in tests).
declare const __UNFRET_API__: string | undefined;
export const DEFAULT_API_BASE = typeof __UNFRET_API__ === "string" ? __UNFRET_API__ : "https://unfret.net";
// Set by the build: true only in Unfret Dev, the one build with the optional localhost permission. The store builds
// and the self-hosted production build refuse a local server (and in tests, unless a test says otherwise).
declare const __UNFRET_LOCAL__: boolean | undefined;
export const LOCAL_SERVER_ALLOWED = typeof __UNFRET_LOCAL__ === "boolean" ? __UNFRET_LOCAL__ : false;
/** Origins allowed as a development override in Unfret Dev (they need its optional host permission). */
export const DEV_ORIGINS = ["http://localhost", "http://127.0.0.1"];

/**
 * The API base, normalised (no trailing slash): this build's own API or, in Unfret Dev only, a local dev server; the
 * default for anything else. The extension pages can reach nothing else (CSP), so a stored dev-deployment URL from
 * before Unfret Dev existed (0.8.0), or a local server stored by a build before 0.14.0, falls back to the default.
 */
export function normaliseApiBase(value: string | undefined, allowLocal = LOCAL_SERVER_ALLOWED): string {
  if (!value || !allowLocal) return DEFAULT_API_BASE;
  try {
    const url = new URL(value);
    const isLocal = DEV_ORIGINS.some((o) => url.origin === o || url.origin.startsWith(`${o}:`));
    if (!isLocal) return DEFAULT_API_BASE;
    return url.origin;
  } catch {
    return DEFAULT_API_BASE;
  }
}

export function isDevBase(apiBase: string, allowLocal = LOCAL_SERVER_ALLOWED): boolean {
  return normaliseApiBase(apiBase, allowLocal) !== DEFAULT_API_BASE;
}

export async function loadSettings(): Promise<{ apiBase: string }> {
  const stored = await chrome.storage.local.get<{ apiBase?: string }>("apiBase");
  return { apiBase: normaliseApiBase(stored.apiBase) };
}

export async function saveApiBase(apiBase: string): Promise<string> {
  const normalised = normaliseApiBase(apiBase);
  await chrome.storage.local.set({ apiBase: normalised });
  return normalised;
}

/**
 * What versions before free checks for shoppers (0.14.0) kept about an account: the session or Unfret pass, its
 * backup code, notes about it, and this profile's "had its free checks" flag. The extension no longer uses any of it.
 */
export const OLD_ACCOUNT_KEYS = ["session", "sessionExpired", "passEnded", "ownPass", "passPending"] as const;
const OLD_SYNC_KEYS = ["freeChecksUsed"];
const OLD_SESSION_KEYS = ["pendingPairing", "handoffTickets", "handoffOffer"];

/** Delete every trace of an account an older version stored (run on install, update and start-up; cheap). */
export async function forgetOldAccount(): Promise<void> {
  const remove = async (
    area: chrome.storage.StorageArea | undefined,
    keys: readonly string[],
  ): Promise<void> => {
    try {
      await area?.remove([...keys]);
    } catch {
      // that storage area isn't available: nothing was kept there
    }
  };
  await remove(chrome.storage.local, OLD_ACCOUNT_KEYS);
  await remove(chrome.storage.sync, OLD_SYNC_KEYS);
  await remove(chrome.storage.session, OLD_SESSION_KEYS);
}

/**
 * Bump when what the consent screen says changes materially: everyone is asked again. 2 (0.11.0): marketplace ads and service providers.
 * 3 (0.15.0): the shop's own sign-up forms and cookie banner.
 */
export const CONSENT_VERSION = 3;
export const PRIVACY_URL = `${DEFAULT_API_BASE}/privacy`;

/** Whether the current consent screen was accepted. */
export async function consentGiven(): Promise<boolean> {
  const stored = await chrome.storage.local.get<{ consent?: { version?: unknown } }>("consent");
  return stored.consent?.version === CONSENT_VERSION;
}

export async function giveConsent(): Promise<void> {
  await chrome.storage.local.set({ consent: { version: CONSENT_VERSION } });
}

/**
 * The optional add-ons on top of the consumer protection scan (always on): off by default, kept in this browser only
 * (`storage.local`), sent with a deep check as `addons` (plain on/off flags the server never stores).
 */
export const ADDONS = ["environment", "ethics", "data"] as const;
export type AddOn = (typeof ADDONS)[number];
export const ADDON_NAME: Record<AddOn, string> = {
  environment: "Environment",
  ethics: "Ethics",
  data: "Data",
};

/** Only known add-on names, in ADDONS order, each once. */
export function validAddons(value: unknown): AddOn[] {
  return Array.isArray(value) ? ADDONS.filter((name) => value.includes(name)) : [];
}

/** The add-ons turned on in this browser ([] when none, or storage isn't available). */
export async function loadAddons(): Promise<AddOn[]> {
  try {
    const stored = await chrome.storage.local.get<{ addons?: unknown }>("addons");
    return validAddons(stored.addons);
  } catch {
    return [];
  }
}

/** Keep `on`; with none on, nothing is kept. */
export async function saveAddons(on: readonly string[]): Promise<AddOn[]> {
  const names = validAddons(on);
  if (names.length) await chrome.storage.local.set({ addons: names });
  else await chrome.storage.local.remove("addons");
  return names;
}
