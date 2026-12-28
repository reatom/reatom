import type { Action, Atom } from '../core'
import {
  _enqueue,
  action,
  atom,
  STACK,
  top,
  withActions,
  withMiddleware,
  withParams,
} from '../core'
import type { AbortExt } from '../extensions'
import { withAbort, withInitHook } from '../extensions'
import { peek } from '../methods/peek'
import type { RouteAtom } from '../routing'
import type { Rec } from '../utils'
import { onEvent } from './onEvent'

/** Options for writing a new URL to `urlAtom` and browser history. */
export interface UrlWrite {
  replace?: boolean
  state?: unknown
}

const parseUrlWrite = (
  write?: boolean | UrlWrite,
): { replace: boolean; hasState: boolean; state: unknown } => {
  if (typeof write === 'object' && write !== null) {
    const hasState = 'state' in write && write.state !== undefined
    return {
      replace: Boolean(write.replace),
      hasState,
      state: hasState ? write.state : undefined,
    }
  }
  return {
    replace: Boolean(write),
    hasState: false,
    state: undefined,
  }
}

/** URL atom interface that extends the base Atom type. */
export interface UrlAtom extends Atom<URL> {
  /**
   * Update the URL atom with a new URL.
   *
   * @param url New URL to set
   * @param write Whether to replace the current history entry, or write options
   *   including `replace` and `state`
   */
  set(url: URL, write?: boolean | UrlWrite): URL

  /**
   * Update the URL with a function that receives the current URL.
   *
   * @param update Function that takes current URL and returns new URL
   * @param write Whether to replace the current history entry, or write options
   *   including `replace` and `state`
   */
  set(update: (url: URL) => URL, write?: boolean | UrlWrite): URL

  /**
   * Navigate to a new path.
   *
   * @param path The path to navigate to
   * @param write Whether to replace the current history entry, or write options
   *   including `replace` and `state`
   */
  go: (path: string, write?: boolean | UrlWrite) => URL

  /**
   * State of the current history entry: what the last write passed, or what
   * `init` / `popstate` restored.
   */
  state: Atom<unknown>

  /**
   * Whether to intercept link clicks for SPA navigation.
   *
   * @default true
   */
  catchLinks: Atom<boolean>

  /**
   * This initialize DOM subscriptions and returns the current URL. To prevent
   * this action calling (in server on other environments without DOM), just
   * call `urlAtom` with your custom URL before it will be reded in other
   * places.
   */
  init: Action<[], URL> & AbortExt

  /**
   * Synchronization callback to push URL state updates to the `history`.
   * Replace with `noop` to disable syncing.
   */
  sync: Atom<(url: URL, replace?: boolean, state?: unknown) => void>

  /**
   * For integrations use: put the new URL from the the source of truth to
   * `urlAtom`, without syncing it back (calling callback in `sync` Atom).
   *
   * @param url The URL from the source
   * @param replace Whether to replace the current history entry
   * @param state The history entry state from the source
   */
  syncFromSource: Action<[url: URL, replace?: boolean, state?: unknown], URL>

  routes: Rec<RouteAtom>

  pattern: '/'
}

const nodeDefaultUrl = 'http://localhost/'

/** Create the URL atom with the new Reatom API. */
// @ts-ignore TODO weird  pattern issue
const initUrlAtom = (): UrlAtom =>
  atom(null as any as URL, 'urlAtom')
    .extend(
      withMiddleware(
        () =>
          (next, ...params) =>
            next(...params) ?? urlAtom.init(),
      ),

      withInitHook(() => {
        for (const [, routeAtom] of Object.entries(urlAtom.routes)) {
          routeAtom.loader()
        }
      }, 'effect'),

      withParams(
        (update: URL | ((state: URL) => URL), write?: boolean | UrlWrite) => {
          let frame = top()
          let { replace, hasState, state } = parseUrlWrite(write)

          let url = frame.state as null | URL
          let newUrl =
            typeof update === 'function'
              ? update(url ?? urlAtom.init())
              : update

          let sameHref = newUrl.href === url?.href
          if (sameHref && !hasState) {
            return url!
          }

          let fromSource =
            STACK[STACK.length - 2]?.atom === urlAtom.syncFromSource

          let nextState: unknown
          if (hasState) {
            nextState = state
            urlAtom.state.set(nextState)
          } else if (!replace) {
            nextState = null
            urlAtom.state.set(null)
          } else {
            nextState = peek(urlAtom.state)
          }

          if (url !== newUrl || hasState) {
            if (!sameHref) {
              // invalidate
              _enqueue(() => {
                for (const [, routeAtom] of Object.entries(urlAtom.routes)) {
                  routeAtom.loader()
                }
              }, 'compute')
            }
            if (!fromSource) {
              urlAtom.sync()(
                newUrl,
                replace,
                hasState
                  ? nextState
                  : !replace
                    ? null
                    : (nextState ?? undefined),
              )
            }
          }

          return newUrl
        },
      ),

      () => ({
        state: atom<unknown>(null, 'urlAtom.state'),

        catchLinks: atom(true, 'urlAtom.catchLinks'),

        init: action((): URL => {
          if (typeof window === 'undefined') {
            console.warn(
              'window is undefined, you should setup urlAtom manually.',
            )
            return new URL(nodeDefaultUrl)
          }
          urlAtom.state.set(window.history.state)

          onEvent(window, 'popstate', () =>
            urlAtom.syncFromSource(
              new URL(window.location.href),
              true,
              window.history.state,
            ),
          )

          onEvent(window.document.body, 'click', (event) => {
            if (!urlAtom.catchLinks()) return

            let link: HTMLAnchorElement | null =
              event.target instanceof Element ? event.target.closest('a') : null

            if (
              link &&
              event.button === 0 && // Left mouse button
              link.target !== '_blank' && // Not for new tab
              link.origin === window.location.origin && // Not external link
              link.rel !== 'external' && // Not external link
              link.rel !== 'nofollow' && // Not for search engines only
              !link.download && // Not download link
              !event.altKey && // Not download link by user
              !event.metaKey && // Not open in new tab by user
              !event.ctrlKey && // Not open in new tab by user
              !event.shiftKey // Not open in new window by user
            ) {
              event.preventDefault()

              let previousHash = window.location.hash
              let { hash, href } = urlAtom.syncFromSource(
                new URL(link.href),
                false,
                null,
              )
              history.pushState(null, '', href)

              if (previousHash !== hash) {
                _enqueue(() => {
                  window.dispatchEvent(new HashChangeEvent('hashchange'))
                }, 'effect')
              }
            }
          })

          return new URL(window.location.href)
        }, 'urlAtom.init').extend(withAbort()),

        sync: atom(
          () => (url: URL, replace?: boolean, state?: unknown) => {
            // TODO why `setTimeout`?
            setTimeout(() => {
              if (replace) {
                history.replaceState(
                  state === undefined ? history.state : state,
                  '',
                  url.href,
                )
              } else {
                history.pushState(state ?? null, '', url.href)
              }
            }, 0)
          },
          'urlAtom.sync',
        ),

        pattern: '/' as const,

        routes: {},
      }),
    )

    .extend(
      withActions((target) => ({
        go(path: string, write?: boolean | UrlWrite) {
          return target.set((url) => new URL(path, url), write)
        },

        syncFromSource(url: URL, replace?: boolean, state?: unknown) {
          return urlAtom.set(
            url,
            arguments.length >= 3
              ? { replace, state: state === undefined ? null : state }
              : replace,
          )
        },
      })),
    )

export let urlAtom: UrlAtom = /* @__PURE__ */ initUrlAtom()
