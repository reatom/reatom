import { effect } from '@reatom/core'

import { analyser } from '../audioGraph'
import { bitsPerSample, sampleRate } from '../demo'
import { adjustment } from '../metal/controls'
import {
  currentTrack,
  duration,
  formatClock,
  isPlaying,
  message,
  openFolder,
  position,
  queue,
  trackTitle,
} from '../model'
import { playerWindow } from '../windowControls'

const columns = 100
const rows = 45
const pitchX = 11.15
const pitchY = 11
const grid = [16, 12, columns * pitchX, rows * pitchY] as const

function glow(x: number, center: number, width: number) {
  return Math.exp(-(((x - center) / width) ** 2))
}

function idleLevel(x: number, jitter: number) {
  const shape =
    2 * glow(x, 0, 20) +
    6 * glow(x, 24, 14) +
    26 * glow(x, 36, 10) +
    15 * glow(x, 47, 12) +
    10 * glow(x, 69, 15)
  return 1 + (0.6 + 0.4 * jitter) * shape
}

function dotColor(x: number, y: number, jitter: number, white: boolean) {
  const warm = x + y * 0.18 < 46 + 3 * jitter
  if (!warm) return white ? '#eefffa' : '#59eddb'
  if (white) return '#fff3cd'
  return x < 31 ? '#ffc564' : '#ff8238'
}

function drawSpectrum(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d')!
  const baseline = ctx.createLinearGradient(0, 0, canvas.width, 0)
  baseline.addColorStop(0, '#ff9646')
  baseline.addColorStop(0.18, '#ffd48c')
  baseline.addColorStop(0.4, '#ff4625')
  baseline.addColorStop(0.72, '#ff3922')
  baseline.addColorStop(0.84, '#ffc278')
  baseline.addColorStop(0.96, '#c3fff4')

  // One pixel of light per LED. Interpolating this small map produces a
  // soft halo even on browsers without CanvasRenderingContext2D.filter.
  const bloom = document.createElement('canvas')
  bloom.width = columns
  bloom.height = rows
  const halo = bloom.getContext('2d')!
  const heights = new Float32Array(columns)
  const peaks = new Float32Array(columns)
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  let frame = 0
  let view: Window = window

  const rendering = effect(() => {
    view.cancelAnimationFrame(frame)
    view = playerWindow()
    const meter = analyser()
    const playing = isPlaying()
    const bins = new Uint8Array(meter?.frequencyBinCount ?? 0)
    const hz = meter ? meter.context.sampleRate / meter.fftSize : 1
    let previous = -Infinity

    function draw(time: number) {
      if (playing && !motion.matches) frame = view.requestAnimationFrame(draw)
      if (time - previous < 32) return
      previous = time
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      halo.clearRect(0, 0, columns, rows)
      if (playing) meter?.getByteFrequencyData(bins)

      for (let x = 0; x < columns; x++) {
        const jitter = Math.sin(x * 13.41 + Math.cos(x * 7.72)) ** 2
        let level = heights[x]
        if (playing) {
          const start = Math.floor((35 * 500 ** (x / columns)) / hz)
          const end = Math.ceil((35 * 500 ** ((x + 1) / columns)) / hz)
          let strength = 0
          for (let i = start; i < end; i++)
            strength = Math.max(strength, bins[i] ?? 0)
          level = Math.max(level - 1.1, 1 + 41 * (strength / 255) ** 2.6)
          peaks[x] = Math.max(level, peaks[x] - 0.32)
        } else if (!level) {
          level = idleLevel(x, jitter)
          peaks[x] = level * (1 + jitter * 0.34)
        }
        heights[x] = level
        for (let y = 0; y < Math.min(rows, Math.ceil(peaks[x])); y++) {
          const noise = Math.sin(x * 33.67 + y * 17.1 + Math.cos(y * x)) ** 2
          const white = noise > 0.78 || Math.abs(y - level * 0.54) < 1.4
          const base = y < 2 || (y === 2 && noise < 0.65)
          ctx.fillStyle = base ? baseline : dotColor(x, y, jitter, white)
          const brightness = base || white ? 1 : 0.64 + 0.36 * noise
          const intensity = y >= level ? 0.08 + 0.83 * noise : brightness
          const centerX = grid[0] + (x + 0.5) * pitchX
          const centerY = grid[1] + (rows - y - 0.5) * pitchY
          // A tight halo around the core keeps the gaps dark at every scale.
          ctx.globalAlpha = intensity * 0.24
          ctx.fillRect(centerX - 4.6, centerY - 4.3, 9.2, 8.6)
          ctx.globalAlpha = intensity
          ctx.fillRect(centerX - 3.4, centerY - 3.2, 6.8, 6.4)
        }
      }
      halo.drawImage(canvas, ...grid, 0, 0, columns, rows)
      ctx.save()
      ctx.globalCompositeOperation = 'screen'
      ctx.globalAlpha = 0.17
      ctx.drawImage(bloom, ...grid)
      ctx.restore()
    }
    draw(0)
  }, 'renderSpectrum')

  return () => {
    rendering.unsubscribe()
    view.cancelAnimationFrame(frame)
  }
}

function statusLine() {
  const track = currentTrack()
  if (message()) return message()
  if (openFolder.pending()) return 'Reading music folder…'
  if (!track) return 'Use ADD to open files or a music folder'
  const length = duration() ? ` (${formatClock(duration())})` : ''
  return `${queue().slot + 1}. ${trackTitle(track)}${length} - WINAMP`
}

function formatInfo() {
  const track = currentTrack()
  if (!track) return 'STOPPED'
  if ('demo' in track) return 'STEREO'
  return track.fileName.split('.').pop()?.toUpperCase()
}

export const Visualizer = () => (
  <section
    class="display"
    aria-label="Now playing"
    css:progress={() =>
      duration() ? (100 * position()) / duration() + '%' : '0%'
    }
  >
    <canvas
      width={1150}
      height={510}
      ref={drawSpectrum}
      aria-label="Audio spectrum"
    />
    <div class="readout">
      <time>{() => formatClock(position())}</time>
      <strong aria-hidden="true">{adjustment}</strong>
      <span class="format">{formatInfo}</span>
      <span>
        {() => {
          const track = currentTrack()
          if (!track) return ''
          if ('demo' in track) return `${bitsPerSample}-bit PCM`
          if ('file' in track && duration())
            return `${Math.round((track.file.size * 8) / duration() / 1000)} kbps`
          return ''
        }}
      </span>
      <span>
        {() => {
          const track = currentTrack()
          const rate =
            track && 'demo' in track
              ? sampleRate
              : analyser()?.context.sampleRate
          return rate ? `${rate / 1000} kHz` : ''
        }}
      </span>
    </div>
    <div class="current-title" aria-live="polite" title={statusLine}>
      {statusLine}
    </div>
  </section>
)
