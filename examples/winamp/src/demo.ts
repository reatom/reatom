const songs = [
  { title: 'Chrome Waves (Winamp Mix)', bpm: 120, roots: [0, -5, -3, -7] },
  { title: 'Midnight Radio', bpm: 96, roots: [-7, -3, 0, -5] },
  { title: 'Electric Daydream', bpm: 128, roots: [0, 3, 5, -2] },
  { title: 'Last Train Home', bpm: 80, roots: [-5, -7, -3, 0] },
]

export const demoTracks = songs.map(({ title, bpm }, demo) => ({
  demo,
  fileName: `Reatom - ${title}`,
  duration: (64 * 60) / bpm,
}))

export const sampleRate = 44100
const tau = Math.PI * 2

// Render a short stereo synth arrangement on demand so the demo works offline.
export function renderDemo(index: number) {
  const song = songs[index]
  const frames = Math.round(demoTracks[index].duration * sampleRate)
  const buffer = new ArrayBuffer(44 + frames * 4)
  const header = new DataView(buffer)
  const samples = new Int16Array(buffer, 44)

  header.setUint32(0, 0x52494646) // RIFF
  header.setUint32(4, buffer.byteLength - 8, true)
  header.setUint32(8, 0x57415645) // WAVE
  header.setUint32(12, 0x666d7420) // fmt
  header.setUint32(16, 16, true)
  header.setUint16(20, 1, true)
  header.setUint16(22, 2, true)
  header.setUint32(24, sampleRate, true)
  header.setUint32(28, sampleRate * 4, true)
  header.setUint16(32, 4, true)
  header.setUint16(34, 16, true)
  header.setUint32(36, 0x64617461) // data
  header.setUint32(40, samples.byteLength, true)

  const step = 30 / song.bpm
  const notes = [0, 7, 12, 15, 19, 15, 12, 7]
  for (let n = 0; n < 128; n++) {
    const bar = Math.floor(n / 8)
    const root = song.roots[bar % 4]
    const bass = tau * 65.406 * 2 ** (root / 12)
    const note = notes[(n * (index * 2 + 1) + Math.floor(bar / 4)) % 8]
    const lead = bass * 4 * 2 ** (note / 12)
    const pan = 0.4 * Math.sin(n * 0.75)
    const start = Math.round(n * step * sampleRate)
    const end = Math.round((n + 1) * step * sampleRate)
    for (let i = start; i < end; i++) {
      const t = (i - start) / sampleRate
      const envelope = Math.min(1, t * 250, (step - t) * 100)
      const kick =
        n % 2
          ? 0
          : Math.sin(300 * t + 14 * (1 - Math.exp(-40 * t))) * Math.exp(-15 * t)
      const noise = Math.random() - 0.5
      const hat = noise * Math.exp(n % 4 === 2 ? -24 * t : -90 * t)
      const beat =
        0.36 * kick + 0.25 * hat + 0.22 * Math.sin(bass * t) * Math.exp(-5 * t)
      const bell =
        0.17 *
        Math.sin(lead * t + 0.6 * Math.sin(lead * 2 * t)) *
        Math.exp(-9 * t)
      const gain = envelope * 32767 * Math.min(1, (frames - i) / sampleRate)
      samples[2 * i] = gain * (beat + bell * (1 + pan))
      samples[2 * i + 1] = gain * (beat + bell * (1 - pan))
    }
  }
  return new Blob([buffer], { type: 'audio/wav' })
}
