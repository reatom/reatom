# Photo editing

A person opens a photo, improves it, and copies or downloads the result. The
file on disk never changes. The gallery only has read access to it.

## The recipe

`image.edits` is an atom on the photo handle. It holds `null` for a photo
without edits, or one immutable `Edits` object, a list of numbers. It is created
on demand and saved per photo, like `image.favorite`. Whoever holds the photo can
read and change its edits. There is no list of edited ids to keep in sync.

The storage key contains the root folder. `folderKey` compares the folder handles,
so two folders with the same name do not share edits.

A file can be replaced by one that cannot be edited, for example an animated one.
Then the recipe stays saved, but the viewer, the thumbnail and the export ignore it.

`image.editHistory` is created by the first change. It keeps undo steps in
memory while the folder is open. A drag of a slider is one step. A change from
another tab clears the steps, because undo would erase it.

## One renderer

`createEditRenderer` draws a decoded photo with a recipe in one WebGL2 shader.
The viewer, the thumbnails and the export all call it, so they show the same
picture. The pixels come in with the EXIF orientation applied, or not, as the
"Ignore EXIF Orientation" setting says. The recipe does not know about EXIF.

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

The result has sRGB colours and no EXIF data. Copy uses PNG for a PNG
source or a clipboard without JPEG support. JPEG uses a white background.

Film filters use the edited export as their source. Reopening the editor or
changing the recipe in another tab discards the temporary film comparison.
