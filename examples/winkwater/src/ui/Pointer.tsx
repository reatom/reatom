// @jsxRuntime classic
// @jsx h
import { h } from '@reatom/jsx'

/** A hand with a ring at the finger. The owner moves it with `ref`. */
export const Pointer = ({ ref }: { ref: (el: HTMLElement) => () => void }) => (
  <div
    ref={ref}
    aria-hidden="true"
    css={`
      position: absolute;
      left: 0;
      top: 0;
      opacity: 0;
      pointer-events: none;
      transform-origin: 0 0;
      filter: drop-shadow(0 4px 8px rgba(40, 20, 70, 0.45));
      &::before {
        content: '';
        position: absolute;
        left: -24px;
        top: -24px;
        width: 48px;
        height: 48px;
        border-radius: 50%;
        background: rgba(255, 246, 216, 0.35);
        border: 3px solid #fff6d8;
        box-sizing: border-box;
      }
      svg {
        position: absolute;
        left: -13px;
        top: -5px;
      }
    `}
  >
    <svg:svg viewBox="0 0 32 40" width="44" height="55">
      <svg:path
        d="M9 20V6.500a3 3 0 0 1 6 0V16l9.500 2.200A4.500 4.500 0 0 1 28 22.600V28c0 6-4 10-9.500 10-4.500 0-7-2-9-5.200L4.300 25c-1.500-2.500 1.600-5 3.700-3z"
        fill="#fffaf0"
        stroke="#54336b"
        stroke-width="2.200"
        stroke-linejoin="round"
      />
    </svg:svg>
  </div>
)
