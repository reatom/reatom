import {
  type ReactiveBoolean,
  type ReactiveString,
  resolveReactiveBoolean,
} from './shared'

export type SliderProps = {
  label: ReactiveString
  value: () => number
  min?: number
  max?: number
  step?: number
  /** Text next to the label, for a value with a unit. */
  valueText?: () => string
  disabled?: ReactiveBoolean
  onInput: (value: number) => void
  /** The pointer or the focus moved on, so the change is complete. */
  onCommit?: () => void
}

const trackCss = `
  height: 4px;
  border-radius: 2px;
  background: linear-gradient(
    to right,
    var(--_rest) var(--fill-from),
    var(--accent) var(--fill-from) var(--fill-to),
    var(--_rest) var(--fill-to)
  );
`
const thumbCss = `
  appearance: none;
  box-sizing: border-box;
  width: 16px;
  height: 16px;
  border: 2px solid var(--panel-bg);
  border-radius: 50%;
  background: var(--accent);
  box-shadow: 0 0 0 1px var(--accent);
`

/** The filled part starts at zero. A double click returns to zero. */
export const Slider = ({
  label,
  value,
  min = -100,
  max = 100,
  step = 1,
  valueText = () => `${value() > 0 ? '+' : ''}${value()}`,
  disabled,
  onInput,
  onCommit,
}: SliderProps) => {
  const position = (amount: number) =>
    `calc(8px + (100% - 16px) * ${(amount - min) / (max - min)})`

  return (
    <label
      css={`
        display: grid;
        grid-template-columns: 1fr auto;
        font-size: 13px;
        color: var(--text-primary);
      `}
    >
      <span>{label}</span>
      <span
        aria-hidden="true"
        css="font-variant-numeric: tabular-nums; color: var(--text-secondary);"
      >
        {valueText}
      </span>
      <input
        type="range"
        data-ui="slider"
        min={min}
        max={max}
        step={step}
        aria-label={label}
        aria-valuetext={valueText}
        prop:value={() => String(value())}
        prop:disabled={() => resolveReactiveBoolean(disabled)}
        css:fill-from={() => position(Math.min(0, value()))}
        css:fill-to={() => position(Math.max(0, value()))}
        on:input={(event) => onInput(event.currentTarget.valueAsNumber)}
        on:pointerdown={onCommit}
        on:pointerup={onCommit}
        on:blur={onCommit}
        on:dblclick={() => {
          onInput(0)
          onCommit?.()
        }}
        css={`
          --_rest: color-mix(in srgb, var(--text-primary) 26%, transparent);
          grid-column: 1 / -1;
          appearance: none;
          width: 100%;
          height: 28px;
          margin: 0;
          background: none;
          cursor: pointer;
          touch-action: pan-y;
          @media (pointer: coarse) {
            height: 40px;
          }
          &::-webkit-slider-runnable-track {
            ${trackCss}
          }
          &::-moz-range-track {
            ${trackCss}
          }
          &::-webkit-slider-thumb {
            ${thumbCss}
            margin-top: -6px;
          }
          &::-moz-range-thumb {
            ${thumbCss}
          }
          &:focus-visible {
            outline: none;
            &::-webkit-slider-thumb {
              outline: 3px solid var(--focus-ring);
              outline-offset: 2px;
            }
            &::-moz-range-thumb {
              outline: 3px solid var(--focus-ring);
              outline-offset: 2px;
            }
          }
          &:disabled {
            opacity: 0.4;
            cursor: default;
          }
        `}
      />
    </label>
  )
}
