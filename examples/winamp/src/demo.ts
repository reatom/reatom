import { songs } from './music'

export const sampleRate = 44100
export const bitsPerSample = 8

const stepsPerBar = (pattern: string) => pattern.replaceAll(' ', '').length

export const demoTracks = songs.map(({ title, bpm, bass, phrases }, demo) => ({
  demo,
  fileName: `Reatom - ${title}`,
  duration: (phrases.length * 4 * stepsPerBar(bass) * 15) / bpm,
}))

const triangle = (phase: number) => 1 - 4 * Math.abs(phase - 0.5)
const waves = {
  square: (phase: number) => (phase < 0.5 ? 1 : -1),
  pulse: (phase: number) => (phase < 0.25 ? 1 : -1 / 3),
  saw: (phase: number) => phase * 2 - 1,
  bell: (phase: number) => triangle(phase) + 0.3 * triangle((phase * 3) % 1),
  bass: (phase: number) => triangle(phase) + (phase < 0.25 ? 0.3 : -0.1),
}

function drumKit() {
  let seed = 2019
  let previous = 0
  const drums: Record<string, Float32Array> = {
    k: new Float32Array(sampleRate * 0.3),
    s: new Float32Array(sampleRate * 0.2),
    h: new Float32Array(sampleRate * 0.07),
  }
  for (let i = 0; i < drums.k.length; i++) {
    const t = i / sampleRate
    const attack = Math.min(1, t * 1000)
    drums.k[i] =
      Math.sin(330 * t + 19 * (1 - Math.exp(-45 * t))) *
      attack *
      Math.exp(-19 * t)
    seed = (seed * 16807) % 2147483647
    const noise = seed / 1073741824 - 1
    if (i < drums.s.length) {
      drums.s[i] =
        (0.65 * noise + 0.5 * Math.sin(1160 * t) * Math.exp(-16 * t)) *
        attack *
        Math.exp(-26 * t)
    }
    if (i < drums.h.length) {
      drums.h[i] = 0.25 * (noise - previous) * attack * Math.exp(-78 * t)
    }
    previous = noise
  }
  return drums
}

export function renderDemo(index: number): Blob {
  const song = songs[index]
  const frames = Math.round(demoTracks[index].duration * sampleRate)
  const mix = new Float32Array(frames * 2)
  const drums = drumKit()
  const barLength = stepsPerBar(song.bass)
  const beat = song.drums.replaceAll(' ', '')
  const fill = beat.slice(0, -4) + song.fill
  const step = (15 * sampleRate) / song.bpm
  const frame = (tick: number) =>
    Math.round((tick + (tick % 2) * song.swing) * step)

  function play(
    pattern: string,
    start: number,
    root: number,
    octave: number,
    voice: keyof typeof waves,
    gain: number,
    pan: number,
    decay: number,
  ) {
    for (const note of pattern.replaceAll(' ', '').matchAll(/[0-9a-f]-*/g)) {
      const tick = start + note.index
      const offset = frame(tick)
      const length = Math.min(
        frames - offset,
        frame(tick + note[0].length) - offset,
      )
      const degree = root + parseInt(note[0], 16) - 2
      const pitch =
        song.tonic +
        song.scale[(degree + 7) % 7] +
        12 * (octave + Math.floor(degree / 7))
      const speed = (440 * 2 ** ((pitch - 69) / 12)) / sampleRate
      const volume = gain * (tick % 4 === 0 ? 1 : 0.86)
      const wave = waves[voice]
      const vibrato = voice === song.lead && note[0].length > 2
      let phase = 0
      let level = 0
      for (let i = 0; i < length; i++) {
        const t = i / sampleRate
        const envelope =
          Math.min(1, t * 250, (length - i) / 700) / (1 + t * decay)
        level += (wave(phase) - level) * 0.35
        const sample = volume * level * envelope
        mix[2 * (offset + i)] += sample * (1 - pan)
        mix[2 * (offset + i) + 1] += sample * (1 + pan)
        phase += speed
        if (vibrato && t > 0.12) phase += 0.004 * speed * triangle((t * 5) % 1)
        if (phase >= 1) phase--
      }
    }
  }

  song.phrases.forEach(([chords, ...bars], section) => {
    bars.forEach((melody, bar) => {
      const start = (section * 4 + bar) * barLength
      const root = Number(chords[bar])
      const end = section === song.phrases.length - 1 && bar === 3
      const quiet = section === 2 && bar < 2
      const held = '1'.padEnd(barLength, '-')
      const lead = song.lead
      const gain = lead === 'square' ? 0.21 : 0.33
      play(melody, start, 1, 0, lead, gain, -0.09, 1.6)
      play(melody, start + 3, 1, 0, lead, gain * 0.22, 0.65, 3)
      play(quiet || end ? held : song.bass, start, root, -2, 'bass', 0.45, 0, 2)
      const arp = end ? '1-3-5-8---' : song.arp
      play(arp, start, root, -1, 'bell', 0.19, bar % 2 ? 0.48 : -0.48, 7)

      if (quiet) return
      const pattern = end ? 'k' : bar === 3 ? fill : beat
      for (const hit of pattern.matchAll(/[ksh]/g)) {
        const offset = frame(start + hit.index)
        const samples = drums[hit[0]]
        const volume = song.drumGain * (hit.index % 4 === 0 ? 1 : 0.7)
        for (let i = 0; i < samples.length && offset + i < frames; i++) {
          mix[2 * (offset + i)] += samples[i] * volume
          mix[2 * (offset + i) + 1] += samples[i] * volume
        }
      }
    })
  })

  return encodeWav(mix)
}

function encodeWav(mix: Float32Array) {
  const buffer = new ArrayBuffer(44 + mix.length)
  const header = new DataView(buffer)
  const samples = new Uint8Array(buffer, 44)

  header.setUint32(0, 0x52494646) // RIFF
  header.setUint32(4, buffer.byteLength - 8, true)
  header.setUint32(8, 0x57415645) // WAVE
  header.setUint32(12, 0x666d7420) // fmt
  header.setUint32(16, 16, true)
  header.setUint16(20, 1, true)
  header.setUint16(22, 2, true)
  header.setUint32(24, sampleRate, true)
  header.setUint32(28, sampleRate * 2, true)
  header.setUint16(32, 2, true)
  header.setUint16(34, bitsPerSample, true)
  header.setUint32(36, 0x64617461) // data
  header.setUint32(40, samples.byteLength, true)

  let peak = 0
  for (let i = 0; i < mix.length; i++) peak = Math.max(peak, Math.abs(mix[i]))
  const gain = 114 / peak
  for (let i = 0; i < mix.length; i++) {
    const fade = Math.min(1, (mix.length - i) / sampleRate)
    samples[i] = 128 + Math.round(gain * mix[i] * fade)
  }

  return new Blob([buffer], { type: 'audio/wav' })
}
