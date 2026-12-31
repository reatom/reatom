import type {
  AbstractRender,
  Constructor,
  Frame,
  Unsubscribe,
} from '@reatom/core'
import { reatomAbstractRender, top } from '@reatom/core'
import type { LitElement, PropertyValues } from 'lit'

const __inner_update = Symbol('Inner update')

export const withReatomElement = <T extends Constructor<LitElement>>(
  superClass: T,
): T => {
  return class ReatomLitElement extends superClass {
    private __frame: Frame
    private __changedProps?: PropertyValues
    private __abstractRender: AbstractRender<unknown, unknown>
    private __unmount?: Unsubscribe

    constructor(...args: any[]) {
      super(...args)

      this.__frame = top()

      this.__abstractRender = reatomAbstractRender({
        frame: this.__frame,
        render: () => super.render(),
        rerender: () => {
          return this.requestUpdate(__inner_update, 1)
        },
        name: 'ReatomElement',
      })
    }

    override render() {
      const { result } = this.__abstractRender.render(this.__changedProps)
      // The first render comes after `connectedCallback`.
      this.__mount()
      return result
    }

    private __mount() {
      if (this.isConnected) this.__unmount ??= this.__abstractRender.mount()
    }

    override shouldUpdate(_changedProperties: PropertyValues): boolean {
      if (
        _changedProperties.size === 1 &&
        _changedProperties.has(__inner_update)
      ) {
        //return true
      }
      this.__changedProps = _changedProperties
      return true
    }

    override connectedCallback(): void {
      super.connectedCallback()
      // `mount` needs the frame of a finished render.
      if (this.hasUpdated) this.__mount()
    }

    override disconnectedCallback(): void {
      // First, because `super` may put the element back into the page.
      this.__unmount?.()
      this.__unmount = undefined
      super.disconnectedCallback()
    }
  }
}

export { html, svg } from './html.ts'
export { watch } from './watch.ts'
