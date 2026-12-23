# Demo of `withCssTransition` and `cssTransition`

A gallery that opens a picture, for pull request #1461. This branch holds only the
demo. It has no pull request and is not meant to be merged.

- `index.html` is the whole page in one file: styles, pictures, app and packages.
  Do not edit it, `node build.mjs <folder with esbuild>` writes it.
- `app.tsx`, `photos.js`, `style.css` and `template.html` are its sources.
- `builds.js` pins the commit and the SHA-256 of the packages that CI published. The
  build refuses other bytes, and the page names the commit.
- `check.mjs` opens the public address as a visitor in Chromium and WebKit.

Public address, always the latest version of this branch:
https://htmlpreview.github.io/?https://github.com/reatom/reatom/blob/explore/css-transitions/index.html

The preview host writes the file into its own page and runs scripts as classic
scripts. So the page has no modules, no other files, and does not read `location`.
A push can take about five minutes to appear there.
