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
