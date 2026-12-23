import { palettes, type Motif } from '../palettes'
import { Cloud } from './Cloud'
import { scatter } from './random'

const range = (count: number) => Array.from({ length: count }, (_, i) => i)

type Random = (i: number) => number

function bars(random: Random, group: number, count: number) {
  return range(count).map((i) => {
    const n = group * 40 + i
    return (
      <i
        style:left={`${random(n) * 104 - 6}%`}
        style:top={`${((i + random(n + 50)) / count) * 100}%`}
        style:width={`${30 + random(n + 9) * 90}px`}
      />
    )
  })
}

function stars(random: Random, group: number) {
  return range(18).map((i) => {
    const n = group * 40 + i
    const size = `${1.6 + random(n + 9) * 2.8}px`
    return (
      <i
        style:left={`${random(n) * 100}%`}
        style:top={`${random(n + 50) * 100}%`}
        style:width={size}
        style:height={size}
        style:opacity={`${0.35 + random(n + 20) * 0.6}`}
      />
    )
  })
}

function fog(random: Random, group: number) {
  return range(5).map((i) => {
    const n = group * 40 + i
    return (
      <i
        style:left={`${random(n) * 100 - 30}%`}
        style:top={`${((i * 2 + group + random(n + 50) * 0.6) / 10) * 100}%`}
        style:width={`${200 + random(n + 9) * 160}px`}
      />
    )
  })
}

// The strip is two equal screens high. It moves by one screen and repeats.
export function drops(random: Random, group: number, count: number) {
  return range(count * 2).map((i) => {
    const n = group * 60 + (i % count)
    return (
      <i
        style:left={`${random(n) * 100}%`}
        style:top={`${random(n + 50) * 50 + (i < count ? 0 : 50)}%`}
        style:height={`${14 + random(n + 9) * 18}px`}
      />
    )
  })
}

const layers: Record<Motif, (random: Random, group: number) => unknown> = {
  dust: (random, group) => bars(random, group, 8),
  star: stars,
  fog,
  rain: (random, group) => drops(random, group, 18),
  sun: () => null,
}

const MotifLayer = ({ index }: { index: number }) => {
  const { motif, accent } = palettes[index]!
  const random = scatter(index + 1)
  return (
    <div class={`motif motif-${motif}`} css:accent={accent}>
      {[0, 1].map((group) => (
        <div class="motif-group">
          {layers[motif](random, group) as HTMLElement[]}
        </div>
      ))}
    </div>
  )
}

const rainbow = [
  '#ff6b5c',
  '#ffb04d',
  '#ffe66b',
  '#7ed67a',
  '#5cc6e8',
  '#8a78d8',
]

const FinaleSky = () => {
  const random = scatter(9)
  return (
    <div class="finale-sky">
      <svg:svg class="rainbow" viewBox="0 0 380 340">
        {rainbow.map((color, i) => {
          const r = 183 - i * 13
          return (
            <svg:path
              d={`M${190 - r} 345V190A${r} ${r} 0 0 1 ${190 + r} 190V345`}
              pathLength="1"
              stroke={color}
              style:animation-delay={`${500 + i * 60}ms`}
            />
          )
        })}
      </svg:svg>
      <div class="shower">{drops(random, 0, 26)}</div>
      <div class="cloud-bank">
        {range(8).map((i) => (
          <span
            style:left={`${(i / 7) * 100}%`}
            style:top={`${Math.abs(3.5 - i) * 12 + (i % 2) * 9}px`}
            css:from={i < 4 ? '-60vw' : '60vw'}
            css:size={`${0.86 + random(i) * 0.4}`}
            style:animation-delay={`${Math.abs(3.5 - i) * 110}ms`}
          >
            <Cloud />
          </span>
        ))}
      </div>
    </div>
  )
}

/** Everything behind the transparent canvas. */
export const Backdrop = ({
  scene,
  finale,
}: {
  scene: () => number
  finale: () => boolean
}) => (
  <div
    class="backdrop"
    aria-hidden="true"
    css:sky-top={() => palettes[scene()]!.sky[0]}
    css:sky-bottom={() => palettes[scene()]!.sky[1]}
  >
    {() => <MotifLayer index={scene()} />}
    {() => finale() && <FinaleSky />}
  </div>
)
