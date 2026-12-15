import { atom, computed, context, notify, top, wrap } from '@reatom/core'
import { StrictMode } from 'react'
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import { expect, test } from 'vitest'

import { NotifyBridge, reatomComponent, reatomContext, useAtom } from './'

function insert(input: HTMLInputElement) {
  input.focus()
  Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    'value',
  )!.set!.call(input, 'heXllo')
  input.setSelectionRange(3, 3)
  input.dispatchEvent(new InputEvent('input', { bubbles: true }))
  expect(input.value).toBe('heXllo')
  expect(input.selectionStart).toBe(3)
}

for (let bridge of [false, true]) {
  test(`controlled input and sibling writes, bridge=${bridge}`, () =>
    context.start(() => {
      let text = atom('hello')
      let page = atom(1)
      let filters = atom('old')
      let calls: string[] = []
      let reads: string[] = []
      let query = computed(() => {
        let value = page() + ':' + filters()
        reads.push(value)
        return value
      })
      let stop = query.subscribe((value) => calls.push(value))
      let container = document.body.appendChild(document.createElement('div'))
      let root = createRoot(container)
      let renders = 0
      let parentRenders = 0
      let Field = reatomComponent(
        ({ change }: { change: (s: string) => void }) => {
          query()
          renders++
          return (
            <input value={text()} onChange={(e) => change(e.target.value)} />
          )
        },
      )
      let Parent = reatomComponent(() => {
        parentRenders++
        let setPage = wrap(page.set)
        let reset = wrap(() => filters.set('reset'))
        let update = wrap(text.set)
        return (
          <Field
            change={(value) => {
              setPage(2)
              reset()
              update(value)
            }}
          />
        )
      })
      try {
        flushSync(() =>
          root.render(
            <reatomContext.Provider value={top()}>
              {bridge && <NotifyBridge />}
              <Parent />
            </reatomContext.Provider>,
          ),
        )
        notify()
        reads.length = 0
        calls.length = 0
        renders = 0
        parentRenders = 0
        insert(container.querySelector('input')!)
        expect(parentRenders).toBe(bridge ? 0 : 1)
        expect(calls).toEqual(['2:reset'])
        expect(reads).toEqual(['2:reset'])
        flushSync(notify)
        expect(calls).toEqual(['2:reset'])
        expect(renders).toBe(1)
      } finally {
        root.unmount()
        stop()
        container.remove()
      }
    }))

  test(`inline refs can schedule successive updates, bridge=${bridge}`, () =>
    context.start(() => {
      let root = createRoot(document.createElement('div'))
      let step = atom(0)
      let attached: number[] = []
      let Field = reatomComponent(() => {
        let current = step()
        let ref = wrap((node: HTMLInputElement | null) => {
          if (!node) return
          attached.push(current)
          if (current > 0 && current < 4) step.set(current + 1)
        })
        return <input ref={ref} />
      })
      try {
        flushSync(() =>
          root.render(
            <reatomContext.Provider value={top()}>
              {bridge && <NotifyBridge />}
              <Field />
            </reatomContext.Provider>,
          ),
        )
        flushSync(() => {
          step.set(1)
          notify()
        })
        expect(attached).toEqual([0, 1, 2, 3, 4])
      } finally {
        root.unmount()
      }
    }))
}

test('useAtom switches back to fallback when the last bridge unmounts', () =>
  context.start(() => {
    let text = atom('hello')
    let container = document.body.appendChild(document.createElement('div'))
    let root = createRoot(container)
    function Field() {
      let [value, set] = useAtom(text)
      return <input value={value} onChange={(e) => set(e.target.value)} />
    }
    try {
      for (let count of [2, 1, 0]) {
        text.set('hello')
        flushSync(() => {
          notify()
          root.render(
            <StrictMode>
              <reatomContext.Provider value={top()}>
                {count > 1 && <NotifyBridge />}
                {count > 0 && <NotifyBridge />}
                <Field />
              </reatomContext.Provider>
            </StrictMode>,
          )
        })
        insert(container.querySelector('input')!)
      }
    } finally {
      root.unmount()
      container.remove()
    }
  }))
