import type { Level } from '../rules.ts'
import { cup } from './cup.ts'
import { eye } from './eye.ts'
import { stem } from './stem.ts'
import { sun } from './sun.ts'

export const levels: readonly Level[] = [eye, stem, cup, sun]
