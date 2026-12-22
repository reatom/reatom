import type { Level } from '../engine/build.ts'
import { first } from './first.ts'
import { stairs } from './stairs.ts'
import { triangle } from './triangle.ts'

export const levels: Level[] = [first, triangle, stairs]
