// @jsxRuntime classic
// @jsx h
import { h } from '@reatom/jsx'

import { soundOn } from '../model.ts'
import { RoundButton } from './RoundButton.tsx'

/** It shows what is now: waves, or a cross. */
export const SoundButton = () => (
  <RoundButton
    icon={() => (soundOn() ? 'sound' : 'mute')}
    label={() => (soundOn() ? 'Sound on' : 'Sound off')}
    onPress={() => soundOn.toggle()}
  />
)
