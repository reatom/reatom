import {
  action,
  atom,
  computed,
  reatomBoolean,
  reatomEnum,
  withLocalStorage,
} from '@reatom/core'

/** Where the player is, and which lanterns burn. The browser remembers it. */
export const reatomProgress = (
  levels: readonly { id: string }[],
  name: string,
) => {
  const screen = reatomEnum(['title', 'map', 'play'], 'screen')
  const lit = atom<readonly string[]>([], 'lit').extend(
    withLocalStorage(`${name}.lit`),
  )
  const sound = reatomBoolean(true, 'sound').extend(
    withLocalStorage(`${name}.sound`),
  )
  const burns = (index: number) => lit().includes(levels[index]!.id)
  const isOpen = (index: number) =>
    index === 0 || burns(index - 1) || burns(index)
  const light = action((id: string) => {
    if (!lit().includes(id)) lit.set((list) => [...list, id])
  }, 'light')
  const moonPhase = computed(
    () => levels.filter((l) => lit().includes(l.id)).length / levels.length,
    'moonPhase',
  )
  return { screen, lit, sound, burns, isOpen, light, moonPhase }
}
export type Progress = ReturnType<typeof reatomProgress>
