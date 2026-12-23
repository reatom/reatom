// @jsxRuntime classic
// @jsx h
import { h } from '@reatom/jsx'
import { levels } from '../levels/index.ts'
import { lit, play, screen } from '../model.ts'
import { play as sounds } from '../sound.ts'
import { Icon } from './icons.tsx'
import { words } from './words.ts'

export const Title = () => (
  <section
    css={`
      position: absolute;
      inset: 0;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: space-between;
      padding: max(9vh, 48px) 24px max(7vh, 40px);
      text-align: center;
      background: linear-gradient(
        rgba(28, 26, 72, 0.72),
        rgba(28, 26, 72, 0.12) 42%,
        rgba(28, 26, 72, 0.08) 60%,
        rgba(28, 26, 72, 0.75)
      );
      @media (orientation: landscape) and (max-height: 560px) {
        flex-direction: row;
        padding: 24px 9vw;
        background: linear-gradient(
          90deg,
          rgba(28, 26, 72, 0.8),
          rgba(28, 26, 72, 0.1) 55%
        );
        header {
          max-width: 50vw;
        }
      }
      h1 {
        margin: 0;
        font-size: min(13vw, 84px, 22vh);
        letter-spacing: -0.02em;
        line-height: 1;
        font-weight: 800;
      }
      h1 span {
        color: #ffdd8a;
        text-shadow: 0 0 34px rgba(255, 214, 120, 0.75);
      }
      p {
        margin: 14px auto 0;
        max-width: 19em;
        font-size: 17px;
        line-height: 1.4;
        opacity: 0.88;
        text-wrap: balance;
      }
    `}
  >
    <header>
      <h1>
        Lan<span>t</span>ernfold
      </h1>
      <p>{words.story}</p>
    </header>
    <button
      aria-label={words.play}
      on:click={() => {
        sounds.tap()
        if (lit().length === 0) play(0)
        else screen.setMap()
      }}
      css={`
        width: 96px;
        height: 96px;
        border-radius: 50%;
        background: #ffd876;
        color: #54336b;
        display: grid;
        place-items: center;
        box-shadow:
          0 0 0 10px rgba(255, 216, 118, 0.22),
          0 0 60px rgba(255, 216, 118, 0.55);
        animation: beat 2.4s ease-in-out infinite;
        @keyframes beat {
          50% {
            transform: scale(1.06);
          }
        }
      `}
    >
      <Icon name="play" size={52} />
    </button>
  </section>
)
void levels
