# Demo of `withCssTransition` and `cssTransition`

A gallery that opens a picture, for pull request #1461. This branch holds only the
demo. It has no pull request and is not meant to be merged.

- `app.tsx` is the whole app, `app.js` is its compiled copy (`build.mjs`).
- `builds.js` pins the commit and the SHA-256 of the packages that CI published.
  `boot.js` downloads them and refuses other bytes.
- `check.mjs` opens the page as a visitor in Chromium and WebKit.

Public address, pinned by the commit of this branch:
`https://rawcdn.githack.com/reatom/reatom/<commit>/index.html`.
The host first shows its own page: click "Open the page".
