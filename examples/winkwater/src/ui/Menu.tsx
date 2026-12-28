// @jsxRuntime classic
// @jsx h
import { h } from '@reatom/jsx'

import { levels } from '../levels/index.ts'
import { done, isOpenAt, open, screen } from '../model.ts'
import { gardenColour } from '../view/look.ts'
import { RoundButton } from './RoundButton.tsx'

const WIDTH = 320
const HEIGHT = 560
/** The gardens stand on one stem, from the bottom to the top. */
const placeOf = (index: number) => {
  const k = levels.length > 1 ? index / (levels.length - 1) : 0.5
  const x = levels[index].id === 'mega' ? 0.5 : index % 2 ? 0.74 : 0.26
  return [WIDTH * x, HEIGHT * (0.89 - k * 0.78)]
}
const stem = () =>
  levels
    .map((_, i) => placeOf(i))
    .map(([x, y], i, all) => {
      if (!i) return `M${WIDTH / 2} ${HEIGHT + 40}Q${x} ${HEIGHT} ${x} ${y}`
      const [u, v] = all[i - 1]
      const middle = (y + v) / 2
      return `C${u} ${middle} ${x} ${middle} ${x} ${y}`
    })
    .join('')

/** A flower with as many petals as the number of its garden. */
const Flower = ({ index }: { index: number }) => {
  const count = index + 1
  const isGreen = () => done().includes(levels[index].id)
  const mega = levels[index].id === 'mega'
  const wide = Math.min(13, 40 / Math.sqrt(count) / 1.6)
  return (
    <svg:svg viewBox="-36 -36 72 72" width="66" height="66">
      <svg:g
        stroke={() => (isGreen() ? '#ffffff' : '#c9b38c')}
        stroke-width="1.500"
      >
        {Array.from({ length: count }, (_, i) => (
          <svg:ellipse
            fill={() =>
              isGreen() ? gardenColour(mega ? i : index) : '#e9dcc0'
            }
            cx="0"
            cy="-19"
            rx={wide}
            ry="14"
            transform={`rotate(${(i * 360) / count})`}
          />
        ))}
      </svg:g>
      <svg:circle r="10" fill={() => (isGreen() ? '#ffe06a' : '#d8c39a')} />
    </svg:svg>
  )
}

export const Menu = () => (
  <div
    css={`
      position: absolute;
      inset: 0;
      background: linear-gradient(#6fa8e2, #a9d6f0 45%, #ffeacb);
      nav {
        position: absolute;
        top: max(14px, env(safe-area-inset-top));
        left: 14px;
        right: 14px;
        display: flex;
        justify-content: space-between;
        pointer-events: none;
      }
      nav > button {
        pointer-events: auto;
      }
      section {
        position: absolute;
        left: 50%;
        top: 50%;
        transform: translate(-50%, -50%);
        width: ${WIDTH}px;
        height: ${HEIGHT}px;
      }
      @media (max-height: 700px) {
        section {
          transform: translate(-50%, -50%) scale(0.82);
        }
      }
      @media (max-height: 520px) {
        section {
          transform: translate(-50%, -50%) scale(0.6);
        }
      }
      section > svg {
        position: absolute;
        inset: 0;
        overflow: visible;
      }
      section button {
        position: absolute;
        width: 76px;
        height: 76px;
        margin: -38px;
        padding: 0;
        border: 0;
        border-radius: 50%;
        display: grid;
        place-items: center;
        background: rgba(255, 250, 240, 0.9);
        box-shadow:
          0 4px 0 #d9b48a,
          0 8px 16px rgba(80, 50, 90, 0.2);
        cursor: pointer;
        touch-action: manipulation;
      }
      section button[data-garden='mega'] {
        box-shadow:
          0 0 0 4px #ffc852,
          0 6px 0 #b07632;
      }
      section button:active {
        transform: translateY(3px);
      }
      section button:disabled {
        opacity: 0.45;
        box-shadow: none;
        cursor: default;
      }
    `}
  >
    <section>
      <svg:svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        fill="none"
        stroke="#5fae4c"
        stroke-width="9"
        stroke-linecap="round"
        aria-hidden="true"
      >
        <svg:path d={stem()} />
      </svg:svg>
      {levels.map((level, i) => {
        const [x, y] = placeOf(i)
        return (
          <button
            type="button"
            data-garden={level.id}
            aria-label={() =>
              `Garden ${i + 1}${done().includes(level.id) ? ', done' : ''}`
            }
            disabled={() => !isOpenAt(i)}
            style={{ left: `${x}px`, top: `${y}px` }}
            on:click={() => open(i)}
          >
            <Flower index={i} />
          </button>
        )
      })}
    </section>
    <nav>
      <RoundButton
        icon="home"
        label="Title"
        onPress={() => screen.setTitle()}
      />
      {() =>
        done().includes('mega') && (
          <RoundButton
            icon="music"
            label="Play ending"
            onPress={() => screen.setFinale()}
          />
        )
      }
    </nav>
    <div
      css={`
        position: absolute;
        right: 14px;
        bottom: max(18px, env(safe-area-inset-bottom));
      `}
    >
      <RoundButton
        icon="orchard"
        label="Turning gardens"
        onPress={() => screen.setOrchard()}
      />
    </div>
  </div>
)
