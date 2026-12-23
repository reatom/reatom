import { atom, clearStack, computed, context, sleep, wrap } from '@reatom/core'
import { expect, test } from 'vitest'

// eslint-disable-next-line unused-imports/no-unused-imports
import { h, hf, mount } from '.'

clearStack()
const host = () => document.body.appendChild(document.createElement('main'))

test('871 an atom that switches between text and an element', () =>
  context.start(async () => {
    const count = atom(0, 'count')
    const view = computed(
      () => (count() % 2 === 0 ? 'Text Node' : <button>HTML Element</button>),
      'view',
    )
    const p = (<p>{view}</p>) as unknown as HTMLElement
    mount(host(), (<div>{p}</div>) as any)
    await wrap(sleep())
    for (const expected of [
      'Text Node',
      '<button>HTML Element</button>',
      'Text Node',
      '<button>HTML Element</button>',
      'Text Node',
    ]) {
      expect(
        p.innerHTML
          .replaceAll(/<!--.*?-->/g, '')
          .replaceAll(/ __\w+="[^"]*"/g, ''),
      ).toBe(expected)
      count.set((s) => s + 1)
      await wrap(sleep())
    }
  }))

test('862 an atom changed before mount stays reactive', () =>
  context.start(async () => {
    const count = atom(0, 'count')
    const counts = computed(
      () => Array.from({ length: count() }).map((_, i) => i),
      'counts',
    )
    const app = (
      <div>
        <p>{count}</p>
        <p>{counts as any}</p>
      </div>
    ) as unknown as HTMLElement
    count.set(1)
    mount(host(), app as any)
    await wrap(sleep())
    expect(app.textContent).toBe('10')
    count.set(3)
    await wrap(sleep())
    expect(app.textContent).toBe('3012')
  }))

test('998 props are properties, attr: is an attribute', () =>
  context.start(async () => {
    const calls: string[] = []
    const original = HTMLInputElement.prototype.setAttribute
    HTMLInputElement.prototype.setAttribute = function (k, v) {
      calls.push(k)
      original.call(this, k, v)
    }
    try {
      const el = (
        <input disabled value="a" readOnly />
      ) as unknown as HTMLInputElement
      expect([el.disabled, el.readOnly, el.value]).toEqual([true, true, 'a'])
      expect(
        calls.filter((k) => !k.startsWith('data-') && !k.startsWith('__')),
      ).toEqual([])
      const attr = (<input attr:value="b" />) as unknown as HTMLInputElement
      expect(attr.getAttribute('value')).toBe('b')
    } finally {
      HTMLInputElement.prototype.setAttribute = original
    }
  }))
