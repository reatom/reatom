# Winamp · Reatom JSX

A local music player built with `@reatom/core`, `@reatom/jsx`, and the Web Audio API. Press **Play** to hear the first of four original 8-bit chiptunes inspired by [Reatom’s history](../../docs/src/content/docs/handbook/history.md). The browser generates the audio on demand. No music service or account is required.

## Run

From this directory, run `pnpm install` and `pnpm dev`, then open the localhost URL printed by Vite. Run `pnpm build` for the type check and production build.

## Play your music

- **ADD** opens files or a folder and replaces the current playlist. You can also drop audio files onto the player.
- **FIND** searches the playlist by name or path. Enter plays the first result and Escape closes the search.
- **MISC** controls shuffle and repeat, restores the demos, or clears the playlist. Picture in picture appears in browsers that support it.
- **EQ** bypasses or enables the equalizer. **FLAT** resets all gains, including the preamp. **SET** opens the preset list. Double-click a fader to reset it.
- Click **VOLUME** to mute or unmute. The title bar’s **overlapping windows** button moves the live player into a [Document Picture-in-Picture window](https://developer.mozilla.org/en-US/docs/Web/API/Document_Picture-in-Picture_API), with a regular pop-up as a fallback. Press it again or close the pop-out to return to the tab.
- The middle button toggles fullscreen. **×** requests that the browser close the current window. If the browser [blocks closing the tab](https://developer.mozilla.org/en-US/docs/Web/API/Window/close), playback stops and the player shows a message.
- **Cursor shadows** adjusts the shadows cast by the moving light from 0% to 300%. Focus the number field, move the pointer over the player, and use the up and down arrow keys to tune the shadows in place. The browser remembers the setting. This control is available with WebGL 2 and motion enabled.

Keyboard shortcuts include Space for play and pause, the left and right arrows for track navigation, M for mute, / for search, and Ctrl or Command + O for the ADD menu.

## Demo tracks

- **Composition** opens with a square-wave hook in D major. The bass and arpeggios fill the gaps in the melody, a nod to “Composition beats configuration.”
- **December 2019** is a bell-led waltz for the month Reatom shipped its first long-term support release.
- **Across the Stack** plays with delayed answers to a syncopated pulse melody, inspired by how `wrap` carries context across an `await`.
- **Epoch 1000** marks the move to epoch versioning with a fast E-minor finale and a sawtooth lead.

The [score](src/music.ts) uses one character per sixteenth note. Edit a phrase and press Play to hear the [synthesizer](src/demo.ts) render it as 8-bit stereo PCM at 44.1 kHz.

## Local storage

Files stay on your device. Where the File System Access API is available, the player scans folders recursively and saves file handles and play order in IndexedDB. You may need to grant read access again after reloading. Individual files, dropped files, and folders opened through the fallback file input last for the current session. Reloading returns to the saved queue. The player remembers volume, repeat mode, and equalizer settings.

## Implementation

- [model.ts](src/model.ts) coordinates the queue, playback, and browser media events.
- [audioGraph.ts](src/audioGraph.ts) connects ten EQ bands and a preamp to the spectrum analyser.
- [Visualizer.tsx](src/components/Visualizer.tsx) draws the initial spectrum and switches to live frequency data during playback.
- [The WebGL 2 renderer](src/metal/index.ts) uses two passes. The [surface shader](src/metal/surface.frag) builds a height map for the raised lettering, brass grips, and [skin artwork](src/skin/). The [lighting shader](src/metal/chrome.frag) uses that map to calculate reflections and trace shadows toward the cursor light. Reduced motion disables pointer lighting.
- [player.css](src/player.css) lays out the native controls on a 1280 × 1560 design grid (1280 × 1704 in compact mode) and supplies a static skin when WebGL 2 is unavailable.
