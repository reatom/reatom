// @jsxRuntime classic
// @jsx h
import { h } from '@reatom/jsx'
import { marks, startPlot, unlocked } from '../chapter.ts'
import { screen } from '../model.ts'
import { plots } from '../turns.ts'
import { colours } from '../view/orchard.ts'
import { RoundButton } from './RoundButton.tsx'

export const Star = ({ on }: { on: boolean }) => (
  <svg:svg width="32" height="32" viewBox="0 0 32 32" aria-hidden="true">
    <svg:path
      d="M16 2l4.4 9 10 1.4-7.2 7 1.7 10L16 24.7l-8.9 4.7 1.7-10-7.2-7 10-1.4Z"
      fill={on ? '#ffc82f' : '#a48b91'}
      stroke={on ? '#fff5b4' : '#fff3de'}
      stroke-width="2"
      stroke-linejoin="round"
    />
  </svg:svg>
)

export const Orchid = ({ i, size = 30 }: { i: number; size?: number }) => (
  <svg:svg
    width={size}
    height={size}
    viewBox="-20 -20 40 40"
    aria-hidden="true"
  >
    {Array.from({ length: 5 + i }, (_, j) => (
      <svg:ellipse
        cx="0"
        cy="-10"
        rx="6.8"
        ry="9.5"
        fill={colours[i]}
        transform={`rotate(${(360 * j) / (5 + i)})`}
      />
    ))}
    <svg:circle r="7" fill="#fff3ae" />
  </svg:svg>
)

const points = [
  [116, 493],
  [252, 399],
  [112, 304],
  [238, 207],
  [134, 97],
]
export const Orchard = () => (
  <div
    data-orchard=""
    css={`
      position: absolute;
      inset: 0;
      background:
        radial-gradient(circle at 50% 27%, #fff5c3, transparent 35%),
        linear-gradient(#6f96da, #a4e1f4 47%, #ffe4b9 88%);
      nav {
        position: absolute;
        top: max(14px, env(safe-area-inset-top));
        left: 14px;
        right: 14px;
        display: flex;
        justify-content: space-between;
        pointer-events: none;
      }
      nav button {
        pointer-events: auto;
      }
      section {
        position: absolute;
        left: 50%;
        top: 50%;
        width: min(97vw, 57dvh, 440px);
        aspect-ratio: 360/580;
        transform: translate(-50%, -50%);
      }
      section > svg {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        overflow: visible;
      }
      section button {
        position: absolute;
        transform: translate(-50%, -50%);
        width: 28%;
        aspect-ratio: 1;
        border: 3px solid #fff9df;
        border-radius: 50%;
        background: #fff5da;
        box-shadow:
          0 6px #d5996a,
          0 13px 15px #70415b44;
        cursor: pointer;
        display: grid;
        place-items: center;
        padding: 0;
      }
      section button > svg {
        width: 80%;
        height: 80%;
      }
      section button:disabled {
        background: #e8e4de;
        box-shadow: 0 5px #a19cb2;
        cursor: default;
      }
      section button:disabled > svg {
        filter: grayscale(1);
        opacity: 0.48;
      }
      section button:active:enabled {
        transform: translate(-50%, -45%);
      }
      aside {
        position: absolute;
        bottom: -6%;
        right: -6%;
        width: 40%;
        aspect-ratio: 1;
        display: grid;
        place-items: center;
        border-radius: 50%;
        background: #714159;
      }
      aside svg {
        width: 82%;
        height: 82%;
      }
      @media (max-aspect-ratio: 3/5) {
        section {
          width: min(94vw, 440px);
        }
      }
      @media (min-aspect-ratio: 1/1) {
        section {
          transform: translate(-50%, -50%) rotate(90deg);
          width: min(52vw, 90dvh, 375px);
        }
        section button {
          transform: translate(-50%, -50%) rotate(-90deg);
        }
        section button:active:enabled {
          transform: translate(-50%, -45%) rotate(-90deg);
        }
      }
    `}
  >
    <section>
      <svg:svg viewBox="0 0 360 580" aria-hidden="true">
        <svg:path
          d="M157 700Q0 553 116 493T252 399C252 342 112 362 112 304S238 262 238 207S134 159 134 97"
          fill="none"
          stroke="#599653"
          stroke-width="13"
        />
        {points.map(([x, y], i) => (
          <svg:path
            d="M0 10Q-62 26-86-21Q-30-33 0 10"
            fill="#90be48"
            transform={`translate(${x} ${y + 6}) scale(${i % 2 ? -1 : 1} 1)`}
          />
        ))}
        {plots.map((p, i) => () => {
          if (p.shortcut === undefined || marks()[p.id] !== 'star') return null
          const [x, y] = points[i],
            [u, v] = points[p.shortcut]
          return (
            <svg:path
              d={`M${x} ${y}Q${x > 180 ? 368 : -8} ${(y + v) / 2} ${u} ${v}`}
              fill="none"
              stroke="#ffac23"
              stroke-width="9"
              stroke-dasharray="7 6"
            />
          )
        })}
      </svg:svg>
      {plots.map((p, i) => (
        <button
          type="button"
          aria-label={() =>
            `Turning garden ${i + 1}${marks()[p.id] ? ', ' + marks()[p.id] : ''}`
          }
          data-plot={p.id}
          disabled={() => !unlocked(i)}
          style={{
            left: points[i][0] / 3.6 + '%',
            top: points[i][1] / 5.8 + '%',
          }}
          on:click={() => startPlot(i)}
        >
          <svg:svg viewBox="-40 -40 80 80" aria-hidden="true">
            {p.branches.map((_, j) => (
              <svg:g
                transform={`translate(${(j % 2 ? 1 : -1) * 15} ${p.branches.length > 2 ? (j < 2 ? 14 : -14) : 0})`}
              >
                <svg:circle r="15" fill={colours[j]} />
                <svg:circle r="7" fill="#ffef9f" />
              </svg:g>
            ))}
            <svg:path
              d="M0-37Q-15-16 0-16Q15-16 0-37"
              fill="#39b5db"
              stroke="#fff"
              stroke-width="2"
            />
          </svg:svg>
          {() =>
            marks()[p.id] && (
              <aside>
                {marks()[p.id] === 'star' ? <Star on /> : <Orchid i={0} />}
              </aside>
            )
          }
        </button>
      ))}
    </section>
    <nav>
      <RoundButton
        icon="menu"
        label="Gardens"
        onPress={() => screen.setMenu()}
      />
      <RoundButton
        icon="home"
        label="Title"
        onPress={() => screen.setTitle()}
      />
    </nav>
  </div>
)
