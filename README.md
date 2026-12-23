# Previews of open pull requests

This branch holds runnable previews and nothing else. It has no pull request and
is not meant to be merged. All results here are explorations.

## Before / after page for `@reatom/core`

`core/index.html?pr=<number>` runs the same scenarios on a base build and on the
build of the pull request. Each build runs in its own iframe, because copies of
`@reatom/core` 1001.x on one page share `globalThis.__REATOM`. An iframe downloads
the package that CI published for a commit, checks the SHA-256 of `dist/index.js`,
and imports exactly these bytes. `&control` runs the first build on every side and
shows the noise.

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
   the buttons that the check presses.

`core/prs/1462.js` runs the scenarios of several pull requests against one build. It
imports their files, so a new pull request needs only its number there.

If a scenario leaves something behind in its side, set `reloadToRepeat: true`. Then
“Run again” loads the page again.

CI publishes a commit only when it changes a package. For other base commits,
`core/builds.js` names the published commit with the same `packages/core` tree.

## Gallery previews

`gallery/index.html?pr=<number>` shows builds from `gallery/builds/<commit>`, made by
`scripts/build-gallery.sh` from a clean clone with the lockfile of that commit.
`preview.html` in each build is its `index.html` with one more script,
`gallery/sample-folder.js`. That script puts generated photos behind "Open folder"
and counts atoms. The code of the pull request is not changed. A file in
`gallery/prs` can also set `sample`, its own folder of photos, and `fact`, one line
that is read from the page of the gallery.

### One gallery in one file

`node scripts/build-gallery-file.mjs <clean checkout of the commit> <number>` writes
`gallery/<number>.html`: one build with the same generated photos. It opens at once and
fills the tab. A note in the corner names the commit. For a comparison, build the base
commit first with the name `<number>-before`: then both pages link to each other.

    https://htmlpreview.github.io/?https://github.com/reatom/reatom/blob/explore/previews/gallery/1428.html

This address names the branch, so it always shows the latest push. The host does not load
modules, so the builds in `gallery/builds` do not run there. Links to a folder inside the
gallery and developing RAW files do not work in these files.

## Check

`scripts/check.mjs` opens the previews in clean browser sessions, waits for the
results and fails on console errors. For the core pages it also asks the debugger of
the browser for the code that each iframe has parsed, and compares it with a separate
download of the published package. Run it on the public address after each push:
`node scripts/check.mjs https://rawcdn.githack.com/reatom/reatom/<commit> <folder>`.

The public address of a page is

    https://rawcdn.githack.com/reatom/reatom/<commit of this branch>/<path, for example core/index.html?pr=1434>

It contains the commit of this branch, so a later push does not change what it shows.
The host first shows its own page: click "Open the page".

A second way without that click is
`https://stackblitz.com/github/reatom/reatom/tree/<commit>?view=preview&initialPath=<encoded path>`.
It shows the preview next to an editor, and the first opening can stay on "Cloning
repo" until a reload.

To run the previews locally: `node server.mjs`.

## Drizzlewink

`drizzlewink/live.html` is the game from `examples/drizzlewink` in one file, built from a clean copy with exact versions of the released packages. The first comment in the file names the source commit. Open it with

    https://htmlpreview.github.io/?https://github.com/reatom/reatom/blob/<commit of this branch>/drizzlewink/live.html
