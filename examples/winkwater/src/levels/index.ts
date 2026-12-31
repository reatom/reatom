import type { Block, Level, Plant, Vec } from '../rules.ts'
import { bamboo } from './bamboo.ts'
import { bloom } from './bloom.ts'
import { cup } from './cup.ts'
import { eye } from './eye.ts'
import groundsFile from './grounds.json' with { type: 'json' }
import { mega } from './mega.ts'
import { pipe } from './pipe.ts'
import { pond } from './pond.ts'
import { stem } from './stem.ts'
import { stream } from './stream.ts'
import { sun } from './sun.ts'
import { wings } from './wings.ts'

/** The gardens as rules: only what the player uses. */
export const bare: readonly Level[] = [
  eye,
  stream,
  stem,
  bamboo,
  cup,
  pipe,
  sun,
  wings,
  pond,
  bloom,
  mega,
]
/** `tools/grounds.ts` finds places for grass and plants where nothing changes. */
const grounds = groundsFile as unknown as Record<
  string,
  { grass: Vec[]; plants: Plant[] } | undefined
>
const all = bare.map((level): Level => {
  const ground = grounds[level.id]
  if (!ground) return level
  const grass = ground.grass.map((at): Block => ({ at, type: 'g' }))
  return {
    ...level,
    blocks: [...level.blocks, ...grass],
    plants: ground.plants,
  }
})

/** A public page can show only the finished gardens. */
const count = Number(import.meta.env?.VITE_GARDENS ?? all.length)
export const levels = all.slice(0, count)
