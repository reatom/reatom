// @jsxRuntime classic
// @jsx h
import { h } from '@reatom/jsx'

const paths = {
  play: 'M8 5.5v13l11-6.5z',
  next: 'M5 12h13M12.5 6l6 6-6 6',
  back: 'M19 12H6M11.5 6l-6 6 6 6',
  map: 'M12 3v3M8 9h8l-1 8H9zM9.5 6h5l1.5 3H8zM10 17v3h4v-3',
  eye: 'M2.5 12S6 5.8 12 5.8 21.5 12 21.5 12 18 18.2 12 18.2 2.5 12 2.5 12zM12 9.2a2.8 2.8 0 1 0 0 5.6 2.8 2.8 0 0 0 0-5.6z',
  again: 'M5 12a7 7 0 1 0 2.2-5.1M7.5 3v4.2h4.2',
  help: 'M9 18h6M10 21h4M8.5 15.2A6 6 0 1 1 15.5 15.2c-.6.5-.8 1-.8 1.8H9.3c0-.8-.2-1.3-.8-1.8z',
  soundOn:
    'M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11',
  soundOff: 'M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM16 9.5l5 5M21 9.5l-5 5',
}

export const Icon = ({
  name,
  size = 26,
}: {
  name: keyof typeof paths
  size?: number
}) => (
  <svg:svg
    viewBox="0 0 24 24"
    width={size}
    height={size}
    fill={name === 'play' ? 'currentColor' : 'none'}
    stroke="currentColor"
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    <svg:path d={paths[name]} />
  </svg:svg>
)
