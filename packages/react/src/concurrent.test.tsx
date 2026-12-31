import { atom, context, notify, top } from '@reatom/core'
import React from 'react'
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import { expect, onTestFinished, test } from 'vitest'

import { reatomComponent, reatomContext } from './'

const never = new Promise<never>(() => {})
const settle = () => new Promise((resolve) => setTimeout(resolve, 100))

type Atoms = [ReturnType<typeof atom<string>>, ReturnType<typeof atom<string>>]
type View = React.ComponentType<{ id: 0 | 1 }>

const viaComponent = (atoms: Atoms): View =>
  reatomComponent<{ id: 0 | 1 }>(
    ({ id }) => <b>{`${id}:${atoms[id]()}`}</b>,
    'View',
  ) as View

/** `id` 1 suspends a sibling, so React renders View but never commits it. */
const setup = async (makeView: (atoms: Atoms) => View) => {
  const frame = top()
  const atoms: Atoms = [atom('a0', 'a'), atom('b0', 'b')]
  const View = makeView(atoms)
  const attempts: number[] = []
  let setId!: (id: 0 | 1) => void
  let renderParent!: () => void
  const Sibling = ({ id }: { id: 0 | 1 }) => {
    attempts.push(id)
    if (id === 1) React.use(never)
    return null
  }
  const App = () => {
    const [id, set] = React.useState<0 | 1>(0)
    setId = set
    const [, bump] = React.useReducer((n: number) => n + 1, 0)
    renderParent = bump
    return (
      <>
        <View id={id} />
        <React.Suspense>
          <Sibling id={id} />
        </React.Suspense>
      </>
    )
  }
  const container = document.createElement('div')
  const root = createRoot(container)
  onTestFinished(() => root.unmount())
  flushSync(() =>
    root.render(
      <reatomContext.Provider value={frame}>
        <App />
      </reatomContext.Provider>,
    ),
  )
  await settle()
  return {
    attempts,
    text: () => container.querySelector('b')!.textContent,
    navigate: async () => {
      React.startTransition(() => setId(1))
      await settle()
    },
    back: async () => {
      flushSync(() => setId(0))
      await settle()
    },
    renderParent: async () => {
      flushSync(renderParent)
      await settle()
    },
    write: async (id: 0 | 1, value: string) => {
      frame.run(() => {
        atoms[id].set(value)
        notify()
      })
      await settle()
    },
  }
}

test('reatomComponent keeps the committed view live during a pending transition', () =>
  context.start(async () => {
    const t = await setup(viaComponent)
    await t.navigate()
    expect(t.attempts).toContain(1)
    await t.write(0, 'a1')
    expect(t.text()).toBe('0:a1')
  }))

// React bails out when the state returns to its committed value, so View does not
// render again and nothing restores its subscription.
test('reatomComponent updates after an abandoned transition', () =>
  context.start(async () => {
    const t = await setup(viaComponent)
    await t.navigate()
    await t.back()
    await t.write(0, 'a1')
    await t.write(0, 'a2')
    expect(t.text()).toBe('0:a2')
  }))

test('reatomComponent can suspend before its own hooks in a transition', () =>
  context.start(async () => {
    const View = reatomComponent<{ id: 0 | 1 }>(({ id }) => {
      if (id === 1) throw never
      // null makes React crash if another hook takes this slot
      const [value] = React.useState(null)
      return <b>{`${id}:${value}`}</b>
    }, 'View') as View
    const t = await setup(() => View)
    await t.navigate()
    expect(t.text()).toBe('0:null')
  }))
