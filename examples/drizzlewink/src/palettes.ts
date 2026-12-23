/** Colors of the three constant face shades: top, left (+Z) and right (+X). */
export type Tone = readonly [top: string, left: string, right: string]

export type Motif = 'dust' | 'star' | 'fog' | 'rain' | 'sun'

export interface Palette {
  sky: readonly [top: string, bottom: string]
  path: Tone
  wall: Tone
  bed: Tone
  move: Tone
  leaf: readonly [light: string, dark: string]
  accent: string
  motif: Motif
}

/** One palette per level, in level order. */
export const palettes: readonly Palette[] = [
  {
    sky: ['#8c3b2a', '#e59a45'],
    path: ['#fff0c9', '#e3bd84', '#c4935c'],
    wall: ['#c8743f', '#a9512f', '#7d3526'],
    bed: ['#9c4f30', '#7a3827', '#5b2a22'],
    move: ['#2f8f8a', '#1f6f70', '#164f55'],
    leaf: ['#c79a3a', '#a87a2e'],
    accent: '#ffd65a',
    motif: 'dust',
  },
  {
    sky: ['#3d1f4d', '#d9584a'],
    path: ['#ffe6c4', '#dba67f', '#b67a63'],
    wall: ['#a5505a', '#82394f', '#5c2743'],
    bed: ['#6e3350', '#542541', '#3c1a34'],
    move: ['#e09a3e', '#b87029', '#8a4d22'],
    leaf: ['#7f8f4d', '#5f7440'],
    accent: '#7ee0c8',
    motif: 'dust',
  },
  {
    sky: ['#191a45', '#5a3f8f'],
    path: ['#f3e9ff', '#b9a5de', '#8f7cba'],
    wall: ['#5b56a6', '#443f86', '#2f2b63'],
    bed: ['#3c3a78', '#2d2a5d', '#201d45'],
    move: ['#e8834a', '#bd5c35', '#8c3f2c'],
    leaf: ['#5f9f8f', '#467d76'],
    accent: '#ffd970',
    motif: 'star',
  },
  {
    sky: ['#06262f', '#0f6a6b'],
    path: ['#e6fbec', '#93cdb8', '#66a596'],
    wall: ['#2f8379', '#1f635f', '#134547'],
    bed: ['#1c5650', '#14413f', '#0d2e31'],
    move: ['#d9b04a', '#a87f33', '#785826'],
    leaf: ['#7fbf5a', '#579548'],
    accent: '#ffb85c',
    motif: 'star',
  },
  {
    sky: ['#2c4a6e', '#f0a48c'],
    path: ['#fff6e6', '#d8c2b4', '#ab9696'],
    wall: ['#6f8198', '#53637d', '#3a4761'],
    bed: ['#4b6a63', '#39514f', '#293b40'],
    move: ['#c4574f', '#983e41', '#6d2b36'],
    leaf: ['#9cc06a', '#73994f'],
    accent: '#ffe07a',
    motif: 'fog',
  },
  {
    sky: ['#1f3340', '#7c98a0'],
    path: ['#f7f4e4', '#c3c6b8', '#95a09a'],
    wall: ['#5d7a80', '#446067', '#2f464e'],
    bed: ['#3e6a4a', '#2f5140', '#223b33'],
    move: ['#e6b93c', '#b48628', '#80591f'],
    leaf: ['#8fd06b', '#5fa34f'],
    accent: '#8be3ff',
    motif: 'rain',
  },
  {
    sky: ['#0e4a5c', '#58c0a6'],
    path: ['#fffbe2', '#cfd9a8', '#9fb486'],
    wall: ['#3f9b7c', '#2c7a68', '#1c5753'],
    bed: ['#2f7a4a', '#235c40', '#184435'],
    move: ['#e0713f', '#b14f30', '#7f3527'],
    leaf: ['#b5e05f', '#7dbb4d'],
    accent: '#fff07a',
    motif: 'rain',
  },
  {
    sky: ['#2a6fb0', '#ffd98a'],
    path: ['#fffdf0', '#e8d6a4', '#c2a878'],
    wall: ['#4f9a5c', '#377a50', '#255844'],
    bed: ['#63b04c', '#478c42', '#306a3b'],
    move: ['#8a4fa8', '#6a3a88', '#4a2966'],
    leaf: ['#d2ee62', '#93cf4c'],
    accent: '#ffc93d',
    motif: 'sun',
  },
]
