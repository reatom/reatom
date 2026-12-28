# Gallery executable specifications

Read a changed test and [play its story](../.storybook/README.md) to review
a feature. Keep each product rule in the collected test. For a new rule or
bug, reproduce the first meaningful failure before changing the app. For a
rewrite, challenge the new assertion with a plausible defect in isolation.
An actor, guard or fixture change can alter what a passing test proves.

## One example, three runners

Start with [the six steps of the search scenario](../src/testing/narrowSearch.ts).
Both adapters use [the same folder](../src/testing/webImages.ts). The extra
PNG makes a lost filename query observable.

- [Storybook](../src/Search.stories.tsx) uses a fresh Kahraman actor to
  drive the search field and filter panel. It checks every expected card
  and the total. The fixture fits in the grid, so every result is mounted.
- [Vitest](../src/Search.test.ts) runs those steps against the
  [model adapter](../src/testing/modelSearch.ts). Each operation re-enters
  the same isolated frame across ordinary JavaScript awaits. It compares
  names independently of display order.
- [The benchmark](../src/search.bench.ts) measures the entire model run,
  including the fresh folder, assertions and cleanup. Run
  `pnpm --filter gallery bench:search`. The script selects the Vitest 5
  project `unit (bench)` because an unfiltered benchmark can run under
  all five Gallery projects. See [performance budgets and generated
  cases](../../../skills/kahraman/references/checks.md).

Clearing the query inside the model's type toggle breaks both correctness
runs. Wiring the PNG checkbox to AVIF breaks only the story. A model test
can call the public API directly for rules used in one place. Share a
typed scenario when multiple runners exercise the same decisions.

## Choose the layer that can expose the defect

| Review question                                                    | Executable examples                                                                                                                                                                                                                          |
| ------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Does Space activate only the intended control?                     | [Table row](../src/shortcuts.stories.tsx), [nested checkbox](../src/components/ImageGrid.stories.tsx), [dispatch rules](../src/models/keyboardShortcuts.test.ts)                                                                             |
| Do filters, sorting and folder navigation change the files?        | [Filter](../src/components/FilterPanel.stories.tsx), [sort](../src/components/SortPanel.stories.tsx), [breadcrumbs](../src/components/BreadcrumbNav.stories.tsx), [folder tree](../src/components/FolderTree.stories.tsx)                    |
| What survives when the user changes views or search terms?         | [Favorites in the app](../src/Favorites.stories.tsx), [favorite names and counts](../src/favorites.test.ts), [view modes](../src/components/Toolbar.stories.tsx)                                                                             |
| Is the right photo displayed with enough detail?                   | [Navigation and zoom](../src/components/Lightbox.stories.tsx), [details](../src/components/ImageInfoPanel.stories.tsx), [decode targets](../src/models/lightboxDisplayTarget.test.ts)                                                        |
| Do edits look the same in the preview, the thumbnail and the file? | [Editing stories](../src/components/EditPanel.stories.tsx), [undo and storage](../src/models/edits.test.ts), [cancelled export](../src/editExport.test.ts)                                                                                   |
| Can users keep browsing while files load?                          | [Progressive scan and thumbnail continuity](../src/components/ProgressiveImages.stories.tsx), [responsiveness](../src/components/LightboxFreeze.stories.tsx), [resource lifetime](../src/reatomImage.test.ts)                                |
| Do themes and settings apply in the mounted app?                   | [Theme toggle](../src/components/ThemeToggle.stories.tsx), [settings](../src/components/SettingsPanel.stories.tsx), [specimen isolation](../src/shared/StoryWrapper.stories.tsx), [preference rules](../src/models/themePreferences.test.ts) |

For a keyboard shortcut, deliberately starting the slideshow in the row
handler must fail the paused-state check in the mounted dialog. For folder
navigation, check the exact files after **each** route change before
asserting that returning reuses decoded thumbnails. Directly setting
`currentFolder` previously left the active route unchanged.

## Keep expensive cases focused

Use the [folder route](../src/models/folderRoute.test.ts) and
[picker](../src/models/folderOpen.test.ts) tests for races, late arrivals
and failure paths. Control directory iteration for scheduling tests.
Keep the decoder and real bytes for parser and rendering tests. Keep
visible recovery in Storybook. Use explicit cleanup for subscriptions,
held responses and service overrides.

The [Admin workflow](../../../packages/admin/workflow/roles/test-author.md)
and [actor factory](../../../packages/admin/.storybook/helpers/index.ts)
are useful precedents. Its [pagination tests](../../../packages/admin/src/stories/otlp/pagination.stories.ts)
control response order. Gallery uses the same idea for scan batches.
Exclude deliberately held batches and recording delays when timing a
product milestone such as the first decoded thumbnail.
