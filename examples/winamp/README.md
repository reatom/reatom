# Winamp · Reatom JSX

A local music player built with `@reatom/core`, `@reatom/jsx`, and the Web Audio API. Press **Play** to hear the first of four original synth demos. The browser generates the audio on demand. No music service or account is required.

## Run

From this directory, run `pnpm install` and `pnpm dev`, then open the localhost URL printed by Vite. Run `pnpm build` for the type check and production build.

## Play your music

- **ADD** opens files or a folder and replaces the current playlist. You can also drop audio files onto the player.
- **SEL** searches the playlist by name or path. Enter plays the first result and Escape closes the search.
- **MISC** controls shuffle and repeat, restores the demos, or clears the playlist. Picture in picture appears in browsers that support it.
- **EQ** bypasses or enables the equalizer. **FLAT** resets all gains, including the preamp. **SET** opens the preset list. Double-click a fader to reset it.
- Click **VOLUME** to mute or unmute. The title bar minimizes, toggles fullscreen, or closes the player. Click the Winamp logo to reopen it.

Keyboard shortcuts include Space for play and pause, the left and right arrows for track navigation, M for mute, / for search, and Ctrl or Command + O for the ADD menu.

## Local storage

Files stay on your device. Where the File System Access API is available, the player scans folders recursively and saves file handles and play order in IndexedDB. You may need to grant read access again after reloading. Individual files, dropped files, and folders opened through the fallback file input last for the current session. Reloading returns to the saved queue. The player remembers volume, repeat mode, and equalizer settings.

## Implementation

- [model.ts](src/model.ts) coordinates the queue, playback, and browser media events.
- [audioGraph.ts](src/audioGraph.ts) connects ten EQ bands and a preamp to the spectrum analyser.
- [Visualizer.tsx](src/components/Visualizer.tsx) draws the initial spectrum and switches to live frequency data during playback.
- [player.css](src/player.css) lays out the controls on a 1280 × 1500 design grid. The [skin](src/skin/) contains WebP slices of the supplied chrome artwork. The track details, playlist, and slider positions update from the model.
