import { reatomComponent } from '@reatom/react'
import { clicks } from './state'

export const Note = reatomComponent(
  () => (
    <>
      <label>
        Input state <input placeholder="type here, then edit" />
      </label>
      <button onClick={() => clicks.set((n) => n + 1)}>
        Atom state: {clicks()}
      </button>
    </>
  ),
  'Note',
)
