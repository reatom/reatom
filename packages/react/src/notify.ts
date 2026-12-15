import { notify, type RootState } from '@reatom/core'
import React from 'react'

type Tick = () => void
let bridges = new WeakMap<RootState, Set<Tick>>()
let pending = new WeakSet<RootState['compute']>()

function useTick(root: RootState) {
  let [version, tick] = React.useReducer((n: number) => n + 1, 0)
  React.useLayoutEffect(() => {
    // notify replaces the queues. Ignore ticks overtaken by its microtask.
    if (version && pending.delete(root.compute)) root.frame.run(notify)
  }, [root, version])
  return tick
}

export function useBridge(root: RootState) {
  let tick = useTick(root)
  React.useLayoutEffect(() => {
    let ticks = bridges.get(root)
    if (!ticks) bridges.set(root, (ticks = new Set()))
    ticks.add(tick)
    return () => {
      ticks.delete(tick)
      if (!ticks.size) bridges.delete(root)
    }
  }, [root, tick])
}

export function useNotify(root: RootState) {
  let fallback = useTick(root)
  return <Args extends unknown[], Result>(
      callback: (...args: Args) => Result,
    ) =>
    (...args: Args) => {
      let { compute, hook } = root
      let before = compute.length + hook.length
      try {
        return callback(...args)
      } finally {
        if (compute === root.compute && compute.length + hook.length > before) {
          pending.add(compute)
          const tick = bridges.get(root)?.values().next().value
          const mounted = tick !== undefined
          if (mounted) tick()
          else fallback()
        }
      }
    }
}
