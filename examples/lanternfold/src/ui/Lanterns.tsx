// @jsxRuntime classic
// @jsx h
import { h } from '@reatom/jsx'
import { levels } from '../levels/index.ts'
import { fireflies, isOpen, lit, play, screen } from '../model.ts'
import { play as sounds } from '../sound.ts'
import { Icon } from './icons.tsx'
import { RoundButton } from './RoundButton.tsx'
import { language, words } from './words.ts'

const Lantern = ({ index }: { index: number }) => {
  const level = levels[index]!
  const { title } = level.text[language]
  const burns = () => lit().includes(level.id)
  const open = () => isOpen(index)
  const total = level.sparks?.length ?? 0
  return (
    <button
      prop:disabled={() => !open()}
      aria-label={() => `${index + 1}. ${open() ? title : words.closed}`}
      data-state={() => (burns() ? 'lit' : open() ? 'open' : 'closed')}
      css:sky={level.mood.sky[1]}
      css:glow={level.mood.glow}
      on:click={() => {
        sounds.tap()
        play(index)
      }}
      css={`
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 10px;
        width: 100%;
        i {
          display: block;
          width: 64px;
          height: 84px;
          border-radius: 30px 30px 22px 22px;
          border: 5px solid #57518f;
          background: #35316b;
          position: relative;
          transition: 0.3s;
        }
        i::before {
          content: '';
          position: absolute;
          left: 50%;
          top: -21px;
          width: 18px;
          height: 14px;
          margin-left: -13px;
          border: 4px solid #57518f;
          border-bottom: 0;
          border-radius: 14px 14px 0 0;
        }
        i::after {
          content: '${index + 1}';
          position: absolute;
          inset: 0;
          display: grid;
          place-items: center;
          font: inherit;
          font-style: normal;
          font-size: 27px;
          font-weight: 800;
          color: #8d86c4;
        }
        &[data-state='open'] i {
          border-color: #ffe3a1;
          background: #5d4f92;
          animation: call 1.8s ease-in-out infinite;
        }
        &[data-state='open'] i::before {
          border-color: #ffe3a1;
        }
        &[data-state='open'] i::after {
          color: #fff3cf;
        }
        &[data-state='lit'] i {
          border-color: #fff1c9;
          background: radial-gradient(
            circle at 50% 58%,
            #fff7d6,
            var(--glow) 45%,
            var(--sky)
          );
          box-shadow: 0 0 34px var(--glow);
        }
        &[data-state='lit'] i::before {
          border-color: #fff1c9;
        }
        &[data-state='lit'] i::after {
          color: #7b4a4f;
        }
        span {
          font-size: 14px;
          line-height: 1.2;
          min-height: 2.4em;
          text-wrap: balance;
        }
        &:disabled {
          cursor: default;
        }
        &:disabled span {
          opacity: 0.45;
        }
        b {
          display: flex;
          gap: 5px;
          height: 9px;
          margin-top: -4px;
        }
        b u {
          width: 9px;
          height: 9px;
          border-radius: 50%;
          background: #4d4787;
        }
        b u[data-on='true'] {
          background: #fff2a8;
          box-shadow: 0 0 10px #ffe66b;
        }
        @keyframes call {
          50% {
            transform: translateY(-5px);
            box-shadow: 0 0 26px rgba(255, 227, 161, 0.6);
          }
        }
      `}
    >
      <i />
      <b>
        {Array.from({ length: total }, (_, i) => (
          <u data-on={() => !!fireflies()[level.id]?.includes(i)} />
        ))}
      </b>
      <span>{() => (open() ? title : words.closed)}</span>
    </button>
  )
}

export const Lanterns = () => (
  <section
    css={`
      position: absolute;
      inset: 0;
      overflow-y: auto;
      background: linear-gradient(#1f1d50ee, #3f3277ee 60%, #7a5496ee);
      padding: calc(env(safe-area-inset-top) + 16px) 18px
        calc(env(safe-area-inset-bottom) + 32px);
      header {
        display: flex;
        align-items: center;
        gap: 14px;
        max-width: 560px;
        margin: 0 auto 38px;
      }
      h2 {
        margin: 0;
        font-size: 27px;
        font-weight: 800;
      }
      div {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(98px, 1fr));
        gap: 40px 10px;
        max-width: 560px;
        margin: 0 auto;
      }
    `}
  >
    <header>
      <RoundButton label={words.back} on:click={() => screen.setTitle()}>
        <Icon name="back" />
      </RoundButton>
      <h2>{words.lanterns}</h2>
    </header>
    <div>
      {levels.map((_, index) => (
        <Lantern index={index} />
      ))}
    </div>
  </section>
)
