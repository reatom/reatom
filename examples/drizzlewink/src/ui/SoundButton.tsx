import type { Atom } from '@reatom/core'

import { Icon } from './Button'

export const SoundButton = ({
  sound,
  click,
}: {
  sound: Atom<boolean>
  click: () => void
}) => (
  <button
    type="button"
    class="button button-plain"
    aria-label="Sound"
    aria-pressed={() => (sound() ? 'true' : 'false')}
    on:click={() => {
      sound.set(!sound())
      click()
    }}
  >
    <Icon name="speaker" />
    {() => <Icon name={sound() ? 'waves' : 'silent'} />}
  </button>
)
