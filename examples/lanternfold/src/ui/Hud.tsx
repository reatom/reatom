// @jsxRuntime classic
// @jsx h
import { h, type JSX } from '@reatom/jsx'
import type { Progress } from '../progress.ts'
import { play as sounds } from '../sound.ts'
import { Icon } from './icons.tsx'
import { RoundButton } from './RoundButton.tsx'
import { words } from './words.ts'

const Won = ({ last, onNext }: { last: boolean; onNext: () => void }) => (
  <div
    css={`
      position: absolute;
      inset-inline: 0;
      bottom: calc(env(safe-area-inset-bottom) + 30px);
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 18px;
      text-align: center;
      pointer-events: none;
      animation: rise 0.7s 2.3s ease-out both;
      button {
        pointer-events: auto;
        width: 84px;
        height: 84px;
        border-radius: 50%;
        display: grid;
        place-items: center;
        background: #ffd876;
        color: #54336b;
        box-shadow:
          0 0 0 9px rgba(255, 216, 118, 0.25),
          0 8px 40px rgba(60, 30, 80, 0.4);
      }
      @media (orientation: landscape) and (max-height: 560px) {
        inset-inline: auto 24px;
        bottom: calc(env(safe-area-inset-bottom) + 20px);
      }
    `}
  >
    <button
      aria-label={last ? words.levels : words.next}
      on:click={() => {
        sounds.tap()
        onNext()
      }}
    >
      <Icon name={last ? 'map' : 'next'} size={44} />
    </button>
  </div>
)

/** The buttons over a level. `children` are more buttons. */
export const Hud = ({
  progress,
  won,
  helps = () => true,
  last,
  onRestart,
  onHelp,
  onNext,
  children,
}: {
  progress: Progress
  won: () => boolean
  /** The help is there. */
  helps?: () => boolean
  /** After the last level the lanterns come, and not a next level. */
  last: boolean
  onRestart: () => void
  onHelp: () => void
  onNext: () => void
  children?: JSX.Element
}) => (
  <div css="position: absolute; inset: 0; pointer-events: none; button { pointer-events: auto; }">
    <nav
      css={`
        position: absolute;
        top: calc(env(safe-area-inset-top) + 14px);
        inset-inline: 14px;
        display: flex;
        gap: 10px;
      `}
    >
      <RoundButton
        label={words.levels}
        on:click={() => progress.screen.setMap()}
      >
        <Icon name="map" />
      </RoundButton>
      <span css="flex: 1" />
      <RoundButton
        label={words.sound}
        aria-pressed={() => String(!progress.sound()) as 'true'}
        on:click={() => progress.sound.toggle()}
      >
        {() => <Icon name={progress.sound() ? 'soundOn' : 'soundOff'} />}
      </RoundButton>
      <RoundButton label={words.restart} on:click={() => onRestart()}>
        <Icon name="again" />
      </RoundButton>
      {children}
    </nav>
    {() =>
      !won() && helps() ? (
        <div
          css={`
            position: absolute;
            right: 14px;
            bottom: calc(env(safe-area-inset-bottom) + 16px);
          `}
        >
          <RoundButton label={words.help} on:click={() => onHelp()}>
            <Icon name="help" />
          </RoundButton>
        </div>
      ) : null
    }
    {() => (won() ? <Won last={last} onNext={onNext} /> : null)}
  </div>
)
