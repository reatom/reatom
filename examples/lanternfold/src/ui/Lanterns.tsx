// @jsxRuntime classic
// @jsx h
import { h } from '@reatom/jsx'
import type { Mood } from '../engine/build.ts'
import type { Progress } from '../progress.ts'
import { play as sounds } from '../sound.ts'
import { Icon } from './icons.tsx'
import { RoundButton } from './RoundButton.tsx'
import { words } from './words.ts'

interface Props {
  levels: readonly {
    id: string
    mood: Mood
    sparks?: readonly unknown[]
  }[]
  progress: Progress
  onPlay: (index: number) => void
  /** Extra things of a level that are found. */
  found?: (id: string) => readonly number[] | undefined
}

const Lantern = ({
  index,
  levels,
  progress,
  onPlay,
  found,
}: Props & { index: number }) => {
  const level = levels[index]!
  const burns = () => progress.burns(index)
  const open = () => progress.isOpen(index)
  const total = level.sparks?.length ?? 0
  return (
    <button
      prop:disabled={() => !open()}
      aria-label={() =>
        `${words.level} ${index + 1}${burns() ? `, ${words.done}` : open() ? '' : `, ${words.locked}`}`
      }
      data-state={() => (burns() ? 'lit' : open() ? 'open' : 'closed')}
      css:sky={level.mood.sky[1]}
      css:glow={level.mood.glow}
      on:click={() => {
        sounds.tap()
        onPlay(index)
      }}
      css={`
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 10px;
        i {
          display: grid;
          place-items: center;
          width: 80px;
          height: 106px;
          border-radius: 38px 38px 28px 28px;
          color: #ffe3a1;
          border: 5px solid #57518f;
          background: #35316b;
          position: relative;
          transition: 0.3s;
        }
        i::before {
          content: '';
          position: absolute;
          left: 50%;
          top: -24px;
          width: 22px;
          height: 16px;
          margin-left: -15px;
          border: 4px solid #57518f;
          border-bottom: 0;
          border-radius: 14px 14px 0 0;
        }
        &[data-state='open'] i {
          border-color: #ffe3a1;
          background: #5d4f92;
          animation: call 1.8s ease-in-out infinite;
        }
        &[data-state='open'] i::before {
          border-color: #ffe3a1;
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
        &:disabled {
          cursor: default;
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
      `}
    >
      <i>
        {() => (open() && !burns() ? <Icon name="play" size={34} /> : null)}
      </i>
      <b>
        {Array.from({ length: total }, (_, i) => (
          <u data-on={() => !!found?.(level.id)?.includes(i)} />
        ))}
      </b>
    </button>
  )
}

export const Lanterns = (props: Props) => (
  <section
    css={`
      position: absolute;
      inset: 0;
      display: flex;
      flex-direction: column;
      overflow-y: auto;
      background: linear-gradient(#1f1d50ee, #3f3277ee 60%, #7a5496ee);
      padding: calc(env(safe-area-inset-top) + 16px) 18px
        calc(env(safe-area-inset-bottom) + 32px);
      header {
        display: flex;
        align-items: center;
        gap: 14px;
        width: 100%;
        max-width: 560px;
        margin: 0 auto 24px;
      }
      /* All of them in the middle of the screen, like a garland. */
      div {
        flex: 1;
        display: flex;
        flex-wrap: wrap;
        place-content: center;
        gap: 52px 26px;
        width: 100%;
        max-width: 330px;
        margin: 0 auto;
      }
      @media (orientation: landscape) and (max-height: 560px) {
        div {
          max-width: 640px;
          gap: 40px 34px;
        }
      }
    `}
  >
    <header>
      <RoundButton
        label={words.back}
        on:click={() => props.progress.screen.setTitle()}
      >
        <Icon name="back" />
      </RoundButton>
    </header>
    <div>
      {props.levels.map((_, index) => (
        <Lantern {...props} index={index} />
      ))}
    </div>
  </section>
)
