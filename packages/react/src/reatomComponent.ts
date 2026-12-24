import {
  _read,
  _wrapVar,
  abortVar,
  action,
  assert,
  bind,
  type Fn,
  type Frame,
  named,
  type ReatomAbortController,
  reatomAbstractRender,
  ReatomError,
  type Rec,
  STACK,
  top,
  withAbort,
  wrap,
} from '@reatom/core'
import React, { useEffect } from 'react'

import { useBridge, useNotify } from './notify'

// https://github.com/webpack/webpack/issues/12960#issuecomment-1086272918
let {
  __SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED: oldInternals,
  __CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE: newInternals,
} = React as any

/** @private */
export let _getComponentDebugName = (fallback?: string): string => {
  let Component =
    oldInternals?.ReactCurrentOwner?.current?.type ??
    newInternals?.A?.getOwner?.()?.type

  let name = (Component?.displayName ?? Component?.name) || fallback
  return name || named('Component')
}

export let reatomContext = React.createContext<null | Frame>(null)

export let useFrame = (): Frame => {
  let frame = React.useContext(reatomContext) ?? STACK[0]

  assert(
    frame,
    'the root is not set, you probably forgot to specify the  provider',
    ReatomError,
  )

  return frame
}

/**
 * Mount once inside the Reatom provider to batch wrapped handlers until React
 * commits the event, before it restores controlled input values.
 */
export function NotifyBridge() {
  useBridge(useFrame().root)
  return null
}

export const useWrap = <Params extends any[], Payload>(
  callback: (...params: Params) => Payload,
  name?: string,
): ((...params: Params) => Payload) => {
  let frame = useFrame()
  let withNotify = useNotify(frame.root)

  let ref: {
    stableFn: (...args: Params) => Payload
    callback: (...args: Params) => Payload
  } = React.useMemo(
    () => ({
      callback,
      stableFn: withNotify(
        wrap(
          action(
            (...params: Params) => ref.callback(...params),
            _getComponentDebugName(name),
          ),
          frame,
        ),
      ),
    }),
    [frame],
  )

  ;(
    React.useInsertionEffect ??
    (typeof document !== 'undefined' ? React.useLayoutEffect : React.useEffect)
  )(() => {
    ref.callback = callback
  })

  return ref.stableFn
}

export let isSuspense = (thing: unknown) =>
  thing instanceof Promise ||
  (thing instanceof Error && thing.message.startsWith('Suspense Exception'))

/**
 * Each inline `wrap(fn)` creates a new callback. React reattaches a changed
 * callback ref on every commit. If the ref writes state that rerenders this
 * component, use `useWrap(fn)` for a stable reference to avoid a render loop.
 */
export let reatomComponent = <Props extends Rec = {}>(
  Component: (props: Props) => React.ReactNode,
  options?:
    | string
    | {
        deps?: Array<string>
        name?: string
        abortOnUnmount?: boolean
      },
): ((props: Props) => React.ReactNode) => {
  let deps: Array<string> = []
  let name: string | undefined
  let abortOnUnmount: boolean = false
  if (typeof options === 'object') {
    deps = options.deps ?? []
    name = options.name
    abortOnUnmount = options.abortOnUnmount ?? false
  } else {
    name = options
  }
  name ||= named('Component', Component.name)

  function render(props: Props): React.ReactNode {
    let frame = useFrame()

    let withNotify = useNotify(frame.root)
    let [, rerender] = React.useState({})

    let { render, mount } = React.useMemo(
      () =>
        reatomAbstractRender({
          frame,
          render(props: Props) {
            _wrapVar.set(withNotify)
            try {
              let node = Component(props)
              return { node, deps: top().pubs.slice(2) as Array<Frame> }
            } catch (error) {
              if (isSuspense(error)) {
                return error as never
              }
              throw error
            } finally {
              _wrapVar.set(null)
            }
          },
          rerender,
          name: name!,
          abortOnUnmount,
        }),
      [frame, ...deps.map((dep) => props[dep])],
    )

    // useLayoutEffect (not useEffect): it runs synchronously during React's
    // commit phase, before the call stack unwinds and the JS engine drains
    // the microtask queue. A dependency with no real async I/O (e.g. a route
    // loader or a `computed(async () => ...)` with nothing to await) resolves
    // via pure microtasks and can finish -- updating the whole reactive graph
    // -- before a `useEffect`-scheduled `mount()` ever gets to subscribe.
    // `_render`'s own staleness flag is only set on a reactive recompute,
    // which requires an active subscriber, so a change that completes before
    // subscribing is missed forever and the component is stuck on its
    // pre-resolution render permanently. useLayoutEffect closes that race
    // window instead of narrowing it.
    React.useLayoutEffect(mount, [mount, ...deps.map((dep) => props[dep])])

    let { result } = render(props)
    if (isSuspense(result)) {
      // @ts-ignore it's ok
      if (React.use && result instanceof Promise) React.use(result)
      throw result
    }

    // React can discard a render after it moved the subscription of `mount` to
    // its own dependencies, so the committed render keeps its own subscriptions.
    let { node, deps: committed } = result
    React.useLayoutEffect(() => {
      let active = true
      let unsubscribes = committed.map(({ atom, state, error }) =>
        frame.run(() =>
          atom.subscribe(
            (next) => {
              if (active && (error != null || !Object.is(next, state)))
                rerender({})
            },
            () => {},
          ),
        ),
      )
      return () => {
        active = false
        unsubscribes.forEach((unsubscribe) => unsubscribe())
      }
    })
    return node
  }

  Object.defineProperty(render, 'name', { value: name })

  return render
}

export let reatomFactoryComponent = <Props extends Rec = {}>(
  init: (
    initProps: Props,
    options: { name: string },
  ) => (props: Props) => React.ReactNode,
  options?: string | { deps?: Array<string>; name?: string },
): ((props: Props) => React.ReactNode) => {
  const deps = typeof options === 'object' ? (options.deps ?? []) : []
  const name = typeof options === 'object' ? options.name : options

  type Instance = {
    controller: ReatomAbortController
    abort: Fn
    render: (props: Props) => React.ReactNode
  }

  const Component: Fn = reatomComponent(
    (props: Props) => {
      const [, rerender] = React.useState(0)
      const box = React.useMemo(
        () => ({ instance: null as null | Instance }),
        deps.map((dep) => props[dep]),
      )

      if (!box.instance) {
        const initAction = action(init, `${Component.name}._init`).extend(
          withAbort(),
        )
        const render = initAction(props, { name: Component.name })

        box.instance = {
          render,
          controller: abortVar.require(_read(initAction)!),
          abort: bind(initAction.abort),
        }
      }

      const { instance } = box

      // Only a remount (StrictMode, Activity) may discard an aborted instance:
      // a hidden Activity rerender must keep it, or init would restart its
      // effects with no committed cleanup to abort them.
      useEffect(() => {
        if (instance.controller.signal.aborted) {
          box.instance = null
          rerender((s) => s + 1)
          return
        }
        return () => instance.abort()
      }, [box, instance])

      return instance.render(props)
    },
    { deps, name, abortOnUnmount: false },
  )

  return Component
}
