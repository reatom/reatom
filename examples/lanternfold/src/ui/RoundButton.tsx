// @jsxRuntime classic
// @jsx h
import { h, type JSX } from '@reatom/jsx'

export const RoundButton = ({
  label,
  children,
  ...props
}: { label: string; children?: unknown } & JSX.IntrinsicElements['button']) => (
  <button
    aria-label={label}
    title={label}
    {...props}
    css={`
      width: 50px;
      height: 50px;
      flex: none;
      border-radius: 50%;
      display: grid;
      place-items: center;
      background: rgba(32, 28, 84, 0.42);
      color: #fff8e6;
      transition:
        background 0.2s,
        transform 0.12s;
      &:active {
        transform: scale(0.9);
      }
      &[aria-pressed='true'] {
        background: #ffd876;
        color: #54336b;
      }
    `}
  >
    {children as JSX.Element}
  </button>
)
