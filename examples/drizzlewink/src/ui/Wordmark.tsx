// One stroke per letter. Baseline 80, x-height 42, ascender 14.
const letters: { d: string; x: number; y?: number }[] = [
  { d: 'M0 15V80H13A32.500 32.500 0 0 0 13 15Z', x: 0 },
  { d: 'M0 43V80M0 60A17 17 0 0 1 17 43', x: 66 },
  { d: 'M0 43V80', x: 102 },
  { d: 'M0 43H25L0 80H26', x: 122 },
  { d: 'M0 43H25L0 80H26', x: 167 },
  { d: 'M0 14V70A10 10 0 0 0 10 80', x: 212 },
  { d: 'M1 62H35A17.500 18.500 0 1 0 30 74', x: 240 },
  { d: 'M0 43L11 80L23 50L35 80L46 43', x: 34, y: 88 },
  { d: 'M0 43V80', x: 104, y: 88 },
  { d: 'M0 43V80M0 61A16 18 0 0 1 32 61V80', x: 128, y: 88 },
  { d: 'M0 14V80M26 43L0 65M10 57L28 80', x: 185, y: 88 },
]

const Letters = () => (
  <>
    {letters.map(({ d, x, y = 0 }) => (
      <svg:path d={d} transform={`translate(${x} ${y})`} />
    ))}
  </>
)

/** The only text in the game. A drop and Wink's eye dot the two letters i. */
export const Wordmark = () => (
  <h1 class="wordmark" aria-label="Drizzlewink">
    <svg:svg viewBox="-14 -4 304 188" aria-hidden="true">
      <svg:g class="wordmark-edge">
        <Letters />
      </svg:g>
      <svg:g class="wordmark-face">
        <Letters />
      </svg:g>
      <svg:path
        class="wordmark-drop"
        d="M102 2C109 12 113 17 113 23A11 11 0 0 1 91 23C91 17 95 12 102 2Z"
      />
      <svg:g transform="translate(104 108)">
        <svg:circle r="17.500" fill="#1c1626" />
        <svg:circle r="14.500" fill="#e2a33c" />
        <svg:circle r="11" fill="#fffaf0" />
        <svg:circle cx="2" cy="1" r="6.500" fill="#23233f" />
        <svg:circle cx="4.500" cy="-2" r="2.400" fill="#fff" />
        <svg:circle class="wordmark-lid" r="11.300" fill="#f0563c" />
      </svg:g>
    </svg:svg>
  </h1>
)
