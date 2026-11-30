/**
 * What a page asks of the visitor: its sign-up forms and its cookie banner (`signup_forms`, `cookie_banner`).
 * A port of the backend's `facts/signup.py`; the parity tests keep the two in step.
 *
 * Never what the visitor typed: a field is told by its kind only (from its type, autocomplete hint, name, id,
 * placeholder, aria-label or label, never its value), and the text kept is what the shop wrote around the form
 * (headings, small print, button labels), without the contents of any field, text area or list. A checkbox is read
 * as the page ticks it (its `checked` attribute), not as the visitor may have ticked it since. Forms in checkout,
 * billing, delivery, account and login areas, and every form on a checkout, basket, account or login page, are left
 * out. Only what the shopper can see counts: anything hidden by its own markup (the `hidden` attribute or an inline
 * style, as the hidden-text check reads it) is left out, with everything inside it.
 */

import type { Checkbox, CookieBanner, FieldKind, PageFacts, SignupForm } from "../shared/facts.js";
import { PRIVATE_WORDS } from "./business.js";
import { attr, cut, squash, tagName } from "./dom.js";

const MAX_FORMS = 10;
const MAX_BOXES = 10;
const MAX_TEXT = 600;
const AREA_STEPS = 3;
const AREA_CHARS = 600;
const BANNER_CHARS = 1_500;
const BANNER_TEXT = 300;
const BUTTON_CHARS = 60;
const MAX_BUTTONS = 10;

const PRIVATE_PATH_RE =
  /\/(?:checkouts?|cart|basket|winkelwagen|warenkorb|panier|kasse|account|my-account|login|signin|sign-in|payment|betalen)(?:[/.?#]|$)/iu;
const SKIP_FIELD_TYPES = new Set([
  "hidden",
  "submit",
  "button",
  "reset",
  "image",
  "checkbox",
  "radio",
  "file",
  "range",
  "color",
  "search",
]);
const NO_TEXT_TAGS = new Set([
  "script",
  "style",
  "template",
  "noscript",
  "svg",
  "input",
  "textarea",
  "select",
  "option",
  "head",
]);
const POPUP_WORDS = ["modal", "popup", "pop-up", "lightbox", "overlay", "flyout"];
const POPUP_ROLES = new Set(["dialog", "alertdialog"]);
// The same inline styles as the hidden-text check (business.py's HIDDEN_STYLE_RE).
const HIDDEN_STYLE_RE =
  /display\s*:\s*none|visibility\s*:\s*hidden|font-size\s*:\s*0(?![.\d])|opacity\s*:\s*0(?![.\d])|(?:left|top|text-indent)\s*:\s*-\d{3,}px/iu;

const CARD_RE =
  /card.?(?:number|num|no\b|nr)|cardnumber|credit.?card|debit.?card|(?<![a-z])cc.?(?:num|number|exp|cvc|cvv|csc)|(?<![a-z])cvv|(?<![a-z])cvc|(?<![a-z])csc(?![a-z])|security.?code|expir|kaartnummer|kartennummer|numéro de carte/iu;
const ID_RE =
  /passport|paspoort|social.?security|(?<![a-z])ssn(?![a-z])|(?<![a-z])bsn(?![a-z])|national.?id|(?<![a-z])id.?(?:number|nummer|no\b|nr|card)|identity.?(?:number|card)|identiteitsbewijs|personalausweis|driver.?s?.?licen[cs]e|rijbewijs|tax.?id/iu;
const EMAIL_RE = /e-?mail|courriel/iu;
const PHONE_RE =
  /phone|mobile|(?<![a-z])tel(?![a-z])|telefoon|telefon|téléphone|(?<![a-z])sms(?![a-z])|whatsapp|(?<![a-z])cell/iu;
const BIRTH_RE = /birth|bday|(?<![a-z])dob(?![a-z])|geboorte|geburt|naissance/iu;
const ADDRESS_RE = /address|street|postcode|postal|(?<![a-z])zip|adres|straat|stra(?:ss|ß)e/iu;
const NAME_RE = /name|naam|(?<![a-z])nom(?![a-z])/iu;
const PRIVACY_RE = /privacy|datenschutz|confidentialit|privacidad|privé/iu;
const TERMS_RE = /terms|conditions|voorwaarden|(?<![a-z])agb(?![a-z])|(?<![a-z])cgv(?![a-z])/iu;
const UNSUBSCRIBE_RE = /unsubscri|opt.?out|afmeld|uitschrijv|abmeld|abbestell|désabonn|desinscri|désinscri/iu;
const COOKIE_MARK_RE =
  /cookie|consent|gdpr|(?<![a-z])cmp(?![a-z])|onetrust|cookiebot|didomi|usercentrics|cc-window|cc-banner|tarteaucitron|iubenda|klaro|osano|termly|quantcast|truste/iu;
const COOKIE_TEXT_RE = /cookie/iu;
const BUTTON_TYPES = new Set(["button", "submit"]);

/** Whether an element is hidden by its own markup: the `hidden` attribute or an inline style. */
export function isHidden(el: Element): boolean {
  const style = attr(el, "style");
  return el.hasAttribute("hidden") || (style !== "" && HIDDEN_STYLE_RE.test(style));
}

/** The element and its parents, up to the root element. */
function chain(el: Element): Element[] {
  const out: Element[] = [];
  for (let node: Element | null = el; node; node = node.parentElement) out.push(node);
  return out;
}

function isPrivateArea(el: Element): boolean {
  const marks = ["id", "class", "data-testid", "aria-label"]
    .map((a) => attr(el, a))
    .join(" ")
    .toLowerCase();
  return PRIVATE_WORDS.some((word) => marks.includes(word));
}

function isPopup(el: Element): boolean {
  if (
    tagName(el) === "dialog" ||
    POPUP_ROLES.has(attr(el, "role").toLowerCase()) ||
    attr(el, "aria-modal") === "true"
  )
    return true;
  const marks = `${attr(el, "id")} ${attr(el, "class")}`.toLowerCase();
  return POPUP_WORDS.some((word) => marks.includes(word));
}

/** Whether the element, or a parent of it up to `root` (included), is hidden by its own markup. */
function hiddenWithin(el: Element, root: Element): boolean {
  for (let node: Element | null = el; node; node = node.parentElement) {
    if (isHidden(node)) return true;
    if (node === root) return false;
  }
  return false;
}

/** The text a shopper sees in an element: no hidden parts, no scripts or styles, nothing a visitor fills in. */
export function visibleText(root: Element): string {
  const parts: string[] = [];
  const stack: Node[] = [root];
  for (let node = stack.pop(); node; node = stack.pop()) {
    if (node.nodeType === 1) {
      const el = node as Element;
      if (NO_TEXT_TAGS.has(tagName(el)) || isHidden(el) || el.hasAttribute("contenteditable")) continue;
      const children = Array.from(el.childNodes);
      for (let i = children.length - 1; i >= 0; i--) stack.push(children[i] as Node);
    } else if (node.nodeType === 3) {
      parts.push((node as Text).data);
    }
  }
  return squash(parts.join(" "));
}

function labelsOf(root: ParentNode): Map<string, string> {
  const labels = new Map<string, string>();
  for (const lab of Array.from(root.querySelectorAll("label[for]")))
    labels.set(attr(lab, "for"), visibleText(lab));
  return labels;
}

function labelOf(field: Element, labels: Map<string, string>): string {
  let label = attr(field, "id") ? (labels.get(attr(field, "id")) ?? "") : "";
  const parent = field.parentElement?.closest("label");
  if (!label && parent) label = visibleText(parent);
  return label;
}

/** What a form field asks for, from its markup and its label, never its value. */
export function fieldKind(field: Element, labels: Map<string, string>): FieldKind {
  const kind = attr(field, "type").toLowerCase();
  const auto = attr(field, "autocomplete").toLowerCase();
  const hint = [
    ...["name", "id", "placeholder", "aria-label"].map((a) => attr(field, a)),
    labelOf(field, labels),
  ]
    .join(" ")
    .toLowerCase();
  const typed = tagName(field) !== "select"; // a list to pick from never holds a card or ID number
  if (typed && (auto.startsWith("cc-") || (CARD_RE.test(hint) && !hint.includes("gift")))) return "card";
  if (typed && ID_RE.test(hint)) return "id";
  if (kind === "email" || auto.includes("email") || EMAIL_RE.test(hint)) return "email";
  if (kind === "tel" || auto.startsWith("tel") || PHONE_RE.test(hint)) return "phone";
  if (kind === "password" || auto.includes("password")) return "password";
  if (auto.startsWith("bday") || BIRTH_RE.test(hint)) return "birthdate";
  if (["street", "address", "postal"].some((a) => auto.includes(a)) || ADDRESS_RE.test(hint))
    return "address";
  if (tagName(field) === "textarea") return "message";
  if (auto.includes("name") || NAME_RE.test(hint)) return "name";
  return "other";
}

function fields(form: Element, labels: Map<string, string>): [FieldKind[], FieldKind[]] {
  const asked: FieldKind[] = [];
  const required: FieldKind[] = [];
  for (const field of Array.from(form.querySelectorAll("input, select, textarea"))) {
    if (tagName(field) === "input" && SKIP_FIELD_TYPES.has(attr(field, "type").toLowerCase())) continue;
    if (hiddenWithin(field, form)) continue;
    const kind = fieldKind(field, labels);
    if (!asked.includes(kind)) asked.push(kind);
    if (
      (field.hasAttribute("required") || attr(field, "aria-required") === "true") &&
      !required.includes(kind)
    )
      required.push(kind);
  }
  return [asked.slice(0, 20), required.slice(0, 20)];
}

function boxes(form: Element, labels: Map<string, string>): Checkbox[] {
  const found: Checkbox[] = [];
  for (const box of Array.from(form.querySelectorAll("input"))) {
    if (!/^checkbox$/iu.test(attr(box, "type")) || hiddenWithin(box, form)) continue;
    let label = labelOf(box, labels);
    if (!label && box.parentElement) label = visibleText(box.parentElement);
    found.push({
      label: cut(label, 300),
      name: cut(attr(box, "name"), 300),
      checked: box.hasAttribute("checked"),
    });
  }
  return found.slice(0, MAX_BOXES);
}

/** The form and what frames it: its parents while their text stays short and they hold no other form. */
function area(form: Element): Element {
  let found = form;
  for (let step = 0; step < AREA_STEPS; step++) {
    const parent = found.parentElement;
    if (!parent || ["body", "html", "main"].includes(tagName(parent))) break;
    const forms = parent.querySelectorAll("form").length + (tagName(parent) === "form" ? 1 : 0);
    if (forms > 1 || Array.from(visibleText(parent)).length > AREA_CHARS) break;
    found = parent;
  }
  return found;
}

/** Where a form's links are looked for: its footer when it sits in one (the footer's links are right there). */
function linkArea(form: Element, fallback: Element): Element {
  return form.parentElement?.closest("footer") ?? fallback;
}

function links(root: Element): SignupForm["links"] {
  const found = new Set<string>();
  for (const a of Array.from(root.querySelectorAll("a[href]"))) {
    if (hiddenWithin(a, root)) continue;
    const words = `${visibleText(a)} ${attr(a, "href")}`;
    if (PRIVACY_RE.test(words)) found.add("privacy");
    if (TERMS_RE.test(words)) found.add("terms");
    if (UNSUBSCRIBE_RE.test(words)) found.add("unsubscribe");
  }
  return (["privacy", "terms", "unsubscribe"] as const).filter((k) => found.has(k));
}

/** A URL's path as Python's `urlparse(url).path` gives it. */
function urlPath(url: string): string {
  const m = /^(?:[a-z][a-z0-9+.-]*:)?(?:\/\/[^/?#]*)?([^?#]*)/iu.exec(url);
  return m?.[1] ?? "";
}

/** Whether a page is the visitor's own (checkout, basket, account, login), whose forms are never read. */
export function privatePage(url: string): boolean {
  return url ? PRIVATE_PATH_RE.test(urlPath(url)) : false;
}

/** The visible forms that ask for an email address, a phone number, card or ID details, outside private areas. */
export function signupForms(root: Document | Element, url = ""): SignupForm[] {
  if (privatePage(url)) return [];
  const labels = labelsOf(root);
  const forms: SignupForm[] = [];
  for (const form of Array.from(root.querySelectorAll("form"))) {
    if (chain(form).some((el) => isHidden(el) || isPrivateArea(el))) continue;
    const [asked, required] = fields(form, labels);
    if (!asked.some((k) => k === "email" || k === "phone" || k === "card" || k === "id")) continue;
    const around = area(form);
    forms.push({
      fields: asked,
      required,
      checkboxes: boxes(form, labels),
      text: cut(visibleText(around), MAX_TEXT),
      links: links(linkArea(form, around)),
      popup: chain(form).some(isPopup),
    });
    if (forms.length >= MAX_FORMS) break;
  }
  return forms;
}

function buttons(banner: Element): string[] {
  const labels: string[] = [];
  for (const el of Array.from(banner.querySelectorAll("*"))) {
    const name = tagName(el);
    let label: string;
    if (name === "button" || name === "a" || attr(el, "role").toLowerCase() === "button")
      label = visibleText(el);
    else if (name === "input" && BUTTON_TYPES.has(attr(el, "type").toLowerCase()))
      label = squash(attr(el, "value"));
    else continue;
    const shown = cut(label, BUTTON_CHARS);
    if (label && !labels.includes(shown) && !hiddenWithin(el, banner)) labels.push(shown);
  }
  return labels.slice(0, MAX_BUTTONS);
}

/** The page's visible cookie banner: marked as one, speaks of cookies, has a button or link, and is short. */
export function cookieBanner(doc: Document): CookieBanner | null {
  for (const el of Array.from(doc.querySelectorAll("*"))) {
    const name = tagName(el);
    if (NO_TEXT_TAGS.has(name) || name === "html" || name === "body") continue;
    if (!COOKIE_MARK_RE.test(`${attr(el, "id")} ${attr(el, "class")}`)) continue;
    if (chain(el).some(isHidden)) continue;
    const words = visibleText(el);
    if (!COOKIE_TEXT_RE.test(words) || Array.from(words).length > BANNER_CHARS) continue;
    const found = buttons(el);
    if (found.length > 0) return { text: cut(words, BANNER_TEXT), buttons: found };
  }
  return null;
}

export function extract(doc: Document, url: string, facts: PageFacts): void {
  facts.signup_forms = signupForms(doc, url);
  facts.cookie_banner = cookieBanner(doc);
}
