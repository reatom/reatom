import { effect } from '@reatom/core'

import { analyser } from '../audioGraph'
import { sampleRate } from '../demo'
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

function glow(x: number, center: number, width: number) {
  return Math.exp(-(((x - center) / width) ** 2))
}

function idleLevel(x: number, jitter: number) {
  const shape =
    1.8 +
    5 * glow(x, 21, 10) +
    32 * glow(x, 36, 11) +
    10 * glow(x, 52, 16) +
    8 * glow(x, 73, 10)
  return 1 + (0.52 + 0.48 * jitter) * shape
}

function dotColor(x: number, y: number, jitter: number, white: boolean) {
  if (y < 3 && x > 32 && x < 82) return '#ff673b'
  const warm = y < 2 || x + y * 0.22 < 44 + 3 * jitter
  if (!warm) return white ? '#ebfff4' : '#70f5df'
  if (white) return '#ffefbf'
  return x < 33 ? '#ffb452' : '#ff793e'
}

function addGlow(ctx: CanvasRenderingContext2D) {
  if (!('filter' in ctx)) return
  ctx.save()
  ctx.globalCompositeOperation = 'lighter'
  ctx.filter = 'blur(4px) saturate(180%)'
  ctx.globalAlpha = 0.9
  ctx.drawImage(ctx.canvas, 0, 0)
  ctx.filter = 'blur(12px) saturate(180%)'
  ctx.globalAlpha = 0.4
  ctx.drawImage(ctx.canvas, 0, 0)
  ctx.restore()
}

function drawSpectrum(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d')!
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
          const white = noise > 0.82 || Math.abs(y - level * 0.62) < 1.5
          ctx.fillStyle = dotColor(x, y, jitter, white)
          const brightness = y < 3 || white ? 1 : 0.38 + 0.62 * noise
          ctx.globalAlpha = y >= level ? 0.18 + 0.45 * noise : brightness
          ctx.fillRect(18 + x * 11.15, 498 - y * 11, 6.6, 6.5)
        }
      }
      addGlow(ctx)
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
      <span class="format">{formatInfo}</span>
      <span>
        {() => {
          const track = currentTrack()
          if (!track) return ''
          if ('demo' in track) return '16-bit PCM'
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
