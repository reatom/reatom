import { atom, effect } from '@reatom/core'

import {
  eqEnabled,
  equalizerBands,
  getEqualizerGains,
  preamp,
} from './equalizer'
import { createControlSounds } from './metal/sounds'

export const analyser = atom<AnalyserNode | null>(null, 'analyser')

export function createAudioGraph(element: HTMLAudioElement) {
  const context = new AudioContext()
  const source = context.createMediaElementSource(element)
  const gain = context.createGain()
  const meter = context.createAnalyser()
  meter.fftSize = 4096
  meter.smoothingTimeConstant = 0.78
  analyser.set(meter)

  const filters = equalizerBands.map((band) => {
    const filter = context.createBiquadFilter()
    filter.type = band.type
    filter.frequency.value = band.frequency
    filter.Q.value = band.q
    return filter
  })

  let output: AudioNode = source
  for (const filter of filters) output = output.connect(filter)
  output.connect(gain).connect(meter).connect(context.destination)

  const sync = effect(() => {
    const enabled = eqEnabled()
    const gains = getEqualizerGains()
    const time = context.currentTime
    filters.forEach((filter, index) => {
      filter.gain.setTargetAtTime(enabled ? gains[index] : 0, time, 0.015)
    })
    gain.gain.setTargetAtTime(enabled ? 10 ** (preamp() / 20) : 1, time, 0.015)
  }, 'syncEqualizer')

  return {
    sounds: createControlSounds(context),
    resume: () => context.resume(),
    dispose() {
      sync.unsubscribe()
      analyser.set(null)
      void context.close()
    },
  }
}
