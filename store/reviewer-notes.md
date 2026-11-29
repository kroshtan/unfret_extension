# Chrome Web Store and Edge: test instructions for the reviewer

Since 0.14.0 checks are free with no account, so no test key is needed.

## Chrome Web Store: Test instructions (paste)

The dashboard's "Test instructions" field takes at most 500 characters; this block is 488. Keep it under 500 when
it changes.

```
Free: no account, sign-in or key needed.
1. Install, click the Unfret icon, then "I agree".
2. Open https://unfret.net/test-shop (a made-up shop with common tricks) or any Amazon product page.
3. Click the icon, then "Check this page". After a few seconds of proof of work, a risk level from 0 to 4 with its reasons appears in 10-30 s.
4. "Quick check (free)" gives a faster result from the page alone.
Nothing is read or sent until a check is clicked. Privacy: https://unfret.net/privacy
```

## Edge notes for certification (paste)

Microsoft Edge Add-ons allows more in its "Notes for certification" ([EDGE.md](EDGE.md)), so it takes the longer
block:

```
Unfret is a consumer protection check. When you click its toolbar button, it checks the page you're on (a shop, a
product page, a second-hand ad or a service provider's site) and answers with a risk level from 0 to 4 and the
reasons behind it. Checks are free; there is no account, sign-in or key, so nothing needs to be set up for this
review.

1. Install the extension and pin it to the toolbar.
2. Click the Unfret icon and read the first-run screen, then click "I agree".
3. Open a product page, for example the Unfret test shop https://unfret.net/test-shop (a made-up shop with the
   tricks Unfret catches) or a product on https://www.amazon.com, click the Unfret icon, then "Check this page".
   The extension first does a few seconds of computing (a proof of work that keeps bots from using up the free
   checks), then the result appears in 10-30 seconds: a risk level from 0 to 4 in plain words, with its reasons.
4. "Quick check (free)" under the main button gives a faster result from the page alone.
5. Optional: under a result, "Wrong result?" lets you pick the level you think is right and mark reasons as wrong
   or missing, then send a report.

Nothing is read or sent until "Check this page" or "Quick check (free)" is clicked.
Privacy statement: https://unfret.net/privacy
```
