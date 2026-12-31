# Photo editing

A person opens a photo, improves it, and copies or downloads the result. The
file on disk never changes. The gallery only has read access to it.

## The recipe

`image.edits` is an atom on the photo handle. It holds `null` for a photo
without edits, or one immutable `Edits` object. The gallery creates it
on demand and saves it per photo, like `image.favorite`. Whoever holds the photo can
read and change its edits. There is no list of edited ids to keep in sync.

The storage key contains the root folder. `folderKey` compares the folder handles,
so two folders with the same name do not share edits.

A file can be replaced by one that cannot be edited, for example an animated one.
Then the recipe stays saved, but the viewer, the thumbnail and the export ignore it.

`image.editHistory` is created by the first change. It keeps undo steps in
memory while the folder is open. One drag of a slider or crop handle is one step.
A change from another tab clears the steps, because undo would erase it.

## Crop and straighten

The [geometry functions](../src/image-engine/geometry.ts) start with the photo
as displayed. They apply clockwise quarter turns, a horizontal flip, and then
the straighten angle about the centre. The crop uses fractions of the turned
frame. A turn or flip also moves the crop so it keeps the same part of the photo.

The recipe keeps the requested crop. If a corner lies outside the straightened
photo, the renderer scales the rectangle towards the centre until all four
corners fit. Returning the angle to zero restores the requested crop. A drag
starts from the visible rectangle. A ratio lock on the full frame changes no
pixels, so it lasts only while the editor is open.

`lightboxPictureSize` is the size of what the preview shows: the whole frame in
the crop tab, the result everywhere else. It sizes the frame on screen and the
decode, so a tight crop is decoded with more pixels.

The [crop story](../src/components/CropOverlay.stories.tsx) shares one crop model
between the controls and the overlay. It draws with `{ wholeFrame: true }`.
Use `frameSize` for that view and `editedSize` for the result. The
[pixel checks](../src/image-engine/geometry.stories.tsx) compare the preview
with the export and exercise all eight EXIF orientations.

## Copy to many

`copyEdits` takes the light and colour of the open or the selected photo.
`pasteEdits` writes them to every selected photo through its own `editHistory`, so
each photo can undo the paste alone. `undoPaste` undoes it for all of them, except
for photos that got other light or colour since. A crop stays with its photo.

## One renderer

`createEditRenderer` draws a decoded photo with a recipe in one WebGL2 shader.
The viewer, the thumbnails and the export all call it, so they show the same
picture. The pixels come in with the EXIF orientation applied, or not, as the
"Ignore EXIF Orientation" setting says. A recipe with a crop, a turn, a flip or
an angle keeps the setting that it was made with, so a later change of the setting
cannot put the crop on other content. Light and colour follow the setting.

| Place     | Pixels                          | Where                                 |
| --------- | ------------------------------- | ------------------------------------- |
| Viewer    | decoded at the size on screen   | uploaded once, then redrawn per input |
| Thumbnail | the thumbnail decode            | inside the thumbnail query            |
| Export    | the original at full resolution | a worker, terminated on abort         |

An edited thumbnail replaces the plain one in the same query, so the cache, the
grid, the filmstrip and the loupe need no second path. A photo without edits
keeps its old pipeline.

## Formats

| Source                    | Editing                                             | Download |
| ------------------------- | --------------------------------------------------- | -------- |
| JPEG, BMP                 | yes                                                 | JPEG     |
| PNG                       | yes, transparency is kept                           | PNG      |
| WebP, AVIF                | yes, transparency is kept                           | WebP     |
| RAW                       | starts from the developed photo, or its own preview | JPEG     |
| GIF, animated files, SVG  | not offered: there is no single picture to edit     |          |
| longer than 16,384 pixels | not offered: a browser canvas cannot hold it        |          |

The thumbnail of a RAW photo comes from the camera's preview. If that preview has
another shape than the developed photo, a crop in the thumbnail is approximate. The
viewer and the file are exact.

A download that has started also finishes after the preview is closed.

The result has sRGB colours and no EXIF data. Copy uses PNG for a PNG
source or a clipboard without JPEG support. JPEG uses a white background.

Film filters use the edited export as their source. Reopening the editor or
changing the recipe in another tab discards the temporary film comparison.
