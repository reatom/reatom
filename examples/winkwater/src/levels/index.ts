import type { Level } from '../rules.ts'
import { bamboo } from './bamboo.ts'
import { bloom } from './bloom.ts'
import { cup } from './cup.ts'
import { eye } from './eye.ts'
import { pipe } from './pipe.ts'
import { pond } from './pond.ts'
import { stem } from './stem.ts'
import { stream } from './stream.ts'
import { sun } from './sun.ts'
import { wings } from './wings.ts'

export const levels: readonly Level[] = [
  eye,
  stem,
  stream,
  bamboo,
  cup,
  pipe,
  sun,
  wings,
  pond,
  bloom,
]
