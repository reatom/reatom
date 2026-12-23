// @jsxRuntime classic
// @jsx h
import { h, type JSX } from '@reatom/jsx'

const ICONS = {
  play: 'M9 6.500v11l9-5.500z',
  next: 'M5 12h13M12.500 6l6 6-6 6',
  again: 'M6 9a7 7 0 1 1-1 5M6 4.500V9h4.500',
  hand: 'M9 12V5.500a1.600 1.600 0 0 1 3.200 0V11l4.600 1.100a2.400 2.400 0 0 1 1.800 2.400c0 4-1.600 6-5.400 6-2.600 0-4-1-5.200-3l-2.200-3.600c-.8-1.400 1-2.700 2.200-1.600z',
}

/** The icon says everything. The label is for a screen reader. */
export const RoundButton = ({
  icon,
  label,
  big,
  onPress,
  children,
}: {
  icon: keyof typeof ICONS
  label: string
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
      color: #fff;
      background: rgba(52, 58, 92, 0.55);
      cursor: pointer;
      touch-action: manipulation;
      svg {
        width: 28px;
        height: 28px;
      }
      &[data-big='true'] {
        width: 84px;
        height: 84px;
        background: #f0452f;
        box-shadow: 0 6px 0 #a92a1c;
        svg {
          width: 46px;
          height: 46px;
        }
      }
    `}
  >
    <svg:svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2.200"
      stroke-linecap="round"
      stroke-linejoin="round"
    >
      <svg:path d={ICONS[icon]} />
    </svg:svg>
    {children}
  </button>
)
