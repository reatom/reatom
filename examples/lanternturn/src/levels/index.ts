import type { TurnLevel } from './build.ts'
import { ferry } from './ferry.ts'
import { finale } from './finale.ts'
import { rise } from './rise.ts'
import { look } from './look.ts'
import { pair } from './pair.ts'
import { behind } from './behind.ts'
import { two } from './two.ts'

export type { TurnLevel }
export const levels: TurnLevel[] = [
  look,
  two,
  rise,
  ferry,
  behind,
  pair,
  finale,
]
