import type { Mood } from '../../../lanternfold/src/engine/build.ts'

import * as first from '../../../lanternfold/src/levels/moods.ts'

/** The moods of the first game, but roofs do not look like moving parts. */
const roofs = (mood: Mood, ...roof: Mood['tones'][number]): Mood => ({
  ...mood,
  tones: mood.tones.map((tone, i) => (i === 6 ? roof : tone)),
})
export const peach = roofs(first.peach, '#f28a7c', '#d9605f', '#b04a5c')
export const mint = roofs(first.mint, '#4aa7a4', '#2f8088', '#28637a')
export const violet = roofs(first.violet, '#6cc3c0', '#4597a6', '#38748f')
export const night = roofs(first.night, '#7f9bf0', '#5570d0', '#4353ab')

const WOOD: Mood['tones'][number] = ['#b98a6a', '#8d6255', '#6d4a4d']
const WATER: Mood['tones'][number] = ['#e8fbff', '#58c4dd', '#8f9bb5']

export const sand: Mood = {
  sky: ['#6fa8c9', '#f2cf9d', '#fdeccb'],
  dusk: ['#23264f', '#4d4a80', '#9a7596'],
  shade: '#a6a2dd',
  glow: '#ffe08f',
  tones: [
    ['#fff6df', '#f0d3a2', '#cfa07e'],
    ['#f7e0b4', '#dfae7c', '#b5806f'],
    ['#4aa8c9', '#2f7fae', '#2f6590'],
    WOOD,
    ['#a3bf72', '#75a067', '#54806a'],
    WATER,
    ['#f08a62', '#d2634f', '#a34d52'],
  ],
}

export const sea: Mood = {
  sky: ['#4f8fd0', '#8fc9e6', '#e3f4ea'],
  dusk: ['#111f4c', '#254a80', '#5a86ad'],
  shade: '#8fa8e6',
  glow: '#fff0a6',
  tones: [
    ['#fbfdff', '#c5dcee', '#8fb3d3'],
    ['#dcebf7', '#8fb8da', '#5f8dbd'],
    ['#ff8f6b', '#e0645d', '#b54c60'],
    WOOD,
    ['#6fbf97', '#439a8c', '#327a82'],
    WATER,
    ['#5f8fe0', '#416cc2', '#36549e'],
  ],
}

export const rose: Mood = {
  sky: ['#d77fa1', '#f5b7ae', '#ffe6cf'],
  dusk: ['#271c4e', '#573a7c', '#a4628f'],
  shade: '#aa9ce2',
  glow: '#ffe19a',
  tones: [
    ['#fff4f1', '#f3c6cf', '#cf94b3'],
    ['#fbd9dc', '#e39bb0', '#b5709a'],
    ['#4fbfae', '#33959d', '#2d728c'],
    WOOD,
    ['#93c99a', '#5fa58f', '#46838a'],
    WATER,
    ['#ee7393', '#cf4f7a', '#9f3f6e'],
  ],
}
