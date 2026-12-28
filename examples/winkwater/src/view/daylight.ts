import { Color } from 'three'

/** One sky and the light it casts. The colour below the horizon fills shadows. */
const light = (sun: string, sky: string, ground: string, power: number) => ({
  sun: new Color(sun),
  sky: new Color(sky),
  ground: new Color(ground),
  power,
})

const day = light('#fff0d4', '#d6e8ff', '#c39a90', 3.1)
const morning = light('#ffe1ac', '#d4e4ff', '#f69580', 3.5)
const evening = light('#ffd5b0', '#b9c9ff', '#da829a', 2.95)
const night = light('#d7e7ff', '#99b3fc', '#ab779c', 2.3)

interface SkyState {
  colours: {
    top: string
    middle: string
    low: string
    near: string
    far: string
  }
  light: ReturnType<typeof light>
  disc?: 'moon' | 'sun'
}

const clear: SkyState = {
  colours: {
    top: '#2f86d6',
    middle: '#a4d8f4',
    low: '#ffeccb',
    near: '#ffffff',
    far: '#f2c3b2',
  },
  light: day,
}
const dawn: SkyState = {
  colours: {
    top: '#7866ac',
    middle: '#ffac90',
    low: '#ffdc9b',
    near: '#ffe0bc',
    far: '#ba7195',
  },
  light: morning,
  disc: 'sun',
}
const dusk: SkyState = {
  colours: {
    top: '#323277',
    middle: '#a770ac',
    low: '#ffa97c',
    near: '#fac0b0',
    far: '#654780',
  },
  light: evening,
  disc: 'moon',
}
const midnight: SkyState = {
  colours: {
    top: '#121849',
    middle: '#384887',
    low: '#a67eb6',
    near: '#a5bbee',
    far: '#423d88',
  },
  light: night,
  disc: 'moon',
}

const normal: SkyState = {
  colours: {
    top: '#6f86bd',
    middle: '#c9b9d2',
    low: '#ffdcb8',
    near: '#fff0e2',
    far: '#e3b3a8',
  },
  light: day,
}
const calmDry: SkyState = {
  colours: {
    top: '#7d6b9e',
    middle: '#d79aa6',
    low: '#ffd9b8',
    near: '#ffe6d0',
    far: '#f3b9a6',
  },
  light: day,
}
const calmGreen: SkyState = {
  colours: {
    top: '#4f8fae',
    middle: '#a9d6cf',
    low: '#fdf0d2',
    near: '#fff8e6',
    far: '#cfe3cf',
  },
  light: day,
}

/** Before and after the flower drinks. Keep the calm study and title intact. */
export const daylight = (id: string, calm: boolean): [SkyState, SkyState] => {
  if (calm) return [calmDry, calmGreen]
  switch (id) {
    case 'stem':
      return [dawn, { ...clear, disc: 'sun' }]
    case 'pipe':
      return [
        {
          colours: {
            top: '#2167a4',
            middle: '#75c5d6',
            low: '#ffedca',
            near: '#f6ffff',
            far: '#89b6db',
          },
          light: light('#fff7e2', '#b3eaff', '#a8acba', 3.45),
        },
        clear,
      ]
    case 'bloom':
      return [dusk, midnight]
    case 'mega':
      return [midnight, dawn]
    default:
      return [normal, clear]
  }
}
