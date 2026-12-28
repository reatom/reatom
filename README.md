# Previews of open pull requests

This branch holds runnable previews and nothing else. It has no pull request and
is not meant to be merged. All results here are explorations.

## Addresses

Each preview has one HTML entry point. Its public address is

    https://htmlpreview.github.io/?https://github.com/reatom/reatom/blob/explore/previews/core/<number>.html
    https://htmlpreview.github.io/?https://github.com/reatom/reatom/blob/explore/previews/gallery/<number>.html

**Nobody renames or moves these files.** The addresses name the branch, stand in pull
requests and in a discussion, and must stay the same for ever. A new version of a
preview replaces the file. The page itself names the pinned commits of its builds.
GitHub can serve the old file for about 5 minutes after a push.

htmlpreview runs scripts as classic ones. It has no modules, no relative addresses and
no query for the page, so only the built files work there.

Links from before this change contain a commit of this branch and still work:
`https://rawcdn.githack.com/reatom/reatom/<commit>/core/index.html?pr=<number>`. For
them, `core/index.html`, `gallery/index.html` and `gallery/builds` stay. Do not use
this form for new links: that host shows a page of its own first.

## Before / after page for `@reatom/core`

`core/<number>.html` runs the same scenarios on a base build and on the
build of the pull request. Runtime checks also run against the shared build of #1462. Each build runs in its own iframe, because copies of
`@reatom/core` 1001.x on one page share `globalThis.__REATOM`. An iframe downloads
the package that CI published for a commit, checks the SHA-256 of `dist/index.js`,
and imports exactly these bytes. A link on the page runs the first build on every side
and shows the noise.

Browser times are only a demonstration. The measurements are in the artifacts of
the pull requests.

### Add a pull request

1. Get the pinned hash: `scripts/pin.sh <full commit>`.
2. Add `core/prs/<number>.js`. It exports `title`, `summary`, `artifact`, `builds`
   and `scenarios`. The builds are compared from left to right. See
   `core/prs/1429.js` for both kinds of scenario:
   - `time(core)` prepares a graph and returns `run(n)`, which does `n` operations.
   - `check(core)` returns `{ value, ok, text }`, also as a promise. Use it for a
     bug fix: `ok` says if the behaviour is right.

   `demo(core, libs, root)` is optional. It draws a live example in both iframes and
   returns `steps`, the buttons that act on both sides, and `stop`. `demoOrder` lists
   the buttons that the check presses. A number after a button is an extra wait in ms.

3. Run `node scripts/build-core.mjs <number>`. It writes `core/<number>.html`. After a
   change of `core/app.js`, `core/frame.js` or `style.css`, run it without a number.
4. Check it, commit it with the source, and push. Other threads push here too: fetch and
   rebase first, and never force.

`core/demo.js` has `draw()` for live examples that are only text.

The first two builds of each runtime comparison travel with the page. The third
uses `core/combined.json`. This file pins the commit and the SHA-256 of each
uncompressed package. The browser requests only the files that the page needs.

For a new combined build, prepare core, JSX and the adapters with locked dependencies
as described below. Run `node scripts/pin-combined.mjs <full commit>` once.
Check each runtime page at both widths. In `core/results.json`, record the base
and combined commits, included PRs, and each PR commit with its four counts
(v1001, PR, combined, total). Give a reason for each difference between PR and
combined. Run `node scripts/build-core.mjs 1462` to build the overview.
It checks the commits and scenario counts against the source and links to the
runnable pages. It embeds no package code.

If a scenario can freeze its thread, run it in a worker and stop the worker after a time
limit. `libs.coreUrl` is the address of the verified build of the side. See
`core/prs/1475.js`.

If a scenario leaves something behind in its side, set `reloadToRepeat: true`. Then
“Run again” loads the page again.

### Include both core builds in the page

For a comparison that runs without package downloads, see `core/prs/1496.js`.
At each pinned commit, install dependencies with the frozen lockfile. Run
`npx tsdown` in `packages/core`. Record the SHA-256 of `dist/index.js` before
compression. Use `gzip -n -9 -c dist/index.js` to write the file to
`packages/core/<full commit>/index.js.gz` on this branch. Keep the base path
and hash in `core/embedded.js` and the PR path and hash in its scenario.
The page decompresses each file and checks its hash before import.

For an adapter with unchanged core, build both packages at each commit with
`npx tsdown` in each package directory. From this branch, run
`node scripts/bundle-adapter.mjs <checkout> <full commit> <adapter>` for each
build. The script checks the core bytes and bundles the adapter with the UI
library from the lockfile. Pass the printed paths and hashes to
`compareAdapters` as in `core/prs/1499.js` or `core/prs/1500.js`.

### Packages that CI does not publish

CI publishes only `core`, `react`, `jsx` and `vite`. For another package:

1. `scripts/build-package.sh <clean checkout> <commit> <package> <file>` builds one file
   from the source of this commit with its lockfile, for example `lit index.js` or
   `preact signal.js`. It writes `packages/<package>/<commit>/<file>` and prints the
   SHA-256. Do it for the base and for the pull request.
2. Name the file and the hash in `built` of each side, and use `sameCore` for the core of
   a pull request that does not change it. See `core/prs/1469.js`.
3. `libs` lists the modules whose exports the scenarios get. The library versions are
   pinned in `core/frame.js`.

For a new head, repeat step 1 for this commit, change the commit, the path and the hash,
and build the page. The page says that the package was built from the source.

CI publishes a commit only when it changes a package. For other base commits,
`core/builds.js` names the published commit with the same `packages/core` tree.

## Gallery previews

`node scripts/build-gallery-file.mjs <clean checkout of the commit> <number>` writes
`gallery/<number>.html`. The checkout needs the dependencies of this commit:
`pnpm install --frozen-lockfile` and `pnpm --filter "gallery^..." run build`. The page is
the production build with `gallery/sample-folder.js`, which puts generated photos behind
"Open folder". The code of the pull request is not changed. A note in the corner names
the commit. For a comparison, build the base commit first with the name
`<number>-before`: then both pages link to each other.

`gallery/prs/<number>.js` can set:

- `sample`: its own folder of photos;
- `realPhotos: true`: the CC0 photos of `gallery/photos` go into the page instead of
  generated ones. Use it when a pull request changes how photos look;
- `fact`: one line that is read from the page, or `showAtoms`: the number of atoms and
  actions of each image;
- `note`: a sentence for the corner.

Workers are inlined into the page. Links to a folder inside the gallery and developing RAW
files do not work in these files.
Safari has no storage for the photos in private tabs.

## Check

    PLAYWRIGHT=<folder with playwright> node scripts/check.mjs --local <folder> core/1434
    PLAYWRIGHT=<folder with playwright> node scripts/check.mjs <folder>

It opens the real htmlpreview addresses in clean browser sessions, waits for the results
and fails on console errors. `--local` gives htmlpreview the files of this checkout, so
use it before a push. Without names it checks all pages. `BROWSER=webkit` uses WebKit
with an iPhone profile. For the core pages in Chromium it also asks the debugger for the
code that each iframe has parsed, and compares it with a separate download of the
published package.

## Drizzlewink

`drizzlewink/live.html` is the game from `examples/drizzlewink` in one file, built from a clean copy with exact versions of the released packages. The first comment in the file names the source commit. Open it with

    https://htmlpreview.github.io/?https://github.com/reatom/reatom/blob/<commit of this branch>/drizzlewink/live.html
