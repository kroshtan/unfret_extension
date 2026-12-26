# Changelog

Releases of the Unfret browser extension. (Earlier releases are described in their commit messages and in the
backend's changelog, which lists each one published at `/extension`.)

## Unreleased

- **AGPL-3.0.** The extension's code is under the AGPL-3.0 instead of MIT, like the backend; releases before this
  change stay under MIT. The store listing says so (AMO's license field has to be changed in its dashboard).
- **The receipt mark.** Unfret's icon is now a receipt with one line highlighted (ink, paper and highlighter yellow),
  replacing the smiling check on green: the toolbar and store icons at 16, 32, 48 and 128 px for Chrome, Edge and
  Firefox (the 16 px one drawn on the pixel grid), Unfret Dev's grey icons, the logo in the popup and the settings,
  Edge's 300×300 logo and the promo tiles (`make icons` from `brand/*.svg`). It ships with the next regular release;
  nothing is published by this change.
- **Store screenshots without "fake shops".** The captions no longer call shops fake ("For web shops, marketplaces and
  ads"; "Not only shops that may not deliver"), the frames are in the stone and ink of the new look, and the
  screenshot script stages consent version 3 (it was stuck on the consent screen). Re-rendered with `make screenshots`;
  they go to the stores with the next regular listing update.

## 0.15.0 (2026-12-20)

Needs backend 0.17.0 or later (`minBackendVersion`): only it reads the sign-up and cookie-banner page facts and the
add-ons.

- **Everyone is asked for consent again** (consent version 3): the consent screen now says a check also sends a
  description of the shop's own sign-up forms and cookie banner (the kinds of details a form asks for, the boxes the
  shop ticked in advance, the shop's own wording), never what you type or tick.
- **Add-ons: Environment, Ethics, Data.** Three switches in the settings, off by default, on top of the consumer
  protection scan (always on). Which are on is kept in this browser only (`storage.local`) and sent with a deep check
  as `addons` (never with a quick check or a report). Under the result, the consumer protection level before them and
  each turned-on add-on's own level (or "Not enough data") with its dated facts, as on the website; when an add-on
  raises the overall level, the label says so ("Level 4 · Raised for Ethics"). Needs a backend with add-ons (#425);
  an older server ignores the option.
- **Timers and fees as the backend reads them now** (backend #428): an element named like a countdown counts only
  when it shows one (a clock, time units, an "ends in" or reservation line) or is an empty countdown a script fills;
  delivery cut-off and slider timers don't. A countdown in a script counts only with timer code or its shopper-facing
  line nearby, and not when its settings switch it off; a countdown library alone is no timer. Fee mentions are
  service, handling, booking and similar fees only (not shipping wording), and not when the sentence rules the fee out
  ("no service fee", "service fee: free"). Parity fixtures regenerated with the backend's main, plus one new one.
- **Sign-up forms and the cookie banner in the page facts** (`signup_forms`, `cookie_banner`), a port of the
  backend's `facts/signup.py` (#425) for the Data add-on: the kinds of details a shop's own sign-up form asks for
  (never a value), its checkboxes as the shop ticked them, its links and the text around it; the cookie banner's text
  and buttons. Forms in checkout, account and login areas, on such pages, or hidden are left out. Parity fixtures
  regenerated with the backend's main, plus two new ones.
- **A check belongs to the page it was started on.** Leaving the page (a new address in the same tab) or closing the
  tab stops a check that is still running: its proof of work stops using the processor, its stream is cancelled,
  and its result no longer shows on the new page's badge or popup. A check of the new page starts at once instead of
  being ignored while the old one ran.
- **A page the browser won't let Unfret read** (its PDF viewer, an error page) says so, instead of "Couldn't reach
  Unfret". Nothing is sent for it.
- The share preview shows the risk level, as the shared page does, instead of the older band wording.
- **The level is the answer.** A result with a risk level no longer has "Show details" with the scorer's signals and
  its confidence (model output the level only weighs as a hint), as on the website; a result without a level (an
  older server's) keeps it. The fallback reason for a result without one says "Several small things together"
  instead of "Scored lower than most pages". No score or band is shown with a level.
- The pause of free deep checks ends at 00:00 UTC in the popup too: a result shown again after that no longer brings
  it back (the price list says whether it still holds).
- The README lists Walmart with the marketplaces where the toolbar icon gets its marker, as the code does.

## 0.14.1 (2026-11-30)

- **A level with nothing to name shows the headline.** Backend 0.16.2 no longer explains a level with the vague
  "Level 1 because: small signs": it names the findings (or the scorer's signs) the level rests on, or sends no
  explanation. The popup then shows the verdict's headline instead of an empty line.
- The fallback reason for a result without any (an older server) reads "Scored lower than most pages", the
  catalogue's words, not "Several small signals".
- **`PRIVACY.md` is a short, current notice** (free, no account, what a check sends, the contributor key, what is
  kept in the browser, the deletion of an older version's pass and wallet data) that links to
  <https://unfret.net/privacy> as the authoritative version; no draft wording or version history.
- The store screenshots no longer carry pass or balance fields: `screenshots-capture.mjs` drops only the tokens, and
  the results show backend 0.16.2's card (no "Deep checks are free.", explanations that name their findings).
- Nothing else changes in the extension for 0.16.2's card fixes (no "Deep checks are free." under a result, the
  checklist's marks following the level): the server sends the card that way.

## 0.14.0

Free checks for shoppers: no pass, no sign-in, no account. Needs unfret.net on backend 0.16.0 (`minBackendVersion`);
the release workflow refuses to submit to a store while production is older.

- **No host permissions in the store builds, not even optional ones.** The Chrome Web Store / Edge build
  (`dist/chrome`), the Firefox build (AMO) and the self-hosted `dist/chrome-selfhosted` no longer declare the
  optional `http://localhost/*` and `http://127.0.0.1/*`, and their CSP's `connect-src` is the API origin alone, so
  no store asks for a justification. Their settings no longer show "Server (for development)", and a local server
  stored by an older version falls back to https://unfret.net (`normaliseApiBase`, set by the build). Only Unfret Dev
  (`dist/chrome-dev`) keeps the local-server setting and its optional permission: developers with a local backend use
  it (README, "Run it against your own server"). `make store-package` refuses a package with any host permission or
  another `connect-src`; the smoke test runs its checks against the mock API with Unfret Dev.
  `store/privacy-practices.md` drops the optional host permissions' justification.
- **Chrome Web Store test instructions within 500 characters** (`store/reviewer-notes.md`). The dashboard's "Test
  instructions" field takes at most 500 characters, so the Chrome block is a short one (488); the longer block stays
  as Edge's notes for certification, which allow more (`store/EDGE.md`, the `EDGE_CERTIFICATION_NOTES` secret).

- **`page_facts.payment_offered`: buyer-protection credit again** (backend #389, "recourse only from offered
  methods"). The backend now counts a card, PayPal or another protected method as recourse only when the page shows
  it as offered, and the extension didn't send that, so every check from the extension lost the credit and scored
  riskier than it should. The extension now reads it as the backend does: the methods in a visible payment-methods
  area (the payment icons: their text, alt texts, `aria-label`s and titles, an SVG's `<title>`) and the page's
  structured data (`paymentAccepted`, `acceptedPaymentMethod`). Checkout areas are never read. `payment_methods` is
  now read from visible text and image alts only, so hidden "Visa" or "PayPal" text no longer counts. Hidden means
  hidden by the element's own markup (the `hidden` attribute or an inline style), as the backend reads it. The JSON
  schema is regenerated from the backend's model, and parity fixtures cover hidden text, free-text mentions,
  payment icons and structured data. Needs backend 0.16.0 (an older one refuses the new field).
- **`page_facts.stock_left`** (backend: "stock claims across visits"): the count the page's first "only N left"
  claim names (English, German, Dutch, French), read as the backend reads it, so its scarcity check gets the same
  count from the extension's facts as from the page. The parity expectations are regenerated with the backend's
  extractors.

- **Store screenshots for free checks** (`make screenshots`, `store/SUBMIT.md`): the risk level at 4 (the test
  shop), 3 and 2, and 0; the "Wrong result?" form; the popup before a check and while free deep checks are paused.
  No pass, packs or balance. `make screenshots-capture` checks only the test shop now, as a free deep check with its
  proof of work (no pass, no `UNFRET_DEV_PASS`); the other results are made up for `.example` shops, so no real shop
  appears.
- **"Wrong result?": the server's catalogue, a comment, every source** (backend: "the findings catalogue", "a
  report's comment; a source for every finding behind the level"). "Something missing?" lists
  `GET /v1/catalogue/findings` (public, cached a day), grouped by level, without payment modifiers (level null) or
  what the result showed; the short built-in list stays only as the offline fallback. An optional comment ("Anything
  else?", at most 500 characters) goes as `comment`; the form says personal details are removed from it before it's
  stored. A comment alone isn't a report. Every finding under "Why" shows its source (`risk.because[].source`), not
  only the card's reasons.
- **Paused until tomorrow** (backend: the spend ceiling is paced per day). The pause note and the quick check's note
  always say deep checks are back tomorrow ("today's are used up"), never next month.
- **Store texts for free checks** (`store/`): the listing, the privacy-practices answers, the reviewer notes, AMO's
  summary and notes and Edge's say free for shoppers, no account or pass, one risk level, and what a "Wrong result?"
  report keeps (the page, never who sent it). No test key for reviewers; AMO's "requires payment" is unticked. The
  screenshots are new for this release (above). `minBackendVersion` is 0.16.0 (the
  backend release with free checks for shoppers).
- **Store texts for consumer protection** (`store/`, `package.json`): the listing opens with the wider question (is
  it safe to buy this, here, at this price?) and the risk level, not fake-shop detection; fake shops, fake discounts
  and dropshipping are examples further down. The summary (the manifest's `description`) is "Check a shop, ad or
  product before you pay. Free, no account: one risk level from 0 to 4, and the reasons why." The free budget is
  funded by the developer and by donations. AMO's summary and tags, Edge's search terms, the reviewer notes, the
  single purpose and the marquee's line follow; the icon hint's marketplaces now include Walmart in the
  privacy-practices answers.
- **"Wrong result?" is one flow** (backend: 'one "Wrong result?" flow'). Under a result with a `label_token`: pick
  the level you think is right (ours marked), mark shown findings as wrong, open "Something missing?" for findings it
  didn't show (a short list of the catalogue's types), then `POST /v1/labels` with the token, the request exactly as
  analysed (without its proof of work, which the token doesn't cover), the result's explanation and verdict. The form
  says the report keeps the page and never who sent it. Refusals in plain words (`BAD_LABEL_TOKEN`,
  `ALREADY_LABELLED`, `LABEL_LIMIT`, `LABELS_PAUSED`, `QUEUE_FULL`, …).
- **Optional contributor key** (settings, "Your reports" → "Count my reports", off by default): 32 random bytes in
  base64url made and kept in this browser, sent only with reports and `/v1/contributors` calls, never with a check.
  The settings show the profile's counts, take an opt-in nickname for the leaderboard and show the top 10; turning it
  off forgets the profile on the server and deletes the key.

- **The result is one risk level, 0 to 4** (backend: "one overall risk level", "risk levels: higher is worse"). The
  card's head is `verdict.risk`'s words ("May not arrive, or may not be safe", "No concerns found") with "Risk level n
  of 4", the line under it its one-line explanation, then what moved it (smaller problems that add up, protection),
  then "Why": every finding in `risk.because`, worst first, each with its level and, where the card has it as a
  reason, its detail and source (the first six shown, the rest under "Show n more"). The colours and the toolbar
  badge follow the level (0 green, 1–2 amber, 3–4 red). `verdict.band` (deprecated) is used only for an older
  server's result without a level. The consent screen says it the same way, and never calls a shop a scam.

- **Free for shoppers, with no pass** (backend: "Free checks for shoppers"). Quick and deep checks are free and go
  without Authorization: the extension makes no pass, signs in to nothing and sends nothing that names the user. A
  deep check gets a challenge (`GET /v1/analyze/challenge`), solves its proof of work in the background
  (`src/shared/pow.ts`, plain-TypeScript SHA-256, the website's solver ported; about 1 s for 20 bits) and sends it as
  `proof_of_work`; a refused challenge (428 / 400 `BAD_CHALLENGE`) gets one new one. When free deep checks are paused
  (the spend ceiling: the challenge's `paused`, `/v1/pricing`'s `free.paused` or 429 `FREE_CHECKS_PAUSED`)
  nothing is solved: the popup says free checks run on donations, quick checks still work and deep checks are back
  tomorrow, with "Support Unfret" (`/donate`), and the main button runs the quick check. 503 runs a quick check
  instead, saying why; 429 `TOO_MANY_REQUESTS` says how long to wait. A quick result's `action: "donate"` opens
  `/donate`. A quiet "Support Unfret" (`/support`) sits under the popup and in the settings.
- **Gone: the pass, wallet sign-in, gift codes, affiliates and check counters.** No free pass on install, no welcome
  page, no "Get your free checks", "Buy checks", "Have a gift code?", phone sign-in or backup code; no content scripts
  on Unfret's pages (the connect, checkout and welcome relays) and no confirm window. A pass, wallet sign-in, backup
  code or "had its free checks" note an older version stored is deleted on update, start-up and whenever the popup or
  settings open, and never sent. The old "Wrong result?" report (it needed a pass) is gone until the new one lands.

- **Store listing: the new pack prices, tax included.** `store/listing.en.md` now says 25 checks cost $6.50 or €6.50
  ($5 with crypto) and 100 checks $21 or €21 ($20 with crypto), sales tax and VAT included, as the backend charges
  since 0.15.0 (it said $6 / $20 plus tax, and €6 / €20). The text in the Chrome Web Store dashboard is unchanged until
  the next listing update.
- **Variant options on any platform** (backend's `facts/variants.py`, same rules, new `src/extract/variants.ts`). The
  page facts gain `variants`: the variant picker's dimensions as the page names them, with what each varies (size,
  colour, count, pattern, material, flavour, style), every option with its price when the page gives it, whether it
  is available and selected, and which option the price shown belongs to (the selected one, the cheapest under a
  "from" price or range, or the one whose price it is). Read from Amazon's twister data (every locale; swatch prices),
  Walmart's `variantCriteria`, Shopify's product JSON, WooCommerce's variations form, a schema.org `ProductGroup`,
  else the page's own size, colour or style picker. The backend's deep check uses them to see different products
  grouped as one listing's sizes, and a price shown for one of them (#67).
- **Every product page sends its gallery first, not only Amazon's** (backend's `facts/gallery.py`, same rules, new
  `src/extract/gallery.ts`). The product's photos lead the page facts' `image_urls`, large and in order: the
  structured data's photos or a product's Open Graph image (now first, as on the server), AliExpress's
  `imagePathList`, Temu's `gallery`, Shopify's product JSON, then gallery markup (zoom and full-size attributes such
  as WooCommerce's `data-large_image`, eBay's `data-zoom-src`, bol.com's `data-zoom-image-url`; images inside a
  gallery, carousel or slider, never in a header, menu, footer, video or related products). One photo in several
  sizes counts once, at most 12, product pages only; the page's other images follow. The structured data's photos
  may also be an ImageObject's `contentUrl` and are made absolute, as on the server.
- **Amazon pages send the product's whole gallery** (backend's `facts/amazon.py`, same rules). The page facts' photos
  were the main image followed by the page's other images (40 px thumbnails, banners, sprites, tracking pixels), so the
  deep check's photo steps saw one product photo. Now an Amazon page on any locale sends its gallery, large and in its
  order: from the image block's data (`colorImages`), else the mobile page's carousel (`data-a-hires`), else the
  thumbnails made large; Amazon's product images only, one per photo, at most 12. Other platforms are as before.

- **Reference prices and reviews from the page itself, on every layout** (backend: the same change, a line-for-line
  port). On Amazon's mobile page (what the Android app's WebView, which runs this extractor, is sent) the price's
  offscreen copy is empty: the app sent no price, so a discount against "Adviesprijs" went unseen and its check said
  "Worth a look" where the server's own read said "Think twice". The price to pay now comes from its accessibility
  label or visible parts first; the reference price ("List Price", "Typical price", "RRP", "UVP", "Adviesprijs") is
  the basis or struck price above it; the mobile page's rating, review count, seller row and top reviews are read,
  and the reviews' titles and texts under Amazon's current hooks. bol.com: the offer's price and reference price, a
  partner seller and its score, the star distribution and the reviews on the page. Any shop: JSON-LD
  `StrikethroughPrice`/`ListPrice`, a microdata rating, WooCommerce's sale price, rating and reviews, Judge.me, Loox
  and Stamped, eBay's struck "List price" (`src/extract/widgets.ts`).
- **Structured data read as the backend reads it**: a schema.org `ProductGroup` (its variants' offers and photos), a
  product's rating in a separate `AggregateRating` block, an `ImageObject`'s `contentUrl`, photos resolved against
  the page's address, and the Open Graph photo first on a product page. The committed parity expectations had gone
  stale (`test-shop`, `test-shop-sister`: relative photo URLs), so the test passed while the two differed.
- **The shop's "About us" page among its policy links** (backend: the claim audit reads the shop's pages), which
  the new CI parity check found missing here.
- **Parity, checked against the backend's main in CI**: CI regenerates the parity expectations with the backend's
  extractors and fails when they differ from the committed ones; `test/parity.test.ts` also names, per fixture, each
  of the fields the scorer and the shopper's reasons read that differs. Nine new made-up fixture pages (Amazon mobile
  nl and de, Amazon.com reviews, bol.com, WooCommerce, Shopify with Judge.me, JSON-LD strike-through price, microdata
  rating, eBay).

## 0.13.0 (2026-11-20)

- **The store summary, from the listing.** `package.json`'s `description`, which the build puts in the manifest and
  the Chrome Web Store and Edge show as the summary, is now the summary in `store/listing.en.md`: "Is this shop legit?
  Catch fake sellers on marketplaces, fake shops, fake discounts and dropshipping before you buy." (115 characters),
  instead of "Spot junk, dropshipping and scams on product pages before you buy." `store/EDGE.md` shows the new text,
  and `store/SUBMIT.md` says the Chrome summary comes from the package. The listing's description no longer names
  another product ("Looking for a Fakespot alternative?…"), which a store may reject as keyword spam.
- **The result card, as on the website** (backend #261). When part of the check didn't finish (the AI read of the
  page), a line under the headline says so: "Part of this check didn't finish (the AI read of the page), so this answer
  may be milder than it should be. It still counted as a check. Checking again after an hour may help." "What we
  checked" adds up: "What we checked: 16 checks in 5 areas", each area with its own count ("Who's behind the shop · 4
  checks"); a clean area is read out as "nothing to note". What the check cost is a sentence, the server's
  `charge_note` ("This check used one of your free checks; 4 are left.", "Quick checks are free.", "You checked this
  page recently, so no new check was used."); a check that used one is now said too, at the end. With an older server,
  the same words without the count.
- **The free quick check, always on offer.** Under "Check this page" (a deep check, which uses a check, a free deep
  check first) the popup now has a plain "Quick check (free)" button, with "Reads this page only, by Unfret's rules."
  under it, before every check and not only once the checks run out. Without a pass it works too: the quick check goes
  without a sign-in, as the server allows (backend 0.13.0), while "Check this page" waits for a pass. Out of checks,
  or with only free deep checks left while they're paused for the day, the main button is the quick check as before,
  and the second one isn't shown. Under a quick result the "A deep check also looks at…" suggestion still offers the
  deep check; without a pass its "Get checks" leads to the free checks (or buying checks, in a browser that had them).
  When a check finishes, the focus goes to that suggestion's button or to "Check this page". Too many quick checks in
  a minute (429) now say so instead of "The check failed". The hint under the buttons says "A deep check uses one
  check." instead of "One check per page.", and signed out "…or sign in for a deep check." The consent screen, the
  privacy statement and the store's privacy texts name the new button.
- **No more intro codes** (backend: intro codes purged). The gift code field takes only gift codes (`ufi_…`): a former
  intro code such as FRIENDS gets "That doesn't look like a gift code: they start with ufi_. Check it and try again.",
  as on the website, without asking the server. The messages for `INVITE_NOT_FOR_THIS_ACCOUNT`, `INVITE_ENDED` and
  `INTRO_DAILY_CAP`, which the server no longer sends, are gone. A code from your own pack (403 `INVITE_OWN_PACK`)
  now says "This gift code came with your own pack: give it to a friend." instead of "That gift code didn't work";
  the monthly limit, unknown and used codes are worded as before.
- **Store images for this release** (not part of the extension package): the promo tiles say "Check before you
  pay.", the website's tagline, instead of "Shop without the worry.", and the marquee's line names fake sellers on
  marketplaces first. The screenshots' results were checked again on dev.unfret.net (dates as the server now writes
  them, "November 18, 2026"; "Prices, delivery and returns" as the area's name) and the screenshots rendered from
  them, with the popup as it now is (the "Quick check (free)" button, what the check cost); they differ from the ones
  submitted with 0.12.0.

## 0.12.0 (2026-11-18)

- **The seller on Amazon's current offer box, in every language** (backend: the same fix): a combined label
  ("Verzender / Verkoper", "Shipper / Seller", "Expéditeur / Vendeur") fills both the seller and where it ships
  from, and the seller and shipper labels of de, fr, it, es, pl, se and tr are known. Four new made-up parity
  fixtures (nl, en, se, fr) and `test/seller-labels.test.ts`.
- **The brand from Amazon's byline, in every language** (backend: the brand from a marketplace byline): the
  byline's phrase is taken off ("Visit the X Store", "De X Store openen", "Besuche den X-Store", "Visiter la boutique
  X", "Marca: X", in en, nl, de, fr, it, es, pt, pl, se, tr and ja), as is a store word hyphened on ("X-winkel");
  the product's structured brand comes first (JSON-LD, the overview and detail tables' brand row, the byline link's
  brand filter); and a name that reads like a sentence or a store link is sent as no brand. `src/extract/brand.ts`
  is a line-for-line port of the backend's `facts/brand.py`; four new made-up parity fixtures (nl, fr, se) check
  both give the same brand and seller.
- **The result card**, as on the website and the Android app (backend: the result card): the same product sold
  elsewhere first, with both photos ("Looks like the same product, sold elsewhere for $X", from Unfret's image
  index, photos only through the API's own thumbnail proxy); each finding with its source ("Source: Domain registry
  (RDAP)"); "What you can do", one suggested next step; "What we checked", area by area, ticked, marked or not
  checked and why; a clean result says "Nothing worrying in 14 checks." Results without these fields (an older
  server, a cached result) look as before. "This is wrong" is now "Wrong result?", and a "Your shop? Object to this
  result" link opens the site's `/objection`. The share preview shows the card too.
- **One gift code a month.** A pass or wallet that already redeemed a gift code this calendar month is refused with
  429 `INVITE_MONTHLY_LIMIT` (backend B5); the popup and settings now say "You've already used a gift code this
  month; this one still works from December, or give it to someone else." (the month from `metadata.next_month`;
  "next month" without it) instead of "That invite didn't work". The help text under the code field says a gift code
  adds 5 checks to the pass or wallet in use, one a month, and not one from your own pack.
- **The page address a check sends is cleaned first** (security audit L8): without its fragment (`#…`), a user name
  or password, `;jsessionid=` in the path, and query parameters that are about the visitor rather than the product:
  tracking and referral parameters (`utm_*`, `hsa_*`, `gclid`, `fbclid`, `msclkid`, `mc_eid`, `igshid`, `ref`, `ref_`,
  affiliate tags, Amazon's search and placement trail, …), sessions and tokens (`sid`, `PHPSESSID`, `token`, …),
  `email`, and any parameter whose value is an e-mail address or an Unfret pass. What picks the product or its variant
  (`id`, `variant`, `th`, `size`, …) stays, as it was written. Relative links on the page (policy pages, photos) are
  resolved against the cleaned address too. The lists are the backend's (`result_cache.is_tracking_param`, from
  backend 0.13.0), copied by `make parity` into `test/fixtures/url-params.expected.json`, so the server keys an
  address the same whichever client sent it.
- **A reinstall without browser sync gets no second round of free checks.** Removing the extension wipes its
  `storage.sync` note when the browser doesn't sync, so the extension no longer makes its pass before the welcome page
  opens: it opens `/welcome?setup=1`, which tells it (a yes or no, through the welcome page's content script) whether
  the website's own note in this browser (the link checker's) says it had its free checks, and only then makes the
  pass, with free checks if neither note says so. The page then shows "You have 5 free checks", or says why the pass
  came without them, and a pass made with free checks sets the website's note too. The popup's "Get your free checks"
  opens the same page; it makes a pass by itself only when this profile's own note already rules the free checks out
  (an install that couldn't reach the server). A smoke test removes the extension and installs it again in the same
  profile.
- **Store texts for 0.12.0**: the listing's "How you pay" (5 free deep checks on install, then free quick checks;
  packs of 25 ($6, $5 with crypto) or 100 ($20) bought on unfret.net by card or crypto; gift codes of 5 checks, one
  per 25 checks bought, for any pass but the buyer's own, one a month), the accuracy page, "no
  affiliate links to shops", and the reviewer notes (the free checks on install; the test key only as a fallback, in
  the settings). The privacy statement and the store's privacy texts say what the address loses and what the welcome
  page tells the extension.

- **The privacy statement (`PRIVACY.md`) and the store's privacy texts match 0.12.0**: the free pass made on install
  (its proof-of-work request), the Unfret pass and its backup code in the settings, the free-checks note in
  `storage.sync`, every request the extension makes and when (the balance when the popup opens, reports, phone
  sign-in, the affiliate note), what stays in memory only, the hand-off rules with the extension's own confirmation
  window, and gift codes as the server now keeps them. The button is "Check this page", and questions go to
  hello@unfret.net.

- **A pass or wallet sign-in from unfret.net is taken only when you meant it.** Without an account yet, the extension
  takes a pass from the checkout page, or a wallet sign-in from the connect page, only right after a click on that
  page, or in a tab the extension opened itself (from the popup, the settings or after installing; for an hour, so a
  card payment's return still signs in by itself). Otherwise the page gets `needs-click` and shows a button. Signed
  in with another pass or wallet, the extension no longer switches when the page says the user agreed: it asks in a
  small window of its own, naming both accounts (and, for its free pass, that the free checks left come along), and
  only "Use the new pass" there switches; the page hears `confirm`, then `signed-in` or `kept`. A wallet sign-in
  from `/connect` follows the same rules (a renewed sign-in of the same wallet is taken as before); the connect page
  hears the new statuses as `{type: "unfret-session-status", status}`. The pages only take these from exactly
  `/checkout` and `/connect`, not from longer paths that start the same. The website's pages show the button and
  the "confirm in the Unfret window" step from the next backend release on; older pages still work, showing "no extension"
  where a click or the window is needed.
- **No pass or backup code in an address the extension opens.** The popup and settings open Unfret pages through
  the background, and every address the extension opens or links to (a shared result's link too) loses query
  parameters and fragments that carry a pass (`ufk_…`) or backup code (`ufr_…`).
- **Signed out, the popup offers your free checks.** Its main button is "Get your free checks" ("Get your 5 free
  checks" once the price list says how many): it makes the free pass as installing does, with free checks once per
  browser profile; when this browser had them, it says so and the button is "Buy checks". If the server has none to
  give today, the popup says so. "Sign in with an Unfret pass or wallet" stays the second choice, and "Have a code?"
  is a small "Have a gift code from a friend?" link (intro codes are retired; gift codes work for any pass but the
  buyer's own). The popup no longer says "Get your first checks with a code or by card".

- **The four verdicts in the website's words**: Looks fine, **Worth a look**, **Think twice** and **Serious
  concerns** (they were Looks fine, A few things to check, Some warning signs and Many warning signs). The popup
  shows the server's words as before; these are the words it shows when an older server sends no verdict, and the
  store listing's. The badge's symbols and colours are unchanged.
- **A verdict below "Looks fine" always names a reason.** The server always sends one; a result without any (from
  an older server) shows "Several small signals" instead of a verdict on its own.
- **"Unfret pass" and "backup code"**, as on the website: the popup and the settings page say "Unfret pass" where
  they said "API key" ("Sign in with an Unfret pass or wallet", "Paste your pass", "Use this pass"), and a pass's
  "backup code" where they said "recovery code". A pass is named by its ID as the site shows it: "Using Unfret pass
  ABCDE-FGHIJ". Only the words change: the key, how it is stored and what is sent stay the same.
- **"Gift code"**, as on the website: the popup and the settings page say "Have a gift code?" and "Gift code" where
  they said "Have an invite or intro code?" (placeholder "ufi_…"), and the messages after a code say "gift code"
  where they said "invite". Only the words change: the field still takes a retired intro code, which the server
  answers as ended.
- **The popup and the settings page look like unfret.net**: its green, its calm verdict colours (each verdict with
  its own: "Think twice" is no longer the same red as "Serious concerns"), its typeface (Figtree, bundled with the
  extension under the SIL Open Font License: no fonts or anything else are loaded from elsewhere), drawn signs instead
  of typed ones (Android showed ⚠ as a colour emoji) and the site's light and dark themes.
- **What matters now comes first.** A running check, its result or what went wrong is at the top, then the button,
  then the account; signed out, getting started comes first. After a result, checking the page again is a plain
  button under it rather than the biggest thing on screen. Before the first check is agreed to, the consent screen
  is the whole popup. Reasons are small cards with their tone on the edge, as on the site; "No check was used" sits
  under the headline. Signed out or out of checks, the account and the main button say so once, instead of a red card
  repeating them. The settings page's server field (for development) is folded away.
- **On a phone** (Firefox for Android shows the popup as a page): the popup takes the phone's width instead of a fixed
  360 px, every button, link and choice is at least 44×44 px, fields use 16 px text (no zooming in on focus), and
  nothing scrolls sideways at 360 px. A smoke test renders the popup and the settings page at 360×740.
- **Keyboard and screen readers**: buttons that were links are buttons; the verdict is a heading; a result, a running
  check or a problem is announced once instead of the whole result being read again on every change; opening the
  consent screen, the report form, a share preview or the sign-in choices moves the focus there, and agreeing to the
  consent moves it to the next step; "About & privacy" says whether it is open; a refused pass or code marks its
  field. Colours meet WCAG AA (the main button's white text is on a darker green than the site's, 6:1), fields have a
  visible 3:1 edge, and the one animation (the checklist's waiting dot) is off with reduced motion.
- **The Unfret test shop can be checked** (`/test-shop` on the site the extension uses: unfret.net, or dev.unfret.net
  for Unfret Dev), its product page and its checkout: it is a made-up store with every trick Unfret catches, for
  demos and trying Unfret out. Unfret's other pages (checkout, sign-in, welcome, …) still can't be checked.
- **Fixed: "Buy checks" appeared seconds after the popup opened** in a fresh browser. It waited for the price list
  (`/v1/pricing`), which the popup asked for only after reading its settings and the tab, and which on a cold
  connection costs a DNS lookup, a TLS handshake and the server's live SOL price; it was also the wrong question (it
  says whether crypto purchases are on, while cards work without them). The popup no longer asks for it: "Buy checks"
  and "Get more checks" show at once, and the checkout page says if buying is off. The same wait could leave "Buy
  checks" out of the "no checks left" message for good.
- **Fixed: out of checks on a page that can't be checked**, the hint said "This page can't be checked." under a "Get
  more checks" button. Out of checks, the button gets more checks on any page, so the hint now says "You have no
  checks left."; once there are checks again, it says the page can't be checked. While a check runs, the hint says
  the popup can be closed.
- **Free checks on install.** Unfret makes itself an Unfret pass when it's installed (no code, no account, no
  purchase) with 5 free deep checks, and the welcome page says "You have 5 free checks" and leads straight to
  checking a page; the popup says the same. A reinstall in the same browser profile gets a pass without free checks
  (a flag in `storage.sync`). Offline at install, the popup tries again when it opens. The pass's backup code is in
  the settings page, to save if you add checks to it.
- **An affiliate's link counts for the pass made on install.** When an affiliate's link (`unfret.net/?ref=CODE`)
  brought the user, the welcome page hands the code to the extension (a content script on `/welcome` only, like the
  checkout's), and the extension tells the server once with its own pass (`POST /v1/affiliates/attribute`), so the
  first pack bought on it gets the affiliate bonus. Nothing else is read from the page or sent with it.
- **Quick checks are free.** With no checks left, the button reads "Quick check (free)" (instead of "Get more checks"): the rules-only check of the
  page itself. While today's free deep checks are used up for everyone, the popup says "Free deep checks are back
  tomorrow" and a check becomes a quick one, saying why. Buying checks stays the "Buy checks" button.
- When the website hands the extension a bought pass while it uses its own free pass, the page says so, and on a
  switch the free checks left move to the new pass (`POST /v1/keys/move-free-checks`).
- Version 0.12.0. Needs backend 0.13.0 or later (`minBackendVersion`: the welcome page that makes the free pass, the
  extension hand-off answers, free passes, affiliate codes); production runs 0.12.0, so the backend release goes
  first, and the store workflow's order guard refuses a submission until it has.

## 0.11.0 (2026-11-16)

In short, since 0.10.0 (and for Firefox, whose store still has 0.9.1, also everything in 0.10.0):

- **Marketplace ads and service providers.** When you check a private seller's ad (Marktplaats, 2dehands, eBay,
  Vinted, Craigslist, Facebook Marketplace), Unfret now reads the ad and what the platform shows about the seller's
  account, never the seller's name. On a service provider's site or platform profile (a plumber, a locksmith; Werkspot,
  Thumbtack, Angi and others) it reads the business details the provider publishes: addresses, phone numbers, licence
  and KvK numbers, testimonials. Only when you click "Check this page", as always. What the server does with them
  depends on it having those checks switched on.
- **Business addresses kept, yours stripped.** A business's own address (its contact or imprint section) is now sent;
  your own details (account menu, delivery and billing addresses, forms) are still removed in the browser, and an
  account or checkout page sends no text at all.
- **A key from the website signs Unfret in by itself.** When the checkout page shows you a new key (an intro code,
  a card payment, a key recovery, "Make a new key"), it hands the key to the extension, which signs in with it: no
  copying and pasting. Signed in with another key or a wallet, the page asks first and nothing changes unless you
  agree. A new content script on `unfret.net/checkout*` (Unfret Dev: `dev.unfret.net/checkout*`) does this; it reads
  nothing else from the page and answers only with a status. Same host as the sign-in relay, so no new install
  warning. The privacy statement and the store's privacy notes say so.
- **A welcome page after installing** (`unfret.net/welcome`, once, never after an update): use a code, buy checks, or
  sign in with a key you have.
- **One next step in the popup.** Signed out: "Get started" (the welcome page), with the sign-in choices behind "Sign
  in with an API key or wallet"; after an expired sign-in the choices show at once. Out of checks: "Get more checks"
  in place of "Check this page"; signed in, "Get started" stays out of the way. Signed in with an API key, "Buy checks" and "Get more checks" (popup and settings)
  open that key's own top-up with its ID filled in (`/checkout?mode=topup&key_id=…`, never the key itself); they used
  to open the page that makes a new key.
- **"Have a code?"** When you aren't signed in, the popup and the settings page link to the website's one-step code
  page (Unfret Dev: dev.unfret.net): it makes you an API key with the code's checks and signs Unfret in with it. The
  in-extension "Have an invite or intro code?" stays for a new key or wallet.
- **The consent screen says so** (one new line about ads and service providers) and is asked once more
  (`CONSENT_VERSION` 2). Your sign-in stays; nothing is checked until you agree again.
- **Firefox** gets intro codes and "API key" as the first sign-in option for the first time (both from 0.10.0).
- **Privacy statement corrected:** product photos are fingerprinted on Unfret's own server, not sent to Google Cloud
  Vision.
- Needs backend 0.11.2 or later (`minBackendVersion`: the welcome page and the key hand-off; the page data needs
  0.10.6); production runs 0.11.1, so the backend release goes first. Details of each change below.

- **Parity fixture for a Houzz page without the provider** (`service-houzz-frame`): both sides read no profile and
  no reviews from it, which the backend now answers with "not analysed" (no check used) instead of "a few things to
  check" about nothing. The walmart expectations already match backend main (no countdown: `timers` is `[]`), so a
  regeneration changes nothing else
- **bol.com seller names without their rating label**: the seller block reads "Verkoop door Light Gallery NL
  beoordeeld met een 8,5", and the seller came out as "Verkoop door Light Gallery NL beoordeeld met een". The label
  before the name and the rating after it are dropped, and the page text is only a fallback when the offer's JSON-LD
  names no seller. A "Bedrijfsgegevens" or "Company details" link counts as the shop's imprint page. Both in parity
  with the backend; new parity fixture `bolcom-partner-rating`
- **Service platform profiles read as the platforms write them**, in parity with the backend: "4.5 ★ uit 160
  beoordelingen" is a 4.5 from 160 reviews (it was read as a 1 from 60), and "★ (350 reviews)", "4.9 ★★★★★ (143)",
  "312 verified reviews", "Years in Business: 15", "Responds within about 2 hours", "Reageert meestal binnen 2 uur",
  "356 klussen via Werkspot" and "KvK-nummer gecontroleerd" are read; "No reviews yet" / "Nog geen beoordelingen"
  is zero reviews. **HomeGuide** is a known platform (`homeguide`), and Houzz's "Best of Houzz" and "Verified
  License" are badges. A town called Evergreen in a page script is no longer a countdown. New parity fixtures for
  Werkspot (new and established), HomeAdvisor, Houzz, HomeGuide and a Dutch locksmith call-centre page

- **Marktplaats and 2dehands ads read from the ad's own JSON** (`window.__CONFIG__` in the page), in parity with the
  backend: bidding, pickup or shipping, the platform's payment protection, the date placed, the town, the category,
  the price and the whole photo gallery, and the account (private or business, how long on the platform). The same
  JSON names the seller and links their profile: only the listed fields are copied out of it, so no name, id or
  profile link is ever kept or sent (the header's JSON, which describes the visitor, isn't read). New parity fixture
  `p2p-marktplaats-config`; the parity test and `make parity` count "on the platform for 4 months" from a fixed day

- **Addresses written out in a footer or contact block** (a house number, street and ZIP, or a street, number and
  Dutch postcode) are read into `addresses` too, in parity with the backend, so a service company with several branch
  addresses in its footer is no longer told it shows none; a licence number with a dot (`#MP.00188386`) is read as
  one. Still only from the business's own areas, never from forms or the visitor's account. New parity fixture
  `service-footer-addresses`
- **Automated store submission.** "Release to the extension stores" now also submits the packages it builds
  (`scripts/store-publish.mjs`, plain HTTPS, no new dependencies): the Chrome zip to the Chrome Web Store item for
  review through the API v2, authenticated with the owner's OAuth client and refresh token (`CWS_CLIENT_ID`,
  `CWS_CLIENT_SECRET`, `CWS_REFRESH_TOKEN`, `CWS_PUBLISHER_ID`; `scripts/cws-refresh-token.mjs` gets the token once
  into `~/kroshtan_secrets`) or a service account linked to the publisher (`CWS_SERVICE_ACCOUNT_KEY`), and
  the Firefox zip as a new listed version on addons.mozilla.org through the API v5 (JWT from `AMO_JWT_ISSUER`,
  `AMO_JWT_SECRET`) with the source zip, Firefox desktop only. New inputs: `stores` (both, chrome, firefox, none) and
  `dry_run` (default on: build, check and print every store request without secrets; nothing is attached, tagged or
  uploaded). Each store is its own step, skipped with a notice without its secrets, and a version a store already has
  is left alone. **Order guard:** `minBackendVersion` in `package.json` (0.10.6, the first backend release after 0.10.5, with the
  foundation for p2p and service pages and the service providers' facts) must be at most the `version` https://unfret.net/v1/health reports, or
  nothing is submitted. `store/SUBMIT.md` and `store/AMO.md` describe the one-time credentials and the new release
  steps.
- **Testimonials and service platform profiles** (in parity with the backend, `make parity`): `testimonials` is now
  `{text, name, rating, posted}`, from the company's structured data (its `review`s) or elements marked as one
  testimonial or review (and Review microdata), never from forms or account areas and not on a product page; the name
  only as the site prints it. On Werkspot, Thumbtack, Angi and the other service platforms, `seller_profile` (with the
  new `years_in_business`) comes from the profile's structured data and the platform's wording outside the visitor's
  areas (a logged-in visitor's own "member since" is skipped), and the platform's reviews go into `reviews` without
  names. New parity fixtures: NL and US service sites (an established company and a doorway-style locksmith each) and
  Werkspot, Thumbtack and Angi profiles. The privacy policy says what is read from service pages. Needs a backend
  with the service providers' facts (an older one rejects testimonial objects)
- **Peer-to-peer ads are read** (`src/extract/p2p.ts`, a port of the backend's `facts/p2p.py`, in parity): on
  Marktplaats, 2dehands, eBay, Vinted, Craigslist and Facebook Marketplace the extension fills `listing` (price
  handling, condition, category, listing date, location, delivery, the platform's payment protection, the contact
  methods and payment requests the ad text mentions, and the ad's own text as `listing.description`) and
  `seller_profile` (seller type, member since, rating and count, badges, other ads, reply time). Never the seller's
  name. Facebook Marketplace needs a login, so the extension is the only way to check it; its areas are found by
  their headings. Parity fixtures for each platform; the backend's results for ads need its expansion classes on.
- **Page facts for more kinds of pages** (kept in parity with the backend's extractors, `make parity`): public product
  IDs (GTIN/EAN, MPN, ASIN), payment methods mentioned, the phone numbers (typed: mobile, local, national, toll-free,
  premium), e-mail addresses (own domain or webmail) and addresses a business publishes, "since 1998" claims, business
  name and legal form, KvK and US licence numbers, certification, pricing and response-time snippets, cities served,
  same-site links and Organization/LocalBusiness data; plus empty `seller_profile` and `listing` for the platform
  readers to come. The platform is recognised on eBay, Marktplaats, 2dehands, Vinted, Craigslist, Facebook, Werkspot,
  Thumbtack, Angi, HomeAdvisor, Checkatrade, TaskRabbit, Bark, Houzz and MyHammer. On the classifieds platforms the
  seller's name is dropped (also from the offer's structured data). Needs a backend that knows the new platform values
  (an older one refuses them): release only after the backend.
- **Addresses: keep the business's, strip the visitor's.** The page text used to lose every element marked as an
  address. Now an address is kept where the business publishes its own (a contact, legal or imprint section,
  Organization or address microdata) and stripped everywhere else, including a plain `<address>` outside such a
  section; checkout, billing, delivery-address, login and user-menu areas are stripped too, and an account or checkout
  page sends no text at all. The business facts follow the same rules. Tests cover a logged-in shop page, service
  company pages and a classifieds ad (`test/privacy.test.ts`).

## 0.10.0 (2026-11-15)

- **Intro codes.** "Have an invite or intro code?" also takes the named codes Unfret hands out (FRIENDS, DEV, …):
  3 to 24 letters or digits, in any case, sent upper case. They work like invites (new accounts only, one per
  account) and add their own number of checks; the server's new refusals ("This code has ended", today's free
  checks are gone) are shown in its own words.
- **API key first.** The popup's sign-in buttons start with "API key", then the wallets, matching the website
  (card payments go to an API key).

- **Firefox (addons.mozilla.org).** The store workflow, now "Release to the extension stores", also attaches the
  Firefox zip and the source zip AMO asks for (`git archive` of the release commit; `npm ci && npm run build` rebuilds
  the Firefox zip byte for byte), with one SHA256SUMS for all three, replaced when a package is added to an older
  release. `store/AMO.md` has the submission steps, listing texts and reviewer notes. Node is pinned to 22 (`.nvmrc`,
  `engines`). Version 0.9.1's Firefox and source zips were attached to its release by hand, built the same way.

## 0.9.1 (2026-11-10)

- **Unfret moves to unfret.net.** The extension talks to https://unfret.net (Unfret Dev to https://dev.unfret.net),
  its host permission and the sign-in page's content script follow, the self-hosted channel updates from
  `unfret.net/extension`, and the store texts, privacy statement and first-run notice name the new host. The old
  names redirect to the new ones, so 0.9.0 keeps working until it updates.

## 0.9.0 (2026-11-10)

- **Share this result.** Under a finished check, "Share this result" shows exactly what the public page will contain
  (the server's preview: product title and link, shop, day, verdict; no score, no quotes from the page) and the
  server's notice, and only "Share" makes it. Both requests go without Authorization, so the page at `/r/<id>` names
  no account. The popup shows the link with "Copy link", and the delete code once with what it's for ("Copy delete
  code"); both stay with the tab's result in session memory until the tab moves on. Refusals (too old, checkout page,
  not shareable, too many) are explained in plain words.
- **Have an invite?** In the popup's account section and on the settings page, when signed in: enter an invite code to
  add its 3 checks to the account in use (a new wallet or a key that never had checks). The server's reasons for a
  refused code are shown as it words them; an expired sign-in signs out. The code is sent once and never stored.
- **Invites in the listing.** The store text says each pack comes with invites to give away (25 + 1 invite of 3
  checks, 50 + 2, 100 + 4). The codes themselves are shown once by the website's checkout page after payment:
  purchases happen there ("Buy checks" opens it), not in the extension.
- **English only.** The Dutch translation and the translation machinery are gone (`_locales`, `chrome.i18n`, the
  language switch): all text is in the code and pages, in English, and the extension always asks the API for English.
  What the server writes about a page is shown as it comes. The manifest's description is plain text, and the Dutch
  store listing is removed.
- **Copyright lines.** Page facts carry the footer's copyright lines (`copyright_lines`, up to three: "© 2026 Acme
  Outdoor LLC. All rights reserved."), as the backend's own extractor does, so the server can name a US shop's company
  when it's only in the footer. A copyright line never counts as an imprint. `make parity` runs the renamed backend
  again (`unfret.facts`).
- "Have an invite?" is hidden for an account that has had checks, where no code would be accepted (the server's new
  `invite_eligible` in `/v1/credits`; shown as before when a server doesn't send it).
- The connect page's sign-in message is also accepted under its new name, `unfret-session` (answered with
  `unfret-session-received`), so the site can switch to it once this version is in use; `veridex-session` keeps
  working until then.
- Privacy statement and store privacy practices: shared results (public, 90 days, no account attached, delete code)
  and invites (not linked to the buyer).
