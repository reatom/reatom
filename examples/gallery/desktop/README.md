# Gallery for desktop

The gallery in an [Electrobun](https://electrobun.dev) window: the interface
runs in the system webview, and the main process is compiled ahead of time by
`bun compile`. Tested on macOS arm64 only.

```bash
# from the repository root: build the packages the gallery uses
pnpm --filter "gallery^..." run build
cd examples/gallery
pnpm build
cd desktop
npm install
npm run build
open build/main/dev-macos-arm64/Gallery-dev.app
```

The build needs Bun 1.5+ in `PATH`, or its path in `BUN_AOT`.

- `src/main.ts` shows the folder dialog and serves the chosen folders to the
  window from `127.0.0.1`. Requests need a secret cookie, and paths can't leave
  a chosen folder.
- `src/bridge.ts` gives the page the part of the File System Access API that the
  gallery uses, as the system webview has none.
- `scripts/compile-main.ts` compiles the Electrobun launcher together with
  `main.ts` and puts the result in place of the bundled runtime.

| Variable          | Effect                                                    |
| ----------------- | --------------------------------------------------------- |
| `GALLERY_AOT=0`   | Keep the original runtime with its JIT                    |
| `GALLERY_VARIANT` | Build a separate app with this suffix, to compare the two |
| `GALLERY_DIST`    | The web build to use instead of `../dist`                 |
| `GALLERY_FOLDER`  | At run time: open this folder instead of the dialog       |

Ahead-of-time compilation covers the main process only. The webview runs the
interface, with all Reatom models, in its own JavaScript engine.
