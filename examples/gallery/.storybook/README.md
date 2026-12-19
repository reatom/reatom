# Reviewing Gallery in Storybook

Run `pnpm --filter gallery storybook` from the workspace root. Open a story,
replay its steps in **Interactions**, then try a different choice. Remount to
start over. The links use the default local port 6006.

| Read the test                                              | Play the story                                                                                                                     | Try next                                          |
| ---------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------- |
| [Filename search](../src/testing/narrowSearch.ts)          | [Change file types](http://localhost:6006/?path=/story/integration-search--changing-file-types-preserves-the-filename-search)      | Select AVIF instead of PNG.                       |
| [Favorites](../src/Favorites.stories.tsx)                  | [Remove from preview](http://localhost:6006/?path=/story/integration-favorites--remove-from-preview)                               | Favorite a different card and open it.            |
| [Keyboard](../src/shortcuts.stories.tsx)                   | [Space on a table row](http://localhost:6006/?path=/story/integration-keyboardshortcuts--table-row-space-does-not-start-slideshow) | Start the slideshow by pressing Play.             |
| [Selection](../src/components/ImageGrid.stories.tsx)       | [Nested checkbox](http://localhost:6006/?path=/story/components-imagegrid--nested-control-keyboard)                                | Press Space again to clear the selection.         |
| [Scrolling](../src/testing/gridScrolling.ts)               | [Scroll 8,000 photos](http://localhost:6006/?path=/story/components-imagegrid--dense-grid-scrolling)                               | Drag the scrollbar quickly in both directions.    |
| [Sorting](../src/components/SortPanel.stories.tsx)         | [Sort by size](http://localhost:6006/?path=/story/components-sortpanel--click-sort-field)                                          | Reverse the order and compare the files.          |
| [Loading](../src/components/ProgressiveImages.stories.tsx) | [Scan 1,200 files](http://localhost:6006/?path=/story/regression-progressiveimages--first-thumbnail-while-scanning-1200-files)     | Step through the two batches before cancellation. |
| [Full app](../src/App.stories.tsx)                         | [Lightbox](http://localhost:6006/?path=/story/integration-gallery--lightbox-flow)                                                  | Press the arrow keys to browse other photos.      |

## Write one story

1. Put a CSF 3 `StoryObj` in [the story glob](main.ts) under `src`. Preserve
   existing export names so review links survive. Use a descriptive `name`
   for the sidebar when needed.
2. In `render`, use [Gallery setup](../src/shared/testSetup.ts) before the
   first render. Use the full app when a second feature could accidentally
   react to the same event. Use [StoryWrapper](../src/shared/StoryWrapper.tsx)
   for standalone controls and explicit theme specimens.
3. In `play(context)`, create a fresh [actor](../src/testing/actor.ts).
   Pass the whole context. Extend the actor with one decision or observation
   per method. See [the keyboard story](../src/shortcuts.stories.tsx) and
   [its actor](../src/testing/grid.ts). Keep file names, choices and expected
   results in the story. Use the built-in `I.press('{Escape}')` when it reads
   naturally. Put the reason for an unusual expectation beside the check.
4. Locate by accessible role and name. Scope repeated controls to the card,
   panel or dialog. Check the actual result, an unaffected item or a forbidden
   side effect. Wait for a specific observation. For a no-flicker rule,
   observe the first frame and every subsequent frame until the replacement
   is sharp. Retrying only the final state would hide the regression.
5. Run the new case by file and name. For a bug, verify which step fails on
   the broken implementation. Replay after a neighboring story and check
   the final screen remains usable. Link the test and the playable story
   in review. See [model and browser coverage](../docs/testing.md).

## Isolation and rendering

[Preview](preview.ts) creates a Reatom frame, in-memory preferences and
folder-handle storage, and a local URL for each canvas. It returns cleanup
for that mount. Keep fixtures in that frame. A fresh context in `play`
would inspect a different application. Restore any browser globals from a
story hook. The decode-pressure story overrides `window.Image` and needs
its own browser document while running.

Use [real fixture bytes](../src/__fixtures__/fixtureLoader.ts) for image
quality and decode checks. The [mock files](../src/__fixtures__/mockData.ts)
are suitable for names, metadata and virtualization. They can contain zeroes.
Separate accessibility checks from [pixel checks](../src/testing/paintedSize.ts).
Focus, paint, geometry, native hover and virtualized rows need their own
observations. The [scrolling actor](../src/testing/gridScrolling.ts) captures
the mounted frame for technical checks of preview priority.

Manual playback paces clicks. Automated runs use zero delay by default.
Native CSS hover and reference comparisons run in Vitest Chromium. Move
the pointer yourself to review hover styles in Storybook. The a11y addon
is configured as `todo`. Set `VITE_GALLERY_SCREENSHOTS=1` for [a diagnostic screenshot after each story](vitest.setup.ts).
Only [VisualReference](../src/VisualReference.stories.tsx) compares approved
images. Its generated large fixtures have two Chromium references for macOS
at 960 × 720. Check the viewport, fonts, focus and decoded pixels before
accepting a change. Other platforms need their own reviewed references.

## Run checks

From the repository root, build JSX on a clean checkout. The Storybook
scripts with a pre-script do this automatically. If Chromium is missing,
run `pnpm --filter gallery exec playwright install chromium`.

```sh
pnpm --filter @reatom/jsx run build
pnpm --filter gallery exec tsc --noEmit
pnpm --filter gallery test:unit --run src/Search.test.ts
pnpm --filter gallery exec vitest run --project=storybook src/shortcuts.stories.tsx -t 'Table Row Space'
pnpm --filter gallery test-storybook:smoke
pnpm --filter gallery test-storybook --run
pnpm --filter gallery test
pnpm --filter gallery bench:search
pnpm --filter gallery build-storybook
```

[Smoke](../package.json) runs the app story file. The full test command
includes the [three fixture tiers](../README.md#test-fixtures), unit tests
and stories. Benchmarks run separately. Use `VITE_TEST_STEPS=true` to see
actor traces. The root [test workflow](../../../.github/workflows/test.yml)
does not run Gallery.

## Record a review

Use the [Playwright provider](../vitest.config.ts) and select just one
story. This runs the normal scenario with extra time to see the initial
folder and each click.

```sh
export RECORD_DIR="$(mktemp -d)"
VITE_RECORD_STORY=1 pnpm --filter gallery exec vitest run --project=storybook src/Search.stories.tsx -t 'Changing File Types'
ls -lh "$RECORD_DIR"
unset RECORD_DIR
```

Check the WebM after Chromium closes. Verify the starting folder, typed
query, change to one PNG and return to two results. Share the path and the
story link. Keep recording delays out of performance measurements.
