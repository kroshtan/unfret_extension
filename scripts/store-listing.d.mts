// Types for scripts/store-listing.mjs (used by test/store-listing.test.ts).
import type { httpClient } from "./store-publish.mjs";

export const LOCALE: string;
export const HOMEPAGE: string;
export const SUPPORT_EMAIL: string;
export const PRIVACY_URL: string;
export const SUMMARY_MAX: number;

export interface ListingTexts {
  name: string;
  summary: string;
  description: string;
}

export function section(markdown: string, heading: string): string;
export function codeBlockAfter(markdown: string, marker: string): string;
export function listingTexts(files: { listing: string; amo: string }): ListingTexts;
export function privacyText(html: string, url?: string): string;
export function listingChanges(options: {
  addon: Record<string, unknown>;
  policy: Record<string, unknown> | null | undefined;
  texts: ListingTexts;
  privacy: string;
}): {
  addonPatch: Record<string, Record<string, string>>;
  policyPatch: Record<string, Record<string, string>>;
};
export function updateListing(options: {
  http: ReturnType<typeof httpClient>;
  fetch?: typeof fetch;
  credentials: { issuer: string; secret: string };
  texts: ListingTexts;
  privacyUrl?: string;
  slug?: string;
  api?: string;
  dryRun?: boolean;
  log?: (line: string) => void;
}): Promise<string>;
export function main(
  argv?: string[],
  env?: Record<string, string | undefined>,
  fetchFn?: typeof fetch,
): Promise<number>;
