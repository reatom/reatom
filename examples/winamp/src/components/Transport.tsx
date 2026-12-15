import {
  duration,
  formatClock,
  isPlaying,
  pause,
  play,
  position,
  seek,
  skip,
  stop,
  toggleMute,
  volume,
} from '../model'

export const Transport = () => (
  <section class="transport" aria-label="Playback controls">
    <input
      class="seek"
      type="range"
      min={0}
      max={duration}
      step={0.01}
      value={position}
      disabled={() => !duration()}
      aria-label="Track position"
      aria-valuetext={() => formatClock(position())}
      on:input={(event) => seek(event.currentTarget.valueAsNumber)}
    />
    <div
      class="keys"
      on:click={({ target }) => {
        if (!(target instanceof HTMLButtonElement)) return
        const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
        if (!reduced && target.closest('[data-metal]')) return
        // The static skin also needs feedback when :active lasts less than a frame.
        target.animate([{ boxShadow: 'inset 0 8px 18px 8px #0e0a09c9' }, {}], {
          duration: 210,
          easing: reduced ? 'step-end' : 'ease-in',
        })
      }}
    >
      <button
        title="Previous track"
        aria-label="Previous track"
        on:click={() => skip(-1)}
      />
      <button
        title="Play"
        aria-label="Play"
        aria-pressed={isPlaying}
        on:click={() => void play()}
      />
      <button title="Pause" aria-label="Pause" on:click={() => pause()} />
      <button title="Stop" aria-label="Stop" on:click={() => stop()} />
      <button
        title="Next track"
        aria-label="Next track"
        on:click={() => skip(1)}
      />
    </div>
    <button
      class="mute"
      title="Toggle mute (M)"
      aria-label={() => (volume() ? 'Mute' : 'Unmute')}
      aria-pressed={() => volume() === 0}
      on:click={() => toggleMute()}
    />
    <input
      class="volume"
      type="range"
      min={0}
      max={1}
      step={0.01}
      model:valueAsNumber={volume}
      aria-label="Volume"
      aria-valuetext={() => Math.round(volume() * 100) + '%'}
    />
  </section>
)
