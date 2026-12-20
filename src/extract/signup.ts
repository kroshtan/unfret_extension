/**
 * What a page asks of the visitor: its sign-up forms and its cookie banner (`PageFacts.signup_forms`,
 * `PageFacts.cookie_banner`). A port of the backend's `unfret/facts/signup.py`; the parity tests keep the two in step.
 *
 * Never what the visitor typed: a field is told by its kind only (from its type, autocomplete hint, name, id,
 * placeholder, aria-label or label, never its value), and the text kept is what the shop wrote around the form
 * (headings, small print, button labels), without the contents of any field, text area or list. Forms in checkout,
 * billing, delivery, account and login areas (`PRIVATE_WORDS`) and every form on a checkout, basket, account or login
 * page are left out. Only what the shopper can see counts: a form, field, checkbox, link or text hidden by its own
 * markup (`isHidden`) is left out, with everything inside it.
 */

import type { Checkbox, CookieBanner, FieldKind, PageFacts, SignupForm } from "../shared/facts.js";
import { isHidden, PRIVATE_WORDS } from "./business.js";
import { cut, squash, tagName } from "./dom.js";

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
// Text never read: not page text (scripts, styles), or what the visitor fills in (fields, text areas, lists).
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

/** An attribute as bs4 gives it: `class` as its words joined by a space, others as written, "" when absent. */
function bsAttr(el: Element, name: string): string {
  if (name === "class") return el.hasAttribute("class") ? [...el.classList].join(" ") : "";
  return el.getAttribute(name) ?? "";
}

const length = (value: string): number => Array.from(value).length;

/** The element and its parents, up to the document's root element. */
function chain(el: Element): Element[] {
  const out: Element[] = [];
  for (let node: Element | null = el; node; node = node.parentElement) out.push(node);
  return out;
}

function isPrivateArea(el: Element): boolean {
  const marks = ["id", "class", "data-testid", "aria-label"]
    .map((a) => bsAttr(el, a))
    .join(" ")
    .toLowerCase();
  return PRIVATE_WORDS.some((word) => marks.includes(word));
}

function isPopup(el: Element): boolean {
  if (
    tagName(el) === "dialog" ||
    POPUP_ROLES.has(bsAttr(el, "role").toLowerCase()) ||
    bsAttr(el, "aria-modal") === "true"
  )
    return true;
  const marks = `${bsAttr(el, "id")} ${bsAttr(el, "class")}`.toLowerCase();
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

/** The text a shopper sees in an element: no hidden parts, no scripts or styles, and nothing a visitor fills in. */
export function visibleText(root: Element): string {
  const parts: string[] = [];
  const walk = (node: Node): void => {
    if (node.nodeType === 1) {
      const el = node as Element;
      if (NO_TEXT_TAGS.has(tagName(el)) || isHidden(el) || el.hasAttribute("contenteditable")) return;
      // A <template>'s markup is in its content, not its children, and is skipped above anyway.
      for (const child of Array.from(el.childNodes)) walk(child);
    } else if (node.nodeType === 3) {
      parts.push((node as Text).data);
    }
  };
  walk(root);
  return squash(parts.join(" "));
}

function labelsOf(root: Document | Element): Map<string, string> {
  const labels = new Map<string, string>();
  for (const label of Array.from(root.querySelectorAll("label[for]")))
    labels.set(bsAttr(label, "for"), visibleText(label));
  return labels;
}

function labelOf(field: Element, labels: Map<string, string>): string {
  const id = bsAttr(field, "id");
  let label = id ? (labels.get(id) ?? "") : "";
  if (!label) {
    const parent = field.parentElement?.closest("label");
    if (parent) label = visibleText(parent);
  }
  return label;
}

/** What a form field asks for, from its markup and its label, never its value. */
export function fieldKind(field: Element, labels: Map<string, string>): FieldKind {
  const kind = bsAttr(field, "type").toLowerCase();
  const auto = bsAttr(field, "autocomplete").toLowerCase();
  const hint = [
    ...["name", "id", "placeholder", "aria-label"].map((a) => bsAttr(field, a)),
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

function fieldsOf(form: Element, labels: Map<string, string>): [FieldKind[], FieldKind[]] {
  const asked: FieldKind[] = [];
  const required: FieldKind[] = [];
  for (const field of Array.from(form.querySelectorAll("input, select, textarea"))) {
    if (tagName(field) === "input" && SKIP_FIELD_TYPES.has(bsAttr(field, "type").toLowerCase())) continue;
    if (hiddenWithin(field, form)) continue;
    const kind = fieldKind(field, labels);
    if (!asked.includes(kind)) asked.push(kind);
    if (
      (field.hasAttribute("required") || bsAttr(field, "aria-required") === "true") &&
      !required.includes(kind)
    )
      required.push(kind);
  }
  return [asked.slice(0, 20), required.slice(0, 20)];
}

function boxesOf(form: Element, labels: Map<string, string>): Checkbox[] {
  const boxes: Checkbox[] = [];
  for (const box of Array.from(form.querySelectorAll("input[type]"))) {
    if (bsAttr(box, "type").toLowerCase() !== "checkbox" || hiddenWithin(box, form)) continue;
    let label = labelOf(box, labels);
    if (!label && box.parentElement) label = visibleText(box.parentElement);
    boxes.push({
      label: cut(label, 300),
      name: cut(bsAttr(box, "name"), 300),
      checked: box.hasAttribute("checked"),
    });
  }
  return boxes.slice(0, MAX_BOXES);
}

/** The form and what frames it: its parents while their text stays short and they hold no other form. */
function areaOf(form: Element): Element {
  let area = form;
  for (let step = 0; step < AREA_STEPS; step++) {
    const parent = area.parentElement;
    if (!parent || ["body", "html", "main"].includes(tagName(parent))) break;
    const forms = parent.querySelectorAll("form").length + (tagName(parent) === "form" ? 1 : 0);
    if (forms > 1 || length(visibleText(parent)) > AREA_CHARS) break;
    area = parent;
  }
  return area;
}

function linksOf(area: Element): SignupForm["links"] {
  const found = new Set<string>();
  for (const a of Array.from(area.querySelectorAll("a[href]"))) {
    if (hiddenWithin(a, area)) continue;
    const words = `${visibleText(a)} ${bsAttr(a, "href")}`;
    if (PRIVACY_RE.test(words)) found.add("privacy");
    if (TERMS_RE.test(words)) found.add("terms");
    if (UNSUBSCRIBE_RE.test(words)) found.add("unsubscribe");
  }
  return (["privacy", "terms", "unsubscribe"] as const).filter((k) => found.has(k));
}

/** Whether a page is the visitor's own (checkout, basket, account, login), whose forms are never read. */
export function privatePage(url: string): boolean {
  if (!url) return false;
  let path: string;
  try {
    path = new URL(url).pathname;
  } catch {
    path = url.replace(/^[a-z][a-z0-9+.-]*:\/\/[^/?#]*/iu, "").replace(/[?#].*$/su, "");
  }
  return PRIVATE_PATH_RE.test(path);
}

/** The visible forms that ask for an email address, a phone number, card or ID details, outside private areas. */
export function signupForms(doc: Document, url = ""): SignupForm[] {
  if (privatePage(url)) return [];
  const labels = labelsOf(doc);
  const forms: SignupForm[] = [];
  for (const form of Array.from(doc.querySelectorAll("form"))) {
    const parents = chain(form);
    if (parents.some((el) => isHidden(el) || isPrivateArea(el))) continue;
    const [asked, required] = fieldsOf(form, labels);
    if (!asked.some((kind) => kind === "email" || kind === "phone" || kind === "card" || kind === "id"))
      continue;
    const area = areaOf(form);
    const footer = form.parentElement?.closest("footer");
    forms.push({
      fields: asked,
      required,
      checkboxes: boxesOf(form, labels),
      text: cut(visibleText(area), MAX_TEXT),
      links: linksOf(footer ?? area),
      popup: parents.some(isPopup),
    });
    if (forms.length >= MAX_FORMS) break;
  }
  return forms;
}

function buttonsOf(banner: Element): string[] {
  const labels: string[] = [];
  for (const el of Array.from(banner.querySelectorAll("*"))) {
    const role = bsAttr(el, "role").toLowerCase();
    const tag = tagName(el);
    let label: string;
    if (tag === "button" || tag === "a" || role === "button") label = visibleText(el);
    else if (tag === "input" && BUTTON_TYPES.has(bsAttr(el, "type").toLowerCase()))
      label = squash(bsAttr(el, "value"));
    else continue;
    const short = cut(label, BUTTON_CHARS);
    if (label && !labels.includes(short) && !hiddenWithin(el, banner)) labels.push(short);
  }
  return labels.slice(0, MAX_BUTTONS);
}

/** The page's visible cookie banner: the first short element marked as one, speaking of cookies, with a button. */
export function cookieBanner(doc: Document): CookieBanner | null {
  for (const el of Array.from(doc.querySelectorAll("*"))) {
    const tag = tagName(el);
    if (NO_TEXT_TAGS.has(tag) || tag === "html" || tag === "body") continue;
    if (!COOKIE_MARK_RE.test(`${bsAttr(el, "id")} ${bsAttr(el, "class")}`)) continue;
    if (chain(el).some(isHidden)) continue;
    const text = visibleText(el);
    if (!COOKIE_TEXT_RE.test(text) || length(text) > BANNER_CHARS) continue;
    const buttons = buttonsOf(el);
    if (buttons.length) return { text: cut(text, BANNER_TEXT), buttons };
  }
  return null;
}

/** Fill `signup_forms` and `cookie_banner`. */
export function extractSignup(doc: Document, url: string, facts: PageFacts): void {
  facts.signup_forms = signupForms(doc, url);
  facts.cookie_banner = cookieBanner(doc);
}
