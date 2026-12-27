// @jsxRuntime classic
// @jsx h
import { h } from '@reatom/jsx'

import { screen } from '../model.ts'
import { SCORE } from '../score.ts'
import { sounds } from '../sound.ts'
import { FRAME, keyPosition } from '../view/finale.ts'
import type { Stage } from '../view/stage.ts'
import { RoundButton } from './RoundButton.tsx'
import { SoundButton } from './SoundButton.tsx'

export const Ending = ({ stage }: { stage: Stage }) => (
  <div
    data-finale=""
    css={`
      position: absolute;
      inset: 0;
      nav {
        display: flex;
        justify-content: space-between;
        position: absolute;
        top: max(14px, env(safe-area-inset-top));
        left: 14px;
        right: 14px;
        pointer-events: none;
      }
      nav > * {
        pointer-events: auto;
      }
      section {
        position: absolute;
        left: 50%;
        top: 50%;
        width: min(100vw, ${(100 * FRAME.width) / FRAME.height}vh);
        aspect-ratio: 1;
        transform: translate(
          -50%,
          ${-50 - (100 * FRAME.centre) / FRAME.width}%
        );
      }
      section button {
        position: absolute;
        transform: translate(-50%, -50%);
        width: 16%;
        aspect-ratio: 1;
        padding: 0;
        border: none;
        border-radius: 50%;
        background: transparent;
        cursor: pointer;
        touch-action: manipulation;
      }
      section button:active {
        background: radial-gradient(#fff9, transparent 70%);
      }
      footer {
        position: absolute;
        bottom: max(20px, env(safe-area-inset-bottom));
        left: 50%;
        transform: translateX(-50%);
      }
      @media (min-aspect-ratio: 3/5) {
        footer {
          left: auto;
          right: 14px;
          transform: none;
        }
      }
      @supports (height: 1dvh) {
        section {
          width: min(100vw, ${(100 * FRAME.width) / FRAME.height}dvh);
        }
      }
    `}
  >
    <section>
      {SCORE.map((_, i) => {
        const [x, y] = keyPosition(i)
        return (
          <button
            type="button"
            aria-label={`Petal ${i + 1}`}
            data-petal={i}
            style={{ left: `${x}%`, top: `${y}%` }}
            on:click={() => {
              stage.playPetal(i)
              sounds.petal(i)
            }}
          />
        )
      })}
    </section>
    <nav>
      <RoundButton
        icon="menu"
        label="Gardens"
        onPress={() => screen.setMenu()}
      />
      <SoundButton />
    </nav>
    <div
      css={`
        position: absolute;
        left: 14px;
        bottom: max(20px, env(safe-area-inset-bottom));
      `}
    >
      <RoundButton
        icon="orchard"
        label="Turning gardens"
        onPress={() => screen.setOrchard()}
      />
    </div>
    <footer>
      <RoundButton
        icon="again"
        label="Replay ending"
        onPress={() => stage.showFinale(true)}
      />
    </footer>
  </div>
)
