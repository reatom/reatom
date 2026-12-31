# Gallery PWA

A modern, feature-rich Progressive Web App (PWA) image gallery built with **Reatom** and **JSX** (not React). Uses the **File System Access API** to browse local images, with URL-based folder navigation and scanning scoped to the selected folder.

## Features

### Implemented

- **Folder selection** with the File System Access API.
- **Folder URLs** that restore the selected subfolder after reload and support browser Back/Forward.
- **Scoped scanning** with optional subfolders, progress state, and cancellation when navigating.
- **Grid, list, and table views** with configurable columns, preview fit, gap, names, and file sizes.
- **Virtual scrolling** in all three views keeps the viewport and four extra rows on each side mounted. The grid and list use [inverse sticky positioning](https://pierre.computer/writing/on-rendering-diffs) to keep cards on screen during large jumps. The grid skips intermediate ranges during fast drags. Mounted images get priority for thumbnail loading. The gallery prefetches up to 64 more images on each side, starting with the closest, and releases distant previews. Scrolling back may require decoding them again. Table columns appear as EXIF fields are discovered.
- **Sorting and filtering** by name, size, date modified, type, dimensions, file type, size range, filename, and subfolder scope.
- **Lightbox** with zoom, pan, fullscreen, details panel, thumbnail strip, filtered navigation, folder scrubber, slideshow, download, and image copying.
- **Photo editing** in the lightbox: exposure, contrast, highlights, shadows, temperature, saturation, crop with aspect ratios, straighten, rotate and flip, with undo, redo, reset and hold to compare. The files on disk never change. Edited photos look edited in the grid, the filmstrip and the viewer, also after a reload. Download and copy give the edited photo at full resolution.
- **Copy and paste of edits**: take light and colour from one photo and paste them to all selected photos, with one undo.
- **Navigation preferences** for folder-end wrapping, keeping zoom/pan while navigating, and showing the folder scrubber.
- **Metadata-aware thumbnails** through JPEG EXIF previews, RAW embedded previews, generated browser thumbnails, EXIF orientation handling, and camera detail display.
- **Selection and favorites** persisted per image id.
- **Theme packs** with light, dark, and system modes.

### Planned from the research docs

- IndexedDB thumbnail cache with file size and mtime keys.
- XMP/IPTC metadata read paths.
- Histogram, channel inspection, and compare-at-zoom.
- Batch ZIP export and guarded metadata/write workflows.

## Supported image formats

| Extensions                                                                        | Thumbnail & display                                                                                                                                                                                  |
| --------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `.jpg`, `.jpeg`                                                                   | EXIF embedded preview when available; EXIF orientation; camera metadata in details                                                                                                                   |
| `.png`, `.gif`, `.webp`, `.avif`, `.bmp`                                          | Browser `createImageBitmap`/canvas thumbnail when no format-specific preview; optional EXIF in PNG/WebP chunks; AVIF via BMFF header parse                                                           |
| `.svg`                                                                            | Parsed dimensions; rendered in grid and lightbox                                                                                                                                                     |
| `.tif`, `.tiff`, `.heic`, `.heif`, `.jxl`, `.ico`, `.apng`, `.jfif`, `.jpe`       | Scanned and filterable. Display and conversion depend on browser decoding support.                                                                                                                   |
| Camera RAW, including ARW, DNG, CR2/CR3, NEF/NRW, RAF, RW2, ORF, PEF, SRW and X3F | The scanner and decoder share the extension list in `src/image-engine/types.ts`. Gallery looks for TIFF previews and embedded JPEGs. Full-size development depends on LibRaw support for the camera. |

File Types lists extensions in the current folder view before filtering. JPG includes JPEG and TIFF includes TIF.

Full-resolution RAW development requires cross-origin isolation. Serve the gallery with `Cross-Origin-Opener-Policy: same-origin` and `Cross-Origin-Embedder-Policy: require-corp`, as configured for Vite and the docs deployment.

**Pipeline:** JPEG → EXIF thumbnail; RAW → embedded preview or optional full develop; raster/SVG → browser thumbnail — all feed grid and lightbox.

**Copy image** keeps JPEG bytes intact. If the browser cannot write JPEG, the button stays focusable and skips the full-size copy. Hover or focus to download the original JPEG or copy a PNG up to 4K (3,840 pixels on the long edge), even for smaller photos. For a smaller PNG, choose **2560px**. This keeps full color and uses about 44% of the pixels of a 4K copy at the same aspect ratio. A failed JPEG write never triggers a full-size PNG conversion. For RAW conversion, **Develop RAW at Full Size** requires full-resolution development by default. Turning it off uses the largest available embedded preview.

Hover over the copy button or focus it with the keyboard to reveal resized copies. Touch devices show the options directly. If width plus height exceeds 5,000 pixels, **FullHD** limits the long edge to 1,920 pixels. Above 8,000 combined pixels, **4K** appears above FullHD and limits the long edge to 3,840 pixels. Resizing preserves the aspect ratio and never enlarges smaller previews.

**Filtering:** Toolbar type chips match these extensions (`src/models/filters.ts`), plus size range, subfolder scope, and filename search.

## Desktop app

See [desktop/README.md](desktop/README.md) for the Electrobun build with a main
process compiled ahead of time.

## 🚀 Getting Started

### Prerequisites

- **Node.js** 22+
- **pnpm** 10+
- **Modern Browser** (Chrome, Edge, Opera recommended for File System Access API)
  - Firefox and Safari have limited support (fallback available)

### Installation

```bash
pnpm install # from the repository root
cd examples/gallery
pnpm --filter "{.}^..." build # local Reatom packages
```

### Development

```bash
# Start the development server
pnpm dev
```

Open [http://localhost:5173](http://localhost:5173) in your browser.

### Building

```bash
# Build for production
pnpm build

# Preview the production build
pnpm preview
```

## 📖 Usage

### Opening a Folder

1. Click the **"Open Folder"** button on the welcome screen.
2. Select a folder containing images from the file picker dialog. It becomes the gallery root.
3. Images appear as scanning progresses. **Include Subfolders** is on by default, so the initial root view scans its descendants too.
4. Select a subfolder in the sidebar or breadcrumbs to load its images. Turn off **Include Subfolders** in the filter panel to scan only the selected folder's direct images. **All folders** always scans the entire root recursively.

### Folder URLs and Reloading

Folder navigation updates the URL: `?folder=Trips/Beach` selects a path relative to the chosen root, no folder parameter selects the root, and `?all=1` selects **All folders**. Folder names with spaces, Unicode, or special characters are encoded automatically. Browser Back/Forward restores earlier folder selections.

The app saves the root folder handle in IndexedDB. Reloading a folder URL restores that subfolder under the saved root; if browser permission needs renewal, click **Restore folder** and grant access. A bookmark depends on that saved root and permission in the same browser profile. Choosing a new root resets the folder URL.

Only the selected folder and its included descendants are scanned for images. Opening a subfolder URL does not scan unrelated branches. Expanding an unloaded sidebar branch lists its directories without reading its image files; its image count shows **…** until loaded.

After a recursive scan finishes, opening a subfolder uses the scanned files and their existing image models. Opening a parent folder keeps completed subfolders visible while the gallery scans the remaining directories. Reopen the root with **Open** to pick up filesystem changes. Recently visited folder views keep their ready thumbnails in memory. Returning to a cached view with the same thumbnail settings reuses them without rescanning, rereading the original files, or decoding those thumbnails again. Changing **Include Subfolders** loads a separate view of that folder. Older or expired views are released to limit memory use; full-resolution lightbox images may need decoding again when reopened.

To pick up files added, removed, or renamed outside the app, click **Open** and choose the root folder again to refresh its listings and thumbnails.

### Navigating Images

- **Grid View**: Click any image to open in lightbox
- **Lightbox**: Use arrow keys, side buttons, thumbnail strip, or folder scrubber to navigate the filtered visible set.
- **Slideshow**: Click play and choose 1s, 3s, 5s, 10s, or 30s intervals.

### Editing a Photo

1. Open a photo and press **Edit photo** in its toolbar, or `E`.
2. Move the sliders. A double click on a slider returns it to 0. Hold **Original** to compare.
3. Under **Crop**, drag the frame or its handles, choose a ratio, straighten, rotate or flip. With the keyboard, the arrow keys move the frame and `Shift` with an arrow key resizes it.
4. Select more photos in the grid and press **Paste edits** to give them the light and colour that you copied with **Copy edits**. Animated files and SVG are skipped. A crop is not copied.
5. Use **Download image** or **Copy image** for the result.
6. Close the editor to try **Street** or **Portra 160** on the edited photo. Copy or download the result while the filter is active. Reopening the editor clears the temporary filter.

Animated files, SVG and photos longer than 16,384 pixels cannot be edited. The exported file has sRGB colours and no EXIF data. [How it works](docs/photo-editing.md).

### Customizing the Grid

Use the **Settings** panel (toolbar gear icon) to adjust:

- **Columns**: 0-12, where 0 enables auto columns.
- **Gap**: Spacing between images
- **Image Fit**: How images fit in their containers
- **Lightbox**: Wrap navigation, keep zoom while navigating, and folder scrubber visibility.

### Sorting & Filtering

Use the toolbar controls to:

- **Sort**: Click sort controls to change field and order. Group is on by default. Images in the current folder come first, followed by subfolders in sidebar order. Turn Group off to sort all images together. Metadata sorting waits for reads to finish or fail.
- **Filter**: Use type chips, size range, subfolder scope, and search box
- **Reset**: Clear all filters with one click

### Keyboard Shortcuts

- `←` / `→` - Previous/next image (in lightbox)
- `Escape` - Close the editor, the lightbox or exit slideshow
- `Space` - Play/pause slideshow
- `E` - Open or close the editor (in lightbox)
- `Ctrl`/`Cmd` + `Z`, `Shift` + `Ctrl`/`Cmd` + `Z` - Undo, redo (in editor); undo the last paste (in the grid)
- `F` - Toggle favorites for selected grid images
- `C` / `V` - Copy the light and colour of a photo, paste them to the selected photos or to the open one
- `T` - Toggle light/dark theme

## 🛠️ Tech Stack

- **State Management**: [Reatom](https://reatom.js.org/) - Efficient reactive state
- **UI**: Reatom JSX - React-like JSX without React
- **Build Tool**: Vite - Fast development and optimized builds
- **TypeScript**: Full type safety
- **File System Access API**: Local folder access
- **IndexedDB**: Directory handle persistence

## 📁 Project Structure

```mermaid
flowchart TB
  App[src/App.tsx] --> Model[src/model.ts]
  App --> Components[src/components]
  Components --> Lightbox[src/components/Lightbox.tsx]
  Components --> Grid[src/components/ImageGrid.tsx]
  Model --> Filesystem[src/filesystem.ts]
  Model --> ImageModel[src/reatomImage.ts]
  ImageModel --> Engine[src/image-engine]
```

## 🎨 Customization

Theme packs and defaults live in `src/theme.tsx` and persisted UI atoms live in `src/model.ts`.

## 🔧 Browser Support

### Full Support

- **Chrome** 86+ (recommended)
- **Edge** 86+ (recommended)
- **Opera** 72+

### Limited Support

- **Firefox and Safari**: File System Access API support is limited.
- **Mobile**: Directory picking and persistent handles vary by browser.

## 📝 Notes

### File System Access API

- Requires HTTPS or localhost
- Permissions are granted per-folder and may be revoked by the user
- Browser may prompt for permission on each page reload
- Some file systems may not support recursive access

### Reviewing behavior

Run `pnpm --filter gallery storybook` from the workspace root. Open
**Integration → Gallery → Lightbox Flow** to try the current preview journey.
See the [Storybook guide](.storybook/README.md) for playback and focused tests,
and the [test map](docs/testing.md) for model coverage and benchmarking.

### Test fixtures

The three fixture tiers live in `src/__fixtures__/images/`. Run the following commands from `examples/gallery`.

| Tier     | Size             | Use                                         |
| -------- | ---------------- | ------------------------------------------- |
| `tier-a` | ~4 MB            | EXIF, PNG/WebP/AVIF/GIF/SVG/BMP smoke tests |
| `tier-b` | ~40 MB           | Extended parser/decode and stress cases     |
| `tier-c` | ~62 MB (Git LFS) | Real NEF/DNG/ARW/ORF embedded-preview tests |

```bash
# Re-download from pinned upstream URLs (updates manifest sha256)
pnpm fixtures:fetch

# Run fixture tests
pnpm test:fixtures              # tier-a
pnpm test:fixtures:extended     # tier-a + tier-b
pnpm test:fixtures:raw          # tier-c (requires Git LFS)
```

After clone, pull LFS objects for tier-c:

```bash
git lfs install
git lfs pull
```

Lightbox decode stories use generated 9183×5859 JPEGs in `src/__fixtures__/large/` (about 1.3 MB, not Git LFS). Regenerate them with `pnpm fixtures:large` (`cjpeg` from libjpeg must be on `PATH`).

Attribution: [`src/__fixtures__/LICENSES.md`](src/__fixtures__/LICENSES.md).

### Research references

- `docs/nomacs-porting-playbook.md` tracks metadata, thumbnail, performance, and test priorities.
- `docs/oculante-porting-playbook.md` tracks scrubber, keep-view, cache, histogram, and compare-mode ideas.

### Privacy

- All image processing happens locally in your browser
- No data is uploaded to any server
- File handles and permissions are managed by the browser

## 🤝 Contributing

This is an example project for demonstrating Reatom JSX capabilities. Feel free to fork and customize for your needs!

## 📄 License

MIT

## 🔗 Resources

- [Reatom Documentation](https://artalar.github.io/reatom/)
- [Reatom JSX Guide](https://github.com/artalar/reatom/tree/master/packages/jsx)
- [File System Access API](https://developer.chrome.com/docs/file-system-access/)
- [PWA Documentation](https://web.dev/progressive-web-apps/)

## 🙏 Acknowledgments

Built with [Reatom](https://reatom.js.org/) - a lightweight state manager with a powerful reactivity system.
