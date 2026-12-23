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
    <div class="keys">
      <button
        class="previous"
        title="Previous track"
        aria-label="Previous track"
        on:click={() => skip(-1)}
      />
      <button
        class="play"
        title="Play"
        aria-label="Play"
        aria-pressed={isPlaying}
        on:click={() => void play()}
      />
      <button
        class="pause"
        title="Pause"
        aria-label="Pause"
        on:click={() => pause()}
      />
      <button
        class="stop"
        title="Stop"
        aria-label="Stop"
        on:click={() => stop()}
      />
      <button
        class="next"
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
