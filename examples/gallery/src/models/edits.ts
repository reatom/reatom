import {
  action,
  atom,
  computed,
  withChangeHook,
  withLocalStorage,
} from '@reatom/core'

import {
  type Edits,
  noEdits,
  normalizeEdits,
  sameEdits,
} from '../image-engine/edits'

export const reatomEdits = (key: string, name: string) =>
  atom<Edits | null>(null, name).extend(
    withLocalStorage({ key, fromSnapshot: normalizeEdits }),
  )

/** Undo steps of one photo. They live as long as its handle. */
export function reatomEditHistory(
  edits: ReturnType<typeof reatomEdits>,
  name: string,
) {
  const past = atom<Array<Edits | null>>([], `${name}.past`)
  const future = atom<Array<Edits | null>>([], `${name}.future`)
  const stepOpen = atom(false, `${name}.stepOpen`)
  // What this history wrote last. Another tab can write the same photo, and
  // these steps must not erase its changes.
  const written = atom(edits(), `${name}.written`)
  edits.extend(
    withChangeHook(() => {
      // The hook runs after a tick, which can hold several changes of a drag.
      if (sameEdits(edits(), written())) return
      written.set(edits())
      past.set([])
      future.set([])
      stepOpen.set(false)
    }),
  )
  const write = (next: Edits | null) => {
    written.set(next)
    edits.set(next)
  }

  /** All changes until the next `commit` are one step, like a slider drag. */
  const change = action((patch: Partial<Edits>) => {
    const next = normalizeEdits({ ...(edits() ?? noEdits), ...patch })
    if (sameEdits(next, edits())) return
    if (!stepOpen()) {
      past.set((steps) => [...steps, edits()])
      stepOpen.set(true)
    }
    write(next)
  }, `${name}._change`)

  const commit = action(() => {
    if (!stepOpen()) return
    stepOpen.set(false)
    // A slider that came back to where the drag began leaves no step.
    if (sameEdits(past().at(-1)!, edits()))
      past.set((steps) => steps.slice(0, -1))
    else future.set([])
  }, `${name}.commit`)

  /** One change that is a step of its own. */
  const apply = action((patch: Partial<Edits>) => {
    commit()
    change(patch)
    commit()
  }, `${name}.apply`)

  const canUndo = computed(() => past().length > 0, `${name}.canUndo`)
  const canRedo = computed(
    () =>
      future().length > 0 &&
      (!stepOpen() || sameEdits(past().at(-1)!, edits())),
    `${name}.canRedo`,
  )

  const undo = action(() => {
    commit()
    if (!canUndo()) return
    const previous = past().at(-1)!
    past.set((steps) => steps.slice(0, -1))
    future.set((steps) => [...steps, edits()])
    write(previous)
  }, `${name}.undo`)

  const redo = action(() => {
    commit()
    if (!canRedo()) return
    const next = future().at(-1)!
    future.set((steps) => steps.slice(0, -1))
    past.set((steps) => [...steps, edits()])
    write(next)
  }, `${name}.redo`)

  return {
    change,
    commit,
    apply,
    undo,
    redo,
    canUndo,
    canRedo,
  }
}
