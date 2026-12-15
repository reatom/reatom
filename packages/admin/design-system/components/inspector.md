---
sourcesHash: 713c38a4e10f7e8d76c304260c349bb9c5f755f43f5687ef17a587f7e097a0f2
id: inspector
description: >-
  Read one value as an expandable tree of objects, arrays, maps, and sets.
  The caller passes an atom of a value it already has.
status: discoverable
sources:
  - src/view/inspector/Inspector.tsx
  - src/view/inspector/model.ts
tests:
  - src/view/inspector/model.test.ts
examples:
  - src/stories/design-system/inspector.stories.tsx
---

# Inspector

## When to use

- The person reads one value and expands or collapses its objects, arrays, maps, and sets. The caller already holds that value in an atom. A person can copy the full value or field path, or log a value to the console.

## When not to use

- Rows that share columns. Use [DataGrid](./data-grid.md).
- A cause chain. Use [RailGraph](./rail-graph.md).
- One collapsed product section, such as advanced filters. Use [Disclosure](./disclosure.md).
- Switching Overview, Cause Chain, History, and JSON for one record. Use [InspectorTabs](./inspector-tabs.md). Those panels may contain this tree.
- Editing or exporting a record. The caller owns those actions beside the tree.

## Public API

Import `Inspector` from `src/view/inspector`.

```tsx
<Inspector value={payload} defaultExpanded />
```

- `value` is an atom of the unknown value. Pass an atom so a later write updates this tree. Wrap a one-off snapshot in an atom before passing it.
- `defaultExpanded` optional. Omit it, or pass false, to start the root closed. Pass true to start the root open. The default walk keeps nested collections closed unless the hook below opens them.
- `name` optional. When set, the tree is prefixed with that name and `=`.
- `hooks` optional. Omit it for the default walk of objects, arrays, maps, and sets.

`hooks.expandable` returns false to show that object as a single tag instead of a collection. `hooks.entries` replaces the walk for one value; return `undefined` to keep the default, and return an empty list for an empty object. `hooks.fieldLabel` names a walked field. `hooks.fieldActions` supplies buttons for a walked field that did not set `actions`. `hooks.initiallyExpanded` opens the root or a nested collection when it returns true for that value.

Field buttons appear before the key. Siblings share the space for these buttons so their keys align. A branch without field buttons reserves no space for them. Each button's accessible name is its `label`. An empty `actions` list omits custom buttons for that field. Built-in value actions remain available. Omit `actions` to ask `fieldActions`.

When a slot has no value and should show a sentence such as "No payload", the caller writes that sentence and does not mount this tree. `undefined` inside a mounted tree is the leaf `undefined`.

Colors and type come from [tokens.ts](../../src/view/design-system/tokens.ts).

## Behaviour and states

A value is either a leaf or a collection:

```mermaid
flowchart TD
  value[Value]
  value --> leaf["Leaf: primitive, date, regexp, error, function, or element"]
  value --> collection["Collection: object, array, map, or set"]
  collection --> closed["Closed: tag and one-line preview"]
  collection --> open["Open: fields, then the closing bracket"]
  open --> page["Twenty fields, then … more"]
```

The caret button toggles a collection. A closed collection shows its tag and a one-line preview. A closed object shows the first three keys, then `…` when more keys remain. Arrays, maps, and sets preview at most 20 entries. Nested values in that preview stay tags. Below 16ch of available summary width, a nonempty preview becomes `…`. An open collection lists fields. After 20 fields, "… more" reveals the next 20. Objects use braces. Arrays use brackets and show their length. Maps show `key => value`. Sets list their values. A hole in an array reads `empty`, or `empty × N` when several holes are adjacent.

Leaves show their text, including null, undefined, numbers, booleans, dates, regexps, errors, functions, and elements. A string longer than 100 characters shows a shortened quote and "Show truncated". That button reveals the full string. A getter that throws shows `[forbidden]`.

Values follow each key with a single space. Keys use at most one third of the branch width and truncate on one line. Hover the key for its full text. A guide follows each open branch. An expanded collection’s closing brace or bracket aligns with its parent key, including when a field button precedes the key. Empty collections close on the same line. Long values wrap, and deep trees scroll horizontally within the inspector. Automatic expansion stops at ten levels or after 32 automatically opened collections per tree. A person can still expand further. A circular reference reads `[Circular]`.

Each row, including the root, has an Actions button. Hover or keyboard focus reveals the button. On touch it stays visible. Opening it reveals three actions without moving the value.

- Copy value copies the entire string without quotes or formats a collection as indented JSON, including fields beyond the current page. Maps become pairs and sets become arrays. Bigints, unsupported JSON literals, unreadable properties and cycles use text. Custom walks copy their projected fields. A copy exceeding 250,000 visited values (including empty array slots) or 200 nested levels reports “Too large” and leaves the clipboard unchanged.
- Copy path starts at `$`, appends identifier keys with dots, and uses brackets for array indexes and JSON-quoted unusual keys. Map paths use the displayed key in `.get(…)`. Paths describe this tree. Object map keys and symbols with identical labels may be ambiguous.
- Log to console sends the path and the original value to the browser console.

The row announces a brief success or failure message. Copying needs a writable browser clipboard. No value is edited or downloaded.

## Accessibility

Each collection toggle is a button with `aria-expanded`. Its name is the opening tag, such as `Object {` or `Array(3) [`. "Show truncated" and "… more" are buttons. A field action uses its label as the accessible name. The caller does not add another tree for the same value, and does not put the empty-slot sentence inside this component.

The Actions button names the path and exposes its pressed state. Tab moves through the action buttons. Escape closes the strip and returns focus to its trigger, as does choosing an action. Moving focus away dismisses the strip. Feedback uses a status region.
