# Winamp · Reatom JSX

A local music player built with `@reatom/core`, `@reatom/jsx`, and the Web Audio API. Press **Play** to hear the first of four original 8-bit chiptunes inspired by [Reatom’s history](../../docs/src/content/docs/handbook/history.md). The browser generates the audio on demand. No music service or account is required.

## Run

Run `pnpm install` at the repository root. In `examples/winamp`, run `pnpm --filter "{.}^..." build` and `pnpm dev`. Open the localhost URL printed by Vite. Run `pnpm build` for the type check and production build.

## Install and play offline

Open the production build online once over HTTPS or localhost. When **MISC** shows **Ready offline**, you can disconnect and reopen the same URL. To launch the player from an app icon, choose **Install** or **Add to Home Screen** in your browser if available.

The player, skin, equalizer, and all four demo tracks work offline. You can still open local files and folders. The [storage rules](#local-storage) stay the same.

Updates download in the background. Close all Winamp tabs and windows to use a waiting update on the next launch. If you clear site data, open the player online again to rebuild the cache.

To try this locally, run `pnpm build` and `pnpm preview`. The development server skips registration. Run `pnpm exec playwright install chromium` once and `pnpm test` to check offline startup, updates during playback, and a failed installation.

## Play your music

After you start playback, you can use media keys, headset buttons, and lock-screen controls even when the tab is in the background. Available controls depend on your browser and device. Previous restarts the current track after three seconds. Seek buttons jump ten seconds unless the device requests a different interval.

- **ADD** opens files or a folder and replaces the current playlist. You can also drop audio files onto the player.
- **FIND** searches the playlist by name or path. Enter plays the first result and Escape closes the search.
- **MISC** controls shuffle and repeat, restores the demos, or clears the playlist. Picture in picture appears in browsers that support it.
- The equalizer starts with **Bass & Treble** enabled. **EQ** bypasses or enables it. **FLAT** resets all gains, including the preamp. **SET** opens the preset list. Double-click a fader to reset it.
- Click **VOLUME** to mute or unmute. The title bar’s **overlapping windows** button moves the live player into a [Document Picture-in-Picture window](https://developer.mozilla.org/en-US/docs/Web/API/Document_Picture-in-Picture_API), with a regular pop-up as a fallback. Press it again or close the pop-out to return to the tab.
- The middle button toggles fullscreen. **×** requests that the browser close the current window. If the browser [blocks closing the tab](https://developer.mozilla.org/en-US/docs/Web/API/Window/close), playback stops and the player shows a message.

Keyboard shortcuts include Space for play and pause, the left and right arrows for track navigation, M for mute, / for search, and Ctrl or Command + O for the ADD menu.

## Metal controls

Play pivots and stays slightly depressed during playback. Previous and Next rock outward, Pause has a short stroke, and Stop has a heavier return. Try holding a key to hear the press and release separately. Reduced motion keeps the contact shadows and disables key travel and pointer lighting.

The display shows the current value while you adjust volume, track position, or an EQ band. The grips tick quietly at intervals, with a deeper click at 0 dB. The sounds follow player volume and mute. Switch **MISC → Control sounds** off to silence the controls independently. The player remembers this setting.

The [control sounds](src/metal/controls.wav) use recordings from Josh W. Comeau’s [Button Sounds](https://buttons.joshwcomeau.com/) under the [MIT license](src/metal/controls.LICENSE). The mix layers `sd-metallic`, `sd-clicky`, `low-thumps`, `camera-latch`, `hi75-knob`, and `kvm-switch` with short synthesized resonances. [The sound player](src/metal/sounds.ts) varies the take and playback speed and routes the effects around the music EQ and spectrum analyser. The recordings are bundled for offline use.

## Demo tracks

- **Composition** opens with a square-wave hook in D major. The bass and arpeggios fill the gaps in the melody, a nod to “Composition beats configuration.”
- **December 2019** is a bell-led waltz for the month Reatom shipped its first long-term support release.
- **Across the Stack** plays with delayed answers to a syncopated pulse melody, inspired by how `wrap` carries context across an `await`.
- **Epoch 1000** marks the move to epoch versioning with a fast E-minor finale and a sawtooth lead.

The [score](src/music.ts) uses one character per sixteenth note. Edit a phrase and press Play to hear the [synthesizer](src/demo.ts) render it as 8-bit stereo PCM at 44.1 kHz.

## Local storage

Files stay on your device. Where the File System Access API is available, the player scans folders recursively and saves file handles and play order in IndexedDB. You may need to grant read access again after reloading. Individual files, dropped files, and folders opened through the fallback file input last for the current session. Reloading returns to the saved queue. The player remembers volume, repeat mode, and equalizer settings.

## Implementation

- [The Vite build](vite.config.js) hashes the player assets, icons, manifest, and [service worker](sw.js) together. The worker caches one build per version and scopes cleanup to this player’s URL. Local audio never enters this cache.
- [model.ts](src/model.ts) coordinates the queue, playback, and browser media events.
- [audioGraph.ts](src/audioGraph.ts) connects ten EQ bands and a preamp to the spectrum analyser.
- [Visualizer.tsx](src/components/Visualizer.tsx) draws the initial spectrum and switches to live frequency data during playback.
- [The WebGL 2 renderer](src/metal/index.ts) uses two passes. The [surface shader](src/metal/surface.frag) builds a height map for the raised lettering, gold grips, and [skin artwork](src/skin/). The [lighting shader](src/metal/chrome.frag) traces rays from a centered camera into that map, then calculates reflections and shadows at the visible surface. The faceplate stays aligned with the native controls. Reduced motion disables pointer lighting.
- [player.css](src/player.css) lays out the native controls on a 1280 × 1560 design grid (1280 × 1704 in compact mode) and supplies a static skin when WebGL 2 is unavailable.

### How offline readiness works

`onLineAtom` reports network connectivity. A connected device can still have an incomplete cache. Winamp needs to know when its worker activates, when installation fails, and when a new version is [waiting to activate](https://web.dev/articles/service-worker-lifecycle#waiting).

[`reatomServiceWorker(scriptURL, options?)`](src/reatomServiceWorker.ts) exposes a `register` action and the `active` and `waiting` worker atoms. The production entry point starts registration even when **MISC** stays closed. Registration waits for activation and reports failures through `register.error()`.

[Winamp](src/offline.ts) asks the active worker to check its cache at startup and whenever **MISC** opens. The worker downloads missing entries and checks each download against the build’s integrity hash. This catches servers that return an HTML fallback for a missing asset. **Ready offline** means the last check succeeded. If repair fails, playback remains available for tracks the player can still access. Reopen **MISC** online to retry a failed installation or cache check.
