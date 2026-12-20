# Unfret privacy notice (browser extension)

_Last updated: November 30, 2026._ This is a short notice for the browser extension. The full and authoritative
privacy policy is at <https://unfret.net/privacy>; where the two differ, that page applies.

Unfret is made by Kroshtan (Floris van Beers, the Netherlands). Questions: [hello@unfret.net](mailto:hello@unfret.net).

## Free, with no account

Checks are free. There is no account, no sign-in and no pass, and a check carries nothing that names you or your
device. Before a deep check, the extension fetches a small puzzle from `unfret.net` and solves it in your browser (a
proof of work, a few seconds of computing that keeps free checks fair); the puzzle names nothing either.

## What a check sends

Nothing, until you click **Check this page** or **Quick check (free)**. The extension can read a page only after you
click its toolbar button on that page (the browser's `activeTab` grant, for that one tab); it runs on no page by
itself.

Then it sends to the Unfret API (`unfret.net`, hosted in the EU):

- the page address, without what in it is about you: the part after `#`, tracking and referral parameters, sessions,
  tokens and e-mail addresses (what picks the product or its size or color stays);
- the product facts (title, brand, seller, price, ratings, reviews, shop policies, payment methods shown) and the
  page's visible text;
- on a service company's site or a provider's profile, what the business publishes about itself; on a private
  seller's ad, the ad and what the platform shows about the account, **never the seller's name**;
- for a deep check, the puzzle's answer;
- for a deep check, which add-ons (Environment, Ethics, Data) you turned on in the settings: three on/off switches,
  off unless you turn them on, never stored. With **Data** on, the server also reads the shop's own privacy policy
  (the shop sees the server, not you). What each one sends where is at <https://unfret.net/privacy>.

Account menus, greetings, forms, checkout, billing and delivery areas, and any address that isn't the business's
own, are removed in your browser first. Of the shop's own sign-up forms (a newsletter, a "free gift" or discount
pop-up, outside checkout, account and login areas) and its cookie banner, only what they ask for is sent: the kinds of
details each form asks for, its checkboxes as the shop ticked them, its privacy, terms and unsubscribe links and the
visible text the shop wrote around it, and the cookie banner's text and buttons. **Never what you typed or ticked.** The server keeps no copy of the pages you check and nothing that links a
check to you. What it keeps about pages (anonymous price, review, photo and shop fingerprints) is described at
<https://unfret.net/privacy>.

Only when you ask for it, the extension also sends:

- **Share this result**: the result and page address, after a preview of exactly what becomes public. The shared page
  never says who checked; you get a delete code, shown once.
- **Wrong result?**: your report (the level you think is right, the findings you marked, an optional comment) with
  that check's page and result. A report never keeps who sent it.
- **Count my reports** (off unless you turn it on): a random **contributor key** made in your browser goes with your
  reports, never with a check, so Unfret can count how many of your reports agreed. Turning it off deletes your
  contributor profile and the key.

When the popup opens, it asks `unfret.net` whether free deep checks are paused, without anything about you. Result
photos load from Unfret's own server only. No analytics, no trackers, no third parties.

## What is kept in your browser

- In `storage.local`: which version of this notice you agreed to, your settings (including which add-ons are on)
  and, only with **Count my reports** on, your contributor key.
- In session storage (cleared when you close the browser): the results of the tabs you checked.

Versions before 0.14.0 kept an Unfret pass (with its backup code) or a wallet sign-in, and a note that this browser
had its free checks. The extension deletes all of that when it updates, starts or opens, and never sends it.

Uninstalling the extension removes everything it kept in your browser.

## Donations

"Support Unfret" opens Unfret's donation page in a tab. A donation buys nothing and is not linked to anything the
extension does.
