// Send the listing text to addons.mozilla.org:
//   node scripts/store-listing.mjs [--dry-run]
// The "Update the store listings" workflow runs it (store/AMO.md, "The listing text (automated)").
//
// The texts come from this repository: the name and description from store/listing.en.md, the summary from
// store/AMO.md ("Listing"). The privacy policy is the text of https://unfret.net/privacy, fetched at run time
// (AMO wants the text itself, not a link). AMO's API v5, authenticated with a JWT from AMO_JWT_ISSUER and
// AMO_JWT_SECRET:
//   PATCH /api/v5/addons/addon/unfret/             name, summary, description, homepage, support_email (en-US)
//   PATCH /api/v5/addons/addon/unfret/eula_policy/ privacy_policy (en-US)
// Only fields that differ from the public listing are sent; nothing to change sends nothing.
//
// --dry-run needs no secrets: it reads the public listing (no authentication) and prints what a real run would
// change, sending nothing. Secrets are never printed.
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { AMO_API, AMO_SLUG, amoJwt, httpClient, StoreApiError } from "./store-publish.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

export const LOCALE = "en-US";
export const HOMEPAGE = "https://unfret.net";
export const SUPPORT_EMAIL = "hello@unfret.net";
export const PRIVACY_URL = "https://unfret.net/privacy";
export const SUMMARY_MAX = 250;

/** The body of the `## <heading>` section of a Markdown file (up to the next `## `), trimmed. */
export function section(markdown, heading) {
  const lines = markdown.replaceAll("\r\n", "\n").split("\n");
  const start = lines.findIndex((line) => line.startsWith(`## ${heading}`));
  if (start === -1) throw new Error(`no section "## ${heading}"`);
  const rest = lines.slice(start + 1);
  const end = rest.findIndex((line) => line.startsWith("## "));
  return (end === -1 ? rest : rest.slice(0, end)).join("\n").trim();
}

/** The first fenced code block after `marker` in a Markdown file. */
export function codeBlockAfter(markdown, marker) {
  const at = markdown.indexOf(marker);
  if (at === -1) throw new Error(`no "${marker}"`);
  const match = /```[a-z]*\n([\s\S]*?)\n```/.exec(markdown.slice(at));
  if (!match?.[1]) throw new Error(`no code block after "${marker}"`);
  return match[1].trim();
}

/** The listing texts from store/listing.en.md and store/AMO.md. */
export function listingTexts({ listing, amo }) {
  const name = section(listing, "Name");
  const description = section(listing, "Description");
  const summary = codeBlockAfter(amo, "**Summary**");
  if (!name || !description) throw new Error("store/listing.en.md has no name or description");
  if (summary.length > SUMMARY_MAX) {
    throw new Error(`the AMO summary has ${summary.length} characters; AMO takes at most ${SUMMARY_MAX}`);
  }
  return { name, summary, description };
}

const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };

/** HTML entities to characters. */
function decode(text) {
  return text.replace(/&(#x[0-9a-f]+|#[0-9]+|[a-z]+);/gi, (whole, name) => {
    if (name[0] === "#") {
      const code =
        name[1] === "x" || name[1] === "X" ? parseInt(name.slice(2), 16) : parseInt(name.slice(1), 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : whole;
    }
    return ENTITIES[name.toLowerCase()] ?? whole;
  });
}

/**
 * The privacy statement's `<main>` as plain text: headings and paragraphs as blocks with a blank line between
 * them, list items as "• " lines, whitespace inside a block collapsed, tags dropped, entities decoded. Under the
 * line saying where the current version is.
 */
export function privacyText(html, url = PRIVACY_URL) {
  const main = /<main[^>]*>([\s\S]*?)<\/main>/i.exec(html)?.[1];
  if (!main) throw new Error(`${url} has no <main>`);
  const marked = main
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<(script|style|svg)[\s\S]*?<\/\1>/gi, "")
    .replace(/<li[^>]*>/gi, "\u0001• ")
    .replace(/<\/?(h[1-6]|p|ul|ol|div|section|table|tr|blockquote)[^>]*>/gi, "\u0002")
    .replace(/<\/li>|<br\s*\/?>/gi, "\u0001")
    .replace(/<[^>]+>/g, "");
  const blocks = [];
  for (const block of marked.split("\u0002")) {
    const lines = block
      .split("\u0001")
      .map((line) => decode(line).replace(/\s+/g, " ").trim())
      .filter(Boolean);
    if (lines.length > 0) blocks.push(lines.join("\n"));
  }
  if (blocks.length < 3) throw new Error(`${url} gave too little text (${blocks.length} blocks)`);
  return [`The current version is at ${url}.`, ...blocks].join("\n\n");
}

/** Texts as AMO stores them, for comparing: line endings and surrounding blank space don't count. */
const same = (a, b) =>
  String(a ?? "")
    .replaceAll("\r\n", "\n")
    .trim() ===
  String(b ?? "")
    .replaceAll("\r\n", "\n")
    .trim();

/** A translated field's en-US value, or a v5 URL field's (`{ url: { "en-US": … } }`). */
function current(field) {
  if (field == null) return "";
  if (typeof field === "string") return field;
  if (field.url) return current(field.url);
  return field[LOCALE] ?? "";
}

/** What to PATCH on the add-on and on its policy, from the public listing and the wanted texts. */
export function listingChanges({ addon, policy, texts, privacy }) {
  const wanted = {
    name: texts.name,
    summary: texts.summary,
    description: texts.description,
    homepage: HOMEPAGE,
    support_email: SUPPORT_EMAIL,
  };
  const addonPatch = {};
  for (const [key, value] of Object.entries(wanted)) {
    if (!same(current(addon[key]), value)) addonPatch[key] = { [LOCALE]: value };
  }
  const policyPatch =
    privacy && !same(current(policy?.privacy_policy), privacy)
      ? { privacy_policy: { [LOCALE]: privacy } }
      : {};
  return { addonPatch, policyPatch };
}

/** First lines of a text, for the log. */
function preview(value) {
  const text = String(value[LOCALE] ?? value);
  return text.length > 160
    ? `${text.slice(0, 160).replaceAll("\n", " ⏎ ")}… (${text.length} characters)`
    : text;
}

/** Read the public listing, work out the changes, and send them (or, in a dry run, print them). */
export async function updateListing({
  http,
  fetch: fetchFn = fetch,
  credentials,
  texts,
  privacyUrl = PRIVACY_URL,
  slug = AMO_SLUG,
  api = AMO_API,
  dryRun = false,
  log = console.log,
}) {
  const getJson = async (url) => {
    const response = await fetchFn(url, { headers: { Accept: "application/json" } });
    if (!response.ok) throw new StoreApiError(`GET ${url}: HTTP ${response.status}`);
    return response.json();
  };
  const base = `${api}addon/${encodeURIComponent(slug)}/`;
  const addon = await getJson(`${base}?lang=${LOCALE}`);
  const policy = await getJson(`${base}eula_policy/?lang=${LOCALE}`);
  const page = await fetchFn(privacyUrl);
  if (!page.ok) throw new StoreApiError(`GET ${privacyUrl}: HTTP ${page.status}`);
  const privacy = privacyText(await page.text(), privacyUrl);

  const { addonPatch, policyPatch } = listingChanges({ addon, policy, texts, privacy });
  const auth = () => {
    if (dryRun) return { Authorization: "JWT <AMO_JWT_ISSUER/AMO_JWT_SECRET HS256 token>" };
    const token = amoJwt(credentials);
    if (process.env.CI || process.env.FORGEJO_ACTIONS) log(`::add-mask::${token}`);
    return { Authorization: `JWT ${token}` };
  };
  const done = [];
  for (const [url, patch] of [
    [base, addonPatch],
    [`${base}eula_policy/`, policyPatch],
  ]) {
    const keys = Object.keys(patch);
    if (keys.length === 0) continue;
    for (const key of keys) log(`${key}: ${preview(patch[key])}`);
    await http.send({
      method: "PATCH",
      url,
      headers: { ...auth(), "Content-Type": "application/json" },
      body: JSON.stringify(patch),
      shown: ` (JSON: ${keys.join(", ")})`,
    });
    done.push(...keys);
  }
  if (done.length === 0) return "addons.mozilla.org: the listing already has this text; nothing sent";
  return `addons.mozilla.org: ${dryRun ? "would update" : "updated"} ${done.join(", ")}`;
}

/** The command line; returns the exit code. */
export async function main(argv = process.argv.slice(2), env = process.env, fetchFn = fetch) {
  const dryRun = argv.includes("--dry-run");
  const texts = listingTexts({
    listing: readFileSync(join(root, "store", "listing.en.md"), "utf8"),
    amo: readFileSync(join(root, "store", "AMO.md"), "utf8"),
  });
  console.log(
    `name ${texts.name}; summary ${texts.summary.length} characters; description ${texts.description.length} characters`,
  );
  const absent = ["AMO_JWT_ISSUER", "AMO_JWT_SECRET"].filter((name) => !env[name]);
  if (absent.length > 0 && !dryRun) {
    console.log(`::error::${absent.join(", ")} not set (store/SUBMIT.md)`);
    return 1;
  }
  const http = httpClient({ fetch: fetchFn, dryRun });
  const result = await updateListing({
    http,
    fetch: fetchFn,
    dryRun,
    texts,
    credentials: { issuer: env.AMO_JWT_ISSUER ?? "", secret: env.AMO_JWT_SECRET ?? "" },
  });
  console.log(`${dryRun ? "[dry run] " : "::notice::"}${result}`);
  return 0;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().then(
    (code) => process.exit(code),
    (error) => {
      console.log(`::error::${error instanceof Error ? error.message : String(error)}`);
      process.exit(1);
    },
  );
}
