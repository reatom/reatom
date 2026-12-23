import type { Level } from '../engine/build.ts'
import { carousel } from './carousel.ts'
import { first } from './first.ts'
import { magnet } from './magnet.ts'
import { mill } from './mill.ts'
import { moon } from './moon.ts'
import { stairs } from './stairs.ts'
import { triangle } from './triangle.ts'

export const levels: Level[] = [
  first,
  triangle,
  mill,
  stairs,
  magnet,
  carousel,
  moon,
]
