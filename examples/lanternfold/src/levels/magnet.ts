import { type Level, PartBuilder } from '../engine/build.ts'
import { peach } from './moods.ts'

// Magnet feet: a wall is a floor for someone who stands on it.
const house = new PartBuilder('house')
  .fill([0, -9, 0], [4, 4, 4], { tone: 1 })
  .path([2, 0, 7], [2, 0, 6])
  .path([2, 0, 5], [2, 0, 5], { magnet: ['+y'] })
  .fill([2, -9, 7], [2, -1, 7])
  .fill([2, 4, 4], [2, 4, 4], { magnet: ['+z', '+y'] })
  .fill([2, 4, 1], [2, 4, 3], { magnet: ['+y'] })
  .fill([2, 4, 0], [2, 4, 0], { magnet: ['+y'] })
  .fill([4, 2, 4], [4, 2, 4], { magnet: ['+z', '+x'] })
  .fill([4, 2, 2], [4, 2, 3], { magnet: ['+x'] })
  .face([0, 0, 4], '+z', 'door')
  .deco('tree', [0.1, 4.5, 0.2], { size: 1.2 })
  .deco('bush', [0.2, 4.5, 1.3])
  .deco('chimney', [4, 4.5, 0.1], { size: 1.5, tone: 0 })
  .deco('pot', [4, 4.5, 3.9])
  .deco('pot', [3.2, 4.5, 4])
  // Four floors lower and far behind. Seen from here: the next tile.
  .fill([-2, -9, -6], [-2, -1, -5])
  .fill([-2, 0, -5], [-2, 0, -5], { magnet: ['+y'] })
  .fill([-2, 0, -6], [-2, 0, -6], { magnet: ['+y'] })

for (let x = 1; x <= 3; x++) {
  for (let y = 1; y <= 3; y++) {
    const { blocks } = house.part
    blocks.splice(
      blocks.findIndex((b) => b.at.join() === [x, y, 4].join()),
      1,
    )
  }
}

const dial = new PartBuilder('dial', {
  mover: { kind: 'turn', axis: 'z', pivot: [2, 2, 4], start: 2, pop: 0.45 },
})
  .fill([1, 1, 4], [3, 3, 4], { tone: 2, side: 'trim' })
  .fill([2, 1, 4], [2, 2, 4], { tone: 2, magnet: ['+z'] })
  .fill([3, 2, 4], [3, 2, 4], { tone: 2, magnet: ['+z'] })
  .deco('bolt', [1, 1, 4.52])
  .deco('bolt', [3, 1, 4.52])
  .deco('bolt', [1, 3, 4.52])
  .deco('bolt', [3, 3, 4.52])

export const magnet: Level = {
  id: 'magnet',
  groups: [house.part, dial.part],
  start: { at: [2, 0, 7], look: '+x' },
  goal: { at: [-2, 0, -6] },
  sparks: [{ at: [4, 2, 2], face: '+x' }],
  mood: peach,
  key: 7,
  text: {
    en: { title: 'Magnet feet', line: 'A wall is a floor, too.' },
    ru: { title: 'Магнитные ноги', line: 'Стена — это тоже пол.' },
  },
}
