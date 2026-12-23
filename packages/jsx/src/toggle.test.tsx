import {
  atom,
  clearStack,
  context,
  isConnected,
  notify,
  reatomLinkedList,
  reatomListMap,
  sleep,
  withInit,
  wrap,
} from '@reatom/core'
import { expect, test, vi } from 'vitest'

// eslint-disable-next-line unused-imports/no-unused-imports
import { DEBUG, h, hf, mount } from '.'

clearStack()
DEBUG.extend(withInit(() => false))

const flags = [0, 1, 2, 3, 4, 5]
const variants = Array.from({ length: 64 }, (_, index) =>
  flags.map((flag) => ((index >> flag) & 1) === 1),
)
test.each(variants)(
  'fragment row %s, fragment around %s, toggle before %s, clear %s, toggle after %s, new row %s',
  (isRow, isAround, isBefore, isClear, isAfter, isNew) =>
    context.start(async () => {
      const errors: unknown[] = []
      const onError = (event: ErrorEvent) => {
        event.preventDefault()
        errors.push(event.message)
      }
      addEventListener('error', onError)
      const log = vi
        .spyOn(console, 'error')
        .mockImplementation((...args) => void errors.push(args))
      const src = reatomLinkedList((i: number) => ({ i }))
      const shown = atom(true)
      const rows = reatomListMap(src, ({ i }) =>
        isRow ? (
          <>
            <b>{i}</b>
          </>
        ) : (
          <b>{i}</b>
        ),
      )
      const view = (
        <div>
          {() => (shown() ? isAround ? <>{rows}</> : rows : 'off') as any}
        </div>
      ) as HTMLElement
      const step = async (cb: () => void) => {
        try {
          cb()
          notify()
          await wrap(sleep())
          notify()
        } catch (error) {
          errors.push(error)
        }
      }
      const expectText = () =>
        expect(view.textContent).toBe(
          shown()
            ? src
                .array()
                .map(({ i }) => i)
                .join('')
            : 'off',
        )
      const main = document.body.appendChild(document.createElement('main'))
      const toggle = async () => {
        await wrap(step(() => shown.set(false)))
        expectText()
        await wrap(step(() => shown.set(true)))
        expectText()
      }
      const node = src.create(1)
      src.create(2)
      let app: ReturnType<typeof mount>
      await wrap(step(() => (app = mount(main, view))))
      expectText()
      if (isBefore) await wrap(toggle())
      await wrap(step(() => (isClear ? src.clear() : src.remove(node))))
      expectText()
      if (isNew) await wrap(step(() => src.create(3)))
      expectText()
      if (isAfter) await wrap(toggle())
      await wrap(step(() => app.unmount()))
      expect(isConnected(src)).toBe(false)
      await wrap(step(() => (app = mount(main, view))))
      expectText()
      await wrap(step(() => src.create(4)))
      expectText()
      await wrap(step(() => app.unmount()))
      removeEventListener('error', onError)
      log.mockRestore()
      expect(errors).toEqual([])
      expect(isConnected(rows)).toBe(false)
      expect(isConnected(src)).toBe(false)
      main.remove()
    }),
)

test.each([
  ['add a row', '123', (src: any) => void src.create(3)],
  ['move a row', '21', (src: any) => src.move(src.array()[1], null)],
  ['remove a row', '2', (src: any) => src.remove(src.array()[0])],
  ['clear', '', (src: any) => src.clear()],
])('close and open a branch in one tick: %s', (_, text, change) =>
  context.start(async () => {
    for (const isRow of [false, true])
      for (const isAround of [false, true]) {
        const src = reatomLinkedList((i: number) => ({ i }))
        const shown = atom(true)
        const rows = reatomListMap(src, ({ i }) =>
          isRow ? (
            <>
              <b>{i}</b>
            </>
          ) : (
            <b>{i}</b>
          ),
        )
        const view = (
          <div>
            {() => (shown() ? isAround ? <>{rows}</> : rows : 'off') as any}
          </div>
        ) as HTMLElement
        src.create(1)
        src.create(2)
        const main = document.body.appendChild(document.createElement('main'))
        const app = mount(main, view)
        await wrap(sleep())
        shown.set(false)
        notify()
        change(src)
        shown.set(true)
        notify()
        expect(view.textContent).toBe(text)
        await wrap(sleep())
        expect(view.textContent).toBe(text)
        app.unmount()
        await wrap(sleep())
        expect(isConnected(src)).toBe(false)
        main.remove()
      }
  }),
)
