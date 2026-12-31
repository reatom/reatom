import { test, expect } from 'vitest'
import {
  atom,
  clearStack,
  context,
  isConnected,
  sleep,
  wrap,
} from '@reatom/core'
import { withReatomElement, watch } from './index.ts'
import { LitElement, html } from 'lit'

clearStack()

test('withReatomElement and watch', () =>
  context.start(async () => {
    const myAtom = atom('initial')

    const MyElement = withReatomElement(
      class MyElement extends LitElement {
        override render() {
          return html`<div>Atom value: ${watch(myAtom)}</div>`
        }
      },
    )
    customElements.define('my-element', MyElement)

    const element = document.createElement('my-element') // as typeof MyElement
    document.body.appendChild(element)

    // @ts-ignore
    await wrap(element.updateComplete)

    expect(element.shadowRoot?.textContent).toContain('Atom value: initial')

    myAtom.set('updated')
    // @ts-ignore
    await wrap(element.updateComplete)

    expect(element.shadowRoot?.textContent).toContain('Atom value: updated')

    document.body.removeChild(element)
  }))

test('updates an element that reads an atom in render', () =>
  context.start(async () => {
    const count = atom(1, 'count')
    const element = document.createElement('counter-element') as LitElement
    customElements.define(
      'counter-element',
      withReatomElement(
        class extends LitElement {
          override render() {
            return html`Count: ${count()}`
          }
        },
      ),
    )
    const text = async () => {
      await wrap(sleep())
      await wrap(element.updateComplete)
      return element.shadowRoot?.textContent
    }

    document.body.append(element)
    expect(await wrap(text())).toBe('Count: 1')

    count.set(2)
    expect(await wrap(text())).toBe('Count: 2')

    element.remove()
    await wrap(sleep())
    expect(isConnected(count)).toBe(false)

    count.set(3)
    document.body.append(element)
    expect(await wrap(text())).toBe('Count: 3')

    count.set(4)
    expect(await wrap(text())).toBe('Count: 4')
    element.remove()
  }))

test('subscribes when the element moves before its first render', () =>
  context.start(async () => {
    const count = atom(1, 'count')
    class MovedElement extends LitElement {
      override render() {
        return html`${count()}`
      }
    }
    customElements.define('moved-element', withReatomElement(MovedElement))
    const element = document.createElement('moved-element') as LitElement

    document.body.append(element)
    element.remove()
    await wrap(element.updateComplete)
    await wrap(sleep())
    expect(isConnected(count)).toBe(false)

    document.body.append(element)
    await wrap(sleep())
    count.set(2)
    await wrap(sleep())
    await wrap(element.updateComplete)
    expect(element.shadowRoot?.textContent).toBe('2')
    element.remove()
  }))

test('keeps one subscription when lifecycle callbacks move the element', () =>
  context.start(async () => {
    const count = atom(1, 'count')
    const Base = withReatomElement(
      class extends LitElement {
        override render() {
          return html`${count()}`
        }
      },
    )
    const check = async (tag: string, Element: typeof Base) => {
      customElements.define(tag, Element)
      const element = document.createElement(tag) as LitElement
      document.body.append(element)
      await wrap(element.updateComplete)
      count.set((n) => n + 1)
      await wrap(sleep())
      await wrap(element.updateComplete)
      expect(element.shadowRoot?.textContent).toBe(String(count()))

      element.remove()
      await wrap(sleep())
      expect(isConnected(count)).toBe(false)
      return element
    }

    await wrap(
      check(
        'moves-in-first-updated',
        class extends Base {
          override firstUpdated() {
            document.body.append(this)
          }
        },
      ),
    )
    await wrap(
      check(
        'renders-in-connected-callback',
        class extends Base {
          override connectedCallback() {
            super.connectedCallback()
            this.performUpdate()
          }
        },
      ),
    )

    let leave = false
    const element = await wrap(
      check(
        'leaves-in-connected-callback',
        withReatomElement(
          class extends LitElement {
            override connectedCallback() {
              super.connectedCallback()
              if (leave) this.remove()
            }
            override render() {
              return html`${count()}`
            }
          },
        ),
      ),
    )
    leave = true
    document.body.append(element)
    await wrap(sleep())
    expect(isConnected(count)).toBe(false)
  }))

test('keeps updating when an element puts itself back into the page', () =>
  context.start(async () => {
    const count = atom(0, 'count')
    let move = false
    customElements.define(
      'returning-element',
      withReatomElement(
        class extends LitElement {
          override disconnectedCallback() {
            super.disconnectedCallback()
            if (move) document.body.append(this)
            move = false
          }
          override render() {
            return html`${count()}`
          }
        },
      ),
    )
    const element = document.createElement('returning-element') as LitElement
    document.body.append(element)
    await wrap(element.updateComplete)

    move = true
    element.remove()
    count.set(1)
    await wrap(sleep())
    await wrap(element.updateComplete)
    expect(element.shadowRoot?.textContent).toBe('1')

    element.remove()
    await wrap(sleep())
    expect(isConnected(count)).toBe(false)
  }))
