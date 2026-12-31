// @jsxRuntime classic
// @jsx h
import { h, type JSX } from '@reatom/jsx'

const ICONS = {
  orchard: 'M8 3Q-2 15 8 15Q18 15 8 3ZM16 9Q6 21 16 21Q26 21 16 9Z',
  gravity: 'M5 4v15h15M10 6h9v9M18 6l-7 7M10 10v4h4',
  stairs: 'M2 19h6v-5h5V9h5V4h4M5 10V3M2 6l3-3 3 3M19 14v7M16 18l3 3 3-3',
  view: 'M5 8C-1 10 1 17 12 17s13-7 7-9M5 4v5l-4 1M12 3Q4 14 12 14Q20 14 12 3Z',
  skip: 'M3 9l5-.8L10 4l2 4.2L17 9l-3.5 3.5.8 5-4.3-2.4-4.3 2.4.8-5ZM17 6l5 6-5 6',
  play: 'M9 6v12l10-6z',
  home: 'M4.500 11.500L12 5l7.500 6.500M7 10v8.500h10V10',
  menu: 'M12 9.500a3 3 0 1 0-.01-6 3 3 0 0 0 .01 6zM12 20.500a3 3 0 1 0-.01-6 3 3 0 0 0 .01 6zM6.500 15a3 3 0 1 0-.01-6 3 3 0 0 0 .01 6zM17.500 15a3 3 0 1 0-.01-6 3 3 0 0 0 .01 6z',
  music:
    'M10 17V6L19 4V15 M10 9L19 7 M10 17a3 2.5 0 1 1-6 0 3 2.5 0 1 1 6 0 M19 15a3 2.5 0 1 1-6 0 3 2.5 0 1 1 6 0',
  next: 'M5 12h13M12.500 6l6 6-6 6',
  again: 'M6 9a7 7 0 1 1-1 5M6 4.500V9h4.500',
  sound:
    'M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM15.500 9a4.200 4.200 0 0 1 0 6M18 6.500a7.800 7.800 0 0 1 0 11',
  mute: 'M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM15.500 9.500l5 5M20.500 9.500l-5 5',
  hand: 'M9 12V5.500a1.600 1.600 0 0 1 3.200 0V11l4.600 1.100a2.400 2.400 0 0 1 1.800 2.400c0 4-1.600 6-5.400 6-2.600 0-4-1-5.200-3l-2.200-3.600c-.8-1.400 1-2.700 2.200-1.600z',
}

type Icon = keyof typeof ICONS

/** The icon says everything. The label is for a screen reader. */
export const RoundButton = ({
  icon,
  label,
  big,
  onPress,
  children,
}: {
  icon: Icon | (() => Icon)
  label: string | (() => string)
  big?: boolean
  onPress: () => void
  children?: JSX.Element
}) => (
  <button
    type="button"
    aria-label={label}
    on:click={onPress}
    data-big={String(!!big)}
    css={`
      width: 52px;
      height: 52px;
      padding: 0;
      border: 0;
      border-radius: 50%;
      display: grid;
      place-items: center;
      color: #6b3a4a;
      background: linear-gradient(#fffaf0, #ffe9c9);
      box-shadow:
        0 4px 0 #d9b48a,
        0 8px 16px rgba(80, 50, 90, 0.25);
      cursor: pointer;
      touch-action: manipulation;
      svg {
        width: 28px;
        height: 28px;
      }
      &:active {
        transform: translateY(3px);
      }
      &[data-big='true'] {
        width: 84px;
        height: 84px;
        color: #fff8ea;
        background: linear-gradient(#ff6a4c, #ec3f2a);
        border: 5px solid #f3bb55;
        box-shadow:
          0 6px 0 #a96d22,
          0 14px 26px rgba(90, 40, 60, 0.35);
        svg {
          width: 46px;
          height: 46px;
        }
      }
    `}
  >
    <svg:svg
      viewBox="0 0 24 24"
      fill={icon === 'play' ? 'currentColor' : 'none'}
      stroke="currentColor"
      stroke-width="2.200"
      stroke-linecap="round"
      stroke-linejoin="round"
    >
      <svg:path
        d={typeof icon === 'function' ? () => ICONS[icon()] : ICONS[icon]}
      />
    </svg:svg>
    {children}
  </button>
)
