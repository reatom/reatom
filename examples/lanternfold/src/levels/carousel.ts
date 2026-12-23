import { type Level, PartBuilder } from '../engine/build.ts'
import { violet } from './moods.ts'

// Every quarter turn makes one level step out of a two-floor jump.
const yard = new PartBuilder('yard', {
  mover: { kind: 'turn', axis: 'y', pivot: [0, 0, 0], start: 3 },
})
  .path([-1, 0, -1], [-1, 0, 0])
  .path([2, 2, 1], [2, 2, 0])
  .fill([2, 0, 0], [2, 1, 1])
  .path([-1, 4, 2], [-1, 4, 3])
  .fill([-1, 0, 2], [-1, 3, 3])
  .path([-3, 6, 0])
  .face([-3, 6, 0], '+y', 'goal')
  .fill([-3, 0, 0], [-3, 5, 0])
  .deco('disc', [0, -0.5, 0], { size: 4.2 })
  .deco('tree', [3.2, -0.5, -1.6])
  .deco('tree', [2.6, -0.5, -2.4], { size: 1.35 })
  .deco('bush', [3.4, -0.5, -0.7])
  .deco('tree', [-2.6, -0.5, -2.5], { size: 1.2 })
  .deco('bush', [-1.9, -0.5, -3.1])
  .deco('tree', [2.4, -0.5, 2.7])
  .deco('mushroom', [1.7, -0.5, 3.1], { size: 1.3 })
  .deco('mushroom', [2, -0.5, 3.4])
  .face([2, 0, 1], '+x', 'door')
  .face([-1, 0, 3], '+z', 'door')
  .face([-3, 0, 0], '+x', 'door')

export const carousel: Level = {
  id: 'carousel',
  groups: [yard.part],
  start: { at: [-1, 0, 0], look: '+x' },
  goal: { at: [-3, 6, 0] },
  sparks: [{ at: [-1, 4, 2] }],
  frame: { pad: 0.9 },
  mood: violet,
  key: 4,
  text: {
    en: { title: 'The carousel', line: 'Turn the whole world a little.' },
    ru: { title: 'Карусель', line: 'Поверни весь мир. Чуть-чуть.' },
  },
}
