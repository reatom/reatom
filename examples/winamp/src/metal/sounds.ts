import url from './controls.wav'

// Three press/release pairs per mechanism, followed by three single detents.
// Each cell lasts 72 ms, including its fade to silence. See controls.LICENSE.
const offsets = { play: 0, stop: 6, rocker: 12, switch: 18, tick: 24 }
export type ControlSound = {
  kind: keyof typeof offsets
  speed: number
  level: number
  dwell?: number
}

export function createControlSounds(context: AudioContext) {
  // Bypass the music filters and spectrum analyser.
  const output = context.createGain()
  output.connect(context.destination)
  let buffer: AudioBuffer | undefined
  fetch(url)
    .then((response) => response.arrayBuffer())
    .then((bytes) => context.decodeAudioData(bytes))
    .then((decoded) => {
      buffer = decoded
    })
    .catch(() => {
      // An unavailable skin asset must never interrupt playback.
    })

  return {
    sync(volume: number, active: boolean) {
      output.gain.value = active ? volume * 0.26 : 0
    },
    press({ kind, speed, level, dwell = 0 }: ControlSound) {
      const samples = buffer
      if (!output.gain.value || !samples) return
      const take = Math.floor(Math.random() * 3)
      const index = offsets[kind] + take * (kind === 'tick' ? 1 : 2)
      const rate = speed * (0.98 + Math.random() * 0.04)
      const start = context.currentTime
      const strike = (cell: number, when: number) => {
        if (!output.gain.value || context.state === 'closed') return
        if (context.state !== 'running') void context.resume().catch(() => {})
        const source = context.createBufferSource()
        source.buffer = samples
        source.playbackRate.value = rate
        const gain = context.createGain()
        gain.gain.value = level
        source.connect(gain).connect(output)
        source.start(when, cell * 0.072, 0.072)
      }
      strike(index, start)
      if (kind === 'tick') return
      return () =>
        strike(index + 1, Math.max(context.currentTime, start + dwell / 1000))
    },
  }
}
