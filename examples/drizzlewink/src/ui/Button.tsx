// Each icon is drawn on a 24 by 24 field with the origin in its centre.
const icons = {
  levels:
    'M-9 -6a3 3 0 1 0 6 0a3 3 0 1 0 -6 0M3 -6a3 3 0 1 0 6 0a3 3 0 1 0 -6 0M-9 6a3 3 0 1 0 6 0a3 3 0 1 0 -6 0M3 6a3 3 0 1 0 6 0a3 3 0 1 0 -6 0',
  undo: 'M-9 -3H4a6.500 6.500 0 0 1 0 13H-3M-4 -9L-10 -3L-4 3',
  restart: 'M8 -6A10 10 0 1 0 10 2M9 -12V-5H2',
  hint: 'M0 -11C5 -4 8 0 8 4A8 8 0 0 1 -8 4C-8 0 -5 -4 0 -11Z',
  home: 'M-10 0L0 -9L10 0M-7 -1V9H7V-1',
  play: 'M-5 -8.500V8.500L9 0Z',
  next: 'M-9 0H8M1 -8L9 0L1 8',
  speaker: 'M-10 -4H-5L1 -9V9L-5 4H-10Z',
  waves: 'M6 -5a7 7 0 0 1 0 10',
  silent: 'M5.500 -3.500L11 3.500M11 -3.500L5.500 3.500',
}

export type IconName = keyof typeof icons

export const Icon = ({ name }: { name: IconName }) => (
  <svg:svg class="icon" viewBox="-12 -12 24 24" aria-hidden="true">
    <svg:path d={icons[name]} />
  </svg:svg>
)

export const Button = ({
  icon,
  label,
  press,
  kind = 'plain',
  primary = false,
}: {
  icon: IconName
  label: string
  press: () => void
  kind?: 'plain' | 'big' | 'next'
  /** Receives the focus when its screen opens. */
  primary?: boolean
}) => (
  <button
    type="button"
    class={`button button-${kind}`}
    aria-label={label}
    data-primary={primary ? '' : undefined}
    on:click={press}
  >
    <Icon name={icon} />
  </button>
)
