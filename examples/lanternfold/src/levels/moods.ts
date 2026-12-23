import type { Mood } from '../engine/build.ts'

/**
 * Tones: 0 floor, 1 wall, 2 things that move and roofs, 3 wood, 4 leaves, 5
 * water, 6 second wall, 7 free. Each is top, right side, left side.
 */
const WOOD: Mood['tones'][number] = ['#b98a6a', '#8d6255', '#6d4a4d']
const WATER: Mood['tones'][number] = ['#e8fbff', '#58c4dd', '#8f9bb5']

export const peach: Mood = {
  sky: ['#f3a7a0', '#f9cfae', '#fde8cb'],
  dusk: ['#2c2b5e', '#5a4a86', '#a5719c'],
  shade: '#a9a3e0',
  glow: '#ffdd8a',
  tones: [
    ['#fff3e0', '#f4c9ae', '#dd9f9b'],
    ['#fbdcc3', '#eda58f', '#cc7f88'],
    ['#4fc3b4', '#2f9ba0', '#2a7a8c'],
    WOOD,
    ['#8fc58a', '#5da583', '#458a7c'],
    WATER,
    ['#f7c4b4', '#e08a86', '#b96a80'],
  ],
}

export const mint: Mood = {
  sky: ['#6fb9b7', '#a9dcc3', '#eaf3cd'],
  dusk: ['#16294f', '#2b4d78', '#5d8aa0'],
  shade: '#93b4e6',
  glow: '#fff0a0',
  tones: [
    ['#fbfbe6', '#c5e2c9', '#8fc2bb'],
    ['#d8efd2', '#86c3b0', '#5a9ca3'],
    ['#ff9a76', '#e36f63', '#bd5464'],
    WOOD,
    ['#5fae7c', '#3b8a74', '#2d6f6a'],
    WATER,
    ['#b9e0cf', '#6bb0a8', '#478894'],
  ],
}

export const violet: Mood = {
  sky: ['#8c7bd0', '#d59ccb', '#ffd3c0'],
  dusk: ['#1c1c48', '#3f3277', '#80569a'],
  shade: '#a59de8',
  glow: '#ffd98c',
  tones: [
    ['#fdf0f6', '#dcc0e6', '#ab93d3'],
    ['#ead2ee', '#b592d6', '#8470bd'],
    ['#ffc15e', '#ee9450', '#cc6f5a'],
    WOOD,
    ['#7fc8b0', '#4f9fa3', '#3d7d95'],
    WATER,
    ['#cfb0e2', '#9678c8', '#6a5aae'],
  ],
}

export const night: Mood = {
  sky: ['#4a5fc1', '#8f8fe0', '#f6c6dc'],
  dusk: ['#0f1238', '#2a2766', '#5c3f86'],
  shade: '#9a9ae6',
  glow: '#fff1b0',
  tones: [
    ['#fffdf2', '#c9d2f4', '#97a3de'],
    ['#dfe4fb', '#93a2e2', '#6a78c4'],
    ['#ff9fa6', '#e46f91', '#b9558c'],
    WOOD,
    ['#83d0c0', '#4f9fb2', '#3d7da3'],
    WATER,
    ['#ffe2a8', '#efb277', '#cd8676'],
  ],
}
