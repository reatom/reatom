import { pack } from '../themeVars'

type Tile = {
  shape: 'quarter' | 'half' | 'disc' | 'block' | 'bars'
  ink: string
  turn?: number
}

const RED = 'var(--bauhaus-red)'
const YELLOW = 'var(--bauhaus-yellow)'
const BLUE = 'var(--bauhaus-blue)'
const INK = 'var(--text-primary)'

const tilePaths: Record<Tile['shape'], string> = {
  quarter: 'M0 0H100A100 100 0 0 1 0 100Z',
  half: 'M0 0H100A50 50 0 0 1 0 0Z',
  disc: 'M50 22A28 28 0 1 1 50 78A28 28 0 1 1 50 22Z',
  block: 'M0 0H100V100H0Z',
  bars: 'M0 0H100V10H0ZM0 30H100V40H0ZM0 60H100V70H0ZM0 90H100V100H0Z',
}

/** One module, five shapes: every composition sits on the same square grid. */
const poster: Tile[][] = [
  [
    { shape: 'quarter', ink: RED, turn: 180 },
    { shape: 'quarter', ink: RED, turn: 270 },
    { shape: 'bars', ink: INK },
    { shape: 'quarter', ink: BLUE, turn: 90 },
  ],
  [
    { shape: 'quarter', ink: RED, turn: 90 },
    { shape: 'block', ink: YELLOW },
    { shape: 'half', ink: INK, turn: 180 },
    { shape: 'block', ink: BLUE },
  ],
  [
    { shape: 'disc', ink: INK },
    { shape: 'quarter', ink: BLUE },
    { shape: 'quarter', ink: YELLOW, turn: 180 },
    { shape: 'half', ink: RED, turn: 90 },
  ],
  [
    { shape: 'block', ink: BLUE },
    { shape: 'half', ink: YELLOW },
    { shape: 'block', ink: RED },
    { shape: 'quarter', ink: INK, turn: 270 },
  ],
]

const strip = [poster[2]!]

const Tiles = ({ rows }: { rows: Tile[][] }) => (
  <svg:svg
    viewBox={`0 0 ${rows[0]!.length * 100} ${rows.length * 100}`}
    css="display: block; width: 100%; height: auto;"
  >
    {rows.flatMap((row, y) =>
      row.map(({ shape, ink, turn = 0 }, x) => (
        <svg:path
          d={tilePaths[shape]}
          css={`
            fill: ${ink};
          `}
          transform={`translate(${x * 100} ${y * 100}) rotate(${turn} 50 50)`}
        />
      )),
    )}
  </svg:svg>
)

const emptyArtCss = `
  display: none;
  ${pack.container('bauhaus')} {
    display: block;
    position: absolute;
    top: 50%;
    right: 0;
    width: min(460px, 46%);
    transform: translateY(-50%);
    background: var(--bg-secondary);
    @media (max-width: 600px) {
      position: relative;
      top: auto;
      width: min(260px, 100%);
      transform: none;
      grid-row: 5;
      margin-top: 12px;
    }
  }
`

const sidebarPrintCss = `
  display: none;
  ${pack.container('bauhaus')} {
    display: block;
    flex-shrink: 0;
    margin: auto 0 4px;
    padding-top: 40px;
  }
`

export const BauhausEmptyArt = () => (
  <div attr:aria-hidden="true" css={emptyArtCss}>
    <Tiles rows={poster} />
  </div>
)

export const BauhausSidebarPrint = () => (
  <div attr:aria-hidden="true" css={sidebarPrintCss}>
    <Tiles rows={strip} />
  </div>
)
