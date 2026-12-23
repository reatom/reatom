import {
  atom,
  clearStack,
  computed,
  context,
  top,
  withAsyncData,
  withSuspense,
  wrap,
} from '@reatom/core'
import React, { startTransition, Suspense, useMemo } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, expectTypeOf, test, vi } from 'vitest'
import { userEvent } from 'vitest/browser'

import {
  NotifyBridge,
  reatomComponent,
  reatomContext,
  useAtom,
  useWrap,
} from './'

clearStack()
const pause = (ms = 30) => new Promise((r) => setTimeout(r, ms))

for (const kind of [
  'issue code',
  'wrap',
  'wrap + NotifyBridge',
  'useWrap',
  'useAtom',
] as const) {
  test(`1354 the caret stays: ${kind}`, () =>
    context.start(async () => {
      const text = atom('hello', 'text')
      const frame = top()
      const Input = reatomComponent(() => {
        const viaHook = useWrap((v: string) => text.set(v))
        const [, setText] = useAtom(text)
        const onChange =
          kind === 'issue code'
            ? (v: string) => frame.run(() => text.set(v))
            : kind === 'useWrap'
              ? viaHook
              : kind === 'useAtom'
                ? setText
                : wrap((v: string) => text.set(v))
        return (
          <input value={text()} onChange={(e) => onChange(e.target.value)} />
        )
      }, 'Input')
      const box = document.body.appendChild(document.createElement('div'))
      const root = createRoot(box)
      root.render(
        <reatomContext.Provider value={top()}>
          {kind === 'wrap + NotifyBridge' && <NotifyBridge />}
          <Input />
        </reatomContext.Provider>,
      )
      await wrap(pause())
      const input = box.querySelector('input')!
      input.focus()
      input.setSelectionRange(2, 2)
      await wrap(userEvent.keyboard('X'))
      await wrap(pause())
      expect([input.value, input.selectionStart]).toEqual(['heXllo', 3])
      root.unmount()
    }))
}

test('1407 a hook after a suspending read', () =>
  context.start(async () => {
    const value = computed(async () => {
      await wrap(Promise.resolve())
      return 'ready'
    }, 'value').extend(withAsyncData(), withSuspense())
    const Probe = reatomComponent(() => {
      const data = (value as any).suspended()
      const label = useMemo(() => `value: ${data}`, [data])
      return <span>{label}</span>
    }, 'Probe')
    const recoverable: unknown[] = []
    const box = document.body.appendChild(document.createElement('div'))
    const root = createRoot(box, {
      onRecoverableError: (e) => recoverable.push((e as any).cause ?? e),
    })
    const frame = top()
    startTransition(() =>
      root.render(
        <reatomContext.Provider value={frame}>
          <Suspense fallback={null}>
            <Probe />
          </Suspense>
        </reatomContext.Provider>,
      ),
    )
    await wrap(vi.waitFor(() => expect(box.textContent).toBe('value: ready')))
    expect(recoverable.map(String)).toEqual([])
  }))

test('850 generic props keep the generic', () => {
  interface ListProps<T> {
    items: T[]
    onItemClick: (item: T) => void
  }
  const List = reatomComponent(
    <T,>({ items }: ListProps<T>) => <i>{items.length}</i>,
    'List',
  )
  expectTypeOf(List).toEqualTypeOf<
    <T>(props: ListProps<T>) => React.ReactNode
  >()
  void (() => <List items={[1]} onItemClick={(n) => n.toFixed()} />)
})
