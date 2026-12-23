import type { Level } from '../logic/board'
import { palettes } from '../palettes'
import { Cloud } from './Cloud'
import { Flower } from './Flower'

type State = 'complete' | 'open' | 'locked'

function dots(count: number) {
  const rows = count < 5 ? [count] : [Math.ceil(count / 2), count >> 1]
  return rows.flatMap((size, row) =>
    Array.from({ length: size }, (_, i) => (
      <svg:circle
        cx={40 + (i - (size - 1) / 2) * 9}
        cy={(rows.length > 1 ? 122 : 127) + row * 9.5}
        r="3"
      />
    )),
  )
}

const Pot = ({ level, state }: { level: Level; state: State }) => (
  <svg:svg class="pot" viewBox="0 0 80 146" aria-hidden="true">
    {state === 'open' && (
      <svg:ellipse class="pot-ring" cx="40" cy="138" rx="33" ry="7" />
    )}
    {state === 'complete' && (
      <svg:g>
        <svg:path class="pot-stem" d="M40 104C38 92 38 80 40 66" />
        <svg:ellipse
          cx="30"
          cy="90"
          rx="9"
          ry="4.500"
          fill="#5fa654"
          transform="rotate(28 30 90)"
        />
        <svg:ellipse
          cx="49"
          cy="84"
          rx="9"
          ry="4.500"
          fill="#4f8f4a"
          transform="rotate(-28 49 84)"
        />
        <svg:g transform="translate(40 58)">
          <Flower {...level.flower} />
        </svg:g>
      </svg:g>
    )}
    {state === 'open' && (
      <svg:g class="pot-sprout">
        <svg:path class="pot-stem" d="M40 104V88" />
        <svg:ellipse
          cx="32"
          cy="85"
          rx="9"
          ry="5"
          fill="#b9cc62"
          transform="rotate(24 32 85)"
        />
        <svg:ellipse
          cx="48"
          cy="83"
          rx="9"
          ry="5"
          fill="#8fae4c"
          transform="rotate(-24 48 83)"
        />
      </svg:g>
    )}
    <svg:g class="pot-clay">
      <svg:path d="M18 110H40V141H26Q24 141 23.500 139Z" fill="#a4573a" />
      <svg:path d="M40 110H62L56.500 139Q56 141 54 141H40Z" fill="#7c3b2b" />
      <svg:rect x="13" y="101" width="54" height="12" rx="3" fill="#c57450" />
      <svg:ellipse cx="40" cy="102" rx="23" ry="3.500" fill="#3b2320" />
      <svg:g class="pot-dots">{dots(level.n)}</svg:g>
    </svg:g>
  </svg:svg>
)

const labels: Record<State, string> = {
  complete: ', complete',
  open: '',
  locked: ', locked',
}

export const Levels = ({
  levels,
  completed,
  scene,
  open,
}: {
  levels: readonly Level[]
  completed: () => number
  scene: () => number
  open: (index: number) => void
}) => {
  // Progress changes only on the play screen, so one read is sufficient.
  const count = completed()
  const { path, wall, accent } = palettes[scene()]!
  const pot = (level: Level, i: number) => {
    const state: State =
      i < count ? 'complete' : i === count ? 'open' : 'locked'
    return (
      <li>
        <button
          type="button"
          class={`pot-button pot-${state}`}
          aria-label={`Level ${level.n}${labels[state]}`}
          disabled={state === 'locked'}
          data-primary={
            i === Math.min(count, levels.length - 1) ? '' : undefined
          }
          on:click={() => open(i)}
        >
          {state === 'complete' && (
            <span class="pot-cloud" style:animation-delay={`${-i * 0.7}s`}>
              <Cloud />
            </span>
          )}
          <Pot level={level} state={state} />
        </button>
      </li>
    )
  }
  const shelf = (from: number, to: number) => (
    <ul class="shelf" aria-label={`Levels ${from + 1} to ${to}`}>
      {levels.slice(from, to).map((level, i) => pot(level, from + i))}
    </ul>
  )
  return (
    <div
      class="shelves"
      css:path-top={path[0]}
      css:path-left={path[1]}
      css:wall={wall[1]}
      css:rib={wall[0]}
      css:accent={accent}
    >
      {shelf(0, 4)}
      {shelf(4, levels.length)}
    </div>
  )
}
