// @jsxRuntime classic
// @jsx h
import { h, hf } from '@reatom/jsx'

/** One stroke for each letter. The base line is at 80, small letters at 42. */
const LETTERS = [
  { d: 'M0 16L15 80L32 34L49 80L64 16', x: 0 },
  { d: 'M0 43V80', x: 86 },
  { d: 'M0 43V80M0 61A15 18 0 0 1 30 61V80', x: 108 },
  { d: 'M0 14V80M25 43L0 64M10 57L27 80', x: 160 },
  { d: 'M0 43L11 80L23 50L35 80L46 43', x: 16, y: 82 },
  { d: 'M31 80V43M31 61A15.500 18.500 0 1 0 31 62', x: 80, y: 82 },
  { d: 'M10 26V68A12 12 0 0 0 24 80M0 43H22', x: 128, y: 82 },
  { d: 'M1 62H33A16.500 18.500 0 1 0 28 75', x: 168, y: 82 },
  { d: 'M0 43V80M0 60A17 17 0 0 1 17 43', x: 220, y: 82 },
]
const Letters = () => (
  <>
    {LETTERS.map(({ d, x, y = 0 }) => (
      <svg:path d={d} transform={`translate(${x} ${y})`} />
    ))}
  </>
)

/** The only text of the game. The eye of Wink is the dot of the letter i. */
export const Wordmark = () => (
  <h1
    aria-label="Winkwater"
    css={`
      margin: 0;
      width: min(74vw, 36vh, 340px);
      filter: drop-shadow(0 6px 10px rgba(40, 50, 110, 0.3));
      svg {
        width: 100%;
        display: block;
        overflow: visible;
      }
      g {
        fill: none;
        stroke-linecap: round;
        stroke-linejoin: round;
      }
    `}
  >
    <svg:svg viewBox="-12 0 262 176" aria-hidden="true">
      <svg:g stroke="#5b2f57" stroke-width="24" transform="translate(0 4)">
        <Letters />
      </svg:g>
      <svg:g stroke="#fff6e2" stroke-width="13">
        <Letters />
      </svg:g>
      <svg:g transform="translate(86 20)">
        <svg:circle cy="3" r="17" fill="#5b2f57" />
        <svg:circle r="14.500" fill="#f0b043" />
        <svg:circle r="10.500" fill="#fffdf6" />
        <svg:circle cx="2" cy="2" r="6.500" fill="#22203c" />
        <svg:circle cx="4.500" cy="-1" r="2.300" fill="#ffffff" />
      </svg:g>
    </svg:svg>
  </h1>
)
