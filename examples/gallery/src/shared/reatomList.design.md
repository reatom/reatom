# Derived gallery lists

The folder sidebar, filmstrip and EXIF columns render arrays of unique values.
The item is the handle, either a model object or a column name. Reordering the
array must preserve mounted elements and keyboard focus for surviving items.

`reatomList` adapts each computed array to a full `reatomListView` with offset
zero and an unlimited length. The virtual grid uses a bounded view.
`reatomListMap` reconciles both kinds of view by item identity. Removing an
item ends its DOM lifetime. Adding it back creates a fresh element.

The unit test checks reorder, removal, reinsertion and disconnection.
The Lightbox and ProgressiveImages stories check retained focus, buttons,
filters, headers and cells in Chromium.
