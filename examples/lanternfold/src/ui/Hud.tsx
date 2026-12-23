// @jsxRuntime classic
// @jsx h
import { h, type JSX } from '@reatom/jsx'
import type { LevelText } from '../engine/build.ts'
import type { Progress } from '../progress.ts'
import { play as sounds } from '../sound.ts'
import { Icon } from './icons.tsx'
import { RoundButton } from './RoundButton.tsx'
import { words } from './words.ts'

const Intro = ({ title, line }: LevelText) => (
  <div
    css={`
      position: absolute;
      bottom: 0;
      inset-inline: 0;
      padding: 90px 76px calc(env(safe-area-inset-bottom) + 24px);
      background: linear-gradient(transparent, rgba(28, 26, 72, 0.62) 60%);
      text-align: center;
      pointer-events: none;
      animation: intro 5.5s ease both;
      h2 {
        margin: 0 0 6px;
        font-size: clamp(21px, min(7.4vw, 3.8vh), 38px);
        font-weight: 800;
        line-height: 1.1;
      }
      p {
        margin: 0;
        font-size: 17px;
        opacity: 0.9;
        text-wrap: balance;
      }
      @media (orientation: landscape) and (max-height: 560px) {
        inset: 0 62% 0 0;
        padding: 90px 16px 0 24px;
        background: none;
        text-shadow: 0 2px 18px rgba(28, 26, 72, 0.7);
        text-align: start;
      }
    `}
  >
    <h2>{title}</h2>
    <p>{line}</p>
  </div>
)

const Won = ({ end, onNext }: { end?: string; onNext: () => void }) => (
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
      p {
        margin: 0 24px;
        font-size: 21px;
        font-weight: 800;
        text-shadow: 0 2px 18px rgba(28, 26, 72, 0.8);
      }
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
    {end && <p>{end}</p>}
    <button
      aria-label={end ? words.lanterns : words.next}
      on:click={() => {
        sounds.tap()
        onNext()
      }}
    >
      <Icon name={end ? 'map' : 'next'} size={44} />
    </button>
  </div>
)

/** The buttons and the texts over a level. `children` are more buttons. */
export const Hud = ({
  text,
  progress,
  won,
  helps = () => true,
  end,
  onRestart,
  onHelp,
  onNext,
  children,
}: {
  text: LevelText
  progress: Progress
  won: () => boolean
  /** The help is there. */
  helps?: () => boolean
  /** The last words of the game, only after the last level. */
  end?: string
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
        label={words.lanterns}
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
    <Intro {...text} />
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
    {() => (won() ? <Won end={end} onNext={onNext} /> : null)}
  </div>
)

/** One line under the buttons: what the player sees now. */
export const Caption = ({ children }: { children: string }) => (
  <p
    css={`
      position: absolute;
      inset-inline: 24px;
      top: calc(env(safe-area-inset-top) + 88px);
      margin: 0;
      animation: show 0.6s ease-out both;
      pointer-events: none;
      text-align: center;
      font-size: 20px;
      font-weight: 800;
      text-shadow: 0 2px 18px rgba(28, 26, 72, 0.8);
      text-wrap: balance;
    `}
  >
    {children}
  </p>
)
