// @jsxRuntime classic
// @jsx h
import { h } from '@reatom/jsx'
import { levels } from '../levels/index.ts'
import {
  type Game,
  levelIndex,
  peeking,
  play,
  restart,
  screen,
  sound,
} from '../model.ts'
import { play as sounds } from '../sound.ts'
import { Icon } from './icons.tsx'
import { RoundButton } from './RoundButton.tsx'
import { language, words } from './words.ts'

const Intro = ({ game }: { game: Game }) => {
  const { title, line } = game.level.text[language]
  return (
    <div
      css={`
        position: absolute;
        top: calc(env(safe-area-inset-top) + 86px);
        inset-inline: 24px;
        text-align: center;
        pointer-events: none;
        text-shadow: 0 2px 18px rgba(28, 26, 72, 0.7);
        animation: intro 5.5s ease both;
        h2 {
          margin: 0 0 6px;
          font-size: clamp(25px, 7.4vw, 38px);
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
          inset-inline: 24px 66%;
          text-align: start;
        }
        @keyframes intro {
          0% {
            opacity: 0;
            transform: translateY(10px);
          }
          12%,
          78% {
            opacity: 1;
            transform: none;
          }
          100% {
            opacity: 0;
          }
        }
      `}
    >
      <h2>{title}</h2>
      <p>{line}</p>
    </div>
  )
}

const Won = () => {
  const last = levelIndex() === levels.length - 1
  const all = last
  return (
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
        @keyframes rise {
          from {
            opacity: 0;
            transform: translateY(40px);
          }
        }
      `}
    >
      {all && <p>{words.end}</p>}
      <button
        aria-label={last ? words.lanterns : words.next}
        on:click={() => {
          sounds.tap()
          if (last) screen.setMap()
          else play(levelIndex() + 1)
        }}
      >
        <Icon name={last ? 'map' : 'next'} size={44} />
      </button>
    </div>
  )
}

export const Hud = ({ game }: { game: Game }) => (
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
      <RoundButton label={words.lanterns} on:click={() => screen.setMap()}>
        <Icon name="map" />
      </RoundButton>
      <span css="flex: 1" />
      <RoundButton
        label={words.sound}
        aria-pressed={() => String(!sound()) as 'true'}
        on:click={() => sound.toggle()}
      >
        {() => <Icon name={sound() ? 'soundOn' : 'soundOff'} />}
      </RoundButton>
      <RoundButton label={words.restart} on:click={() => restart()}>
        <Icon name="again" />
      </RoundButton>
      <RoundButton
        label={words.peek}
        aria-pressed={() => String(peeking()) as 'true'}
        on:click={() => {
          sounds.tap()
          peeking.toggle()
        }}
      >
        <Icon name="eye" />
      </RoundButton>
    </nav>
    <Intro game={game} />
    {() =>
      peeking() && (
        <p
          css={`
            position: absolute;
            inset-inline: 24px;
            bottom: calc(env(safe-area-inset-bottom) + 40px);
            margin: 0;
            text-align: center;
            font-size: 20px;
            font-weight: 800;
            text-shadow: 0 2px 18px rgba(28, 26, 72, 0.8);
          `}
        >
          {words.peekOn}
        </p>
      )
    }
    {() =>
      !game.won() && !peeking() ? (
        <div
          css={`
            position: absolute;
            right: 14px;
            bottom: calc(env(safe-area-inset-bottom) + 16px);
          `}
        >
          <RoundButton label={words.help} on:click={() => game.help()}>
            <Icon name="help" />
          </RoundButton>
        </div>
      ) : null
    }
    {() => (game.won() && !peeking() ? <Won /> : null)}
  </div>
)
