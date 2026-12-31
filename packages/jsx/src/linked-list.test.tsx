import {
  type Atom,
  atom,
  clearStack,
  computed,
  context,
  isConnected,
  reatomLinkedList,
  reatomListFilter,
  reatomListMap,
  sleep,
  withInit,
  wrap,
} from '@reatom/core'
import { expect, test, vi } from 'vitest'

// eslint-disable-next-line unused-imports/no-unused-imports
import { DEBUG, h, hf, instance, mount } from '.'

clearStack()

DEBUG.extend(withInit(() => false))

const parent = atom(() => {
  const main = instance(HTMLElement, <main />)
  window.document.body.appendChild(main)

  return main
}, 'parent')

const stripJsxCompilerProps = (value: string) =>
  value.replaceAll(/\s__(?:self|source)="[^"]*"/g, '')

test('linked list', () =>
  context.start(async () => {
    const list = reatomLinkedList((value: any) => atom(value))
    const jsxList = reatomListMap(list, (n) => <span>{n}</span>)
    const one = list.create(1)
    const two = list.create(2)

    mount(parent(), <div>{jsxList}</div>)

    await wrap(sleep())
    expect(parent().innerText).toBe('12')
    expect(isConnected(list)).toBe(true)
    expect(isConnected(jsxList)).toBe(true)
    expect(isConnected(one)).toBe(true)
    expect(isConnected(two)).toBe(true)
    expect(list.array()).toEqual([one, two])

    list.swap(one, two)
    await wrap(sleep())
    expect(list.array()).toEqual([two, one])
    expect(parent().innerText).toBe('21')

    list.remove(two)
    await wrap(sleep())
    expect(parent().innerText).toBe('1')
    expect(isConnected(one)).toBe(true)
    expect(isConnected(two)).toBe(false)

    list.create(<>3</>)
  }))

test('linked list with fragment', () =>
  context.start(async () => {
    const a = atom(true)
    const list = reatomLinkedList((value: string) => (
      <>
        <span>{value}</span>
        {computed(() => (a() ? <a /> : <br />), 'test')}
      </>
    ))
    list.create('1')

    const container = <div>{list}</div>
    mount(parent(), container)

    await wrap(sleep())
    expect(stripJsxCompilerProps(container.outerHTML)).toBe(
      '<div><!----><span>1</span><!--test--><a></a><!--test--><!----></div>',
    )

    a.set(false)
    await wrap(sleep())
    expect(stripJsxCompilerProps(container.outerHTML)).toBe(
      '<div><!----><span>1</span><!--test--><br><!--test--><!----></div>',
    )

    const node = list.create('2')
    await wrap(sleep())
    expect(stripJsxCompilerProps(container.outerHTML)).toBe(
      '<div><!----><span>1</span><!--test--><br><!--test--><!----><!----><span>2</span><!--test--><br><!--test--><!----></div>',
    )

    list.remove(node)
    await wrap(sleep())
    expect(stripJsxCompilerProps(container.outerHTML)).toBe(
      '<div><!----><span>1</span><!--test--><br><!--test--><!----></div>',
    )
  }))

test('linked list createMany', () =>
  context.start(async () => {
    const list = reatomLinkedList((value: number) => <span>{value}</span>)

    const container = <div>{list}</div>
    mount(parent(), container)

    await wrap(sleep())
    expect(stripJsxCompilerProps(container.innerHTML)).toBe('')

    const nodes = list.createMany([[1], [2], [3]])
    await wrap(sleep())
    expect(stripJsxCompilerProps(container.innerHTML)).toBe(
      '<span>1</span><span>2</span><span>3</span>',
    )
    expect(list.array()).toEqual(nodes)

    list.createMany([[4], [5]])
    await wrap(sleep())
    expect(stripJsxCompilerProps(container.innerHTML)).toBe(
      '<span>1</span><span>2</span><span>3</span><span>4</span><span>5</span>',
    )
  }))

test('linked list render keeps changes payload for sibling subscribers', () =>
  context.start(async () => {
    const list = reatomLinkedList((value: number) => <span>{value}</span>)

    const container = <div>{list}</div>
    mount(parent(), container)
    await wrap(sleep())

    // A sibling consumer applying the same incremental contract as the
    // renderer (e.g. analytics or scroll-into-view of new rows). It
    // subscribes after the renderer, so its notification runs later.
    const seen: number[] = []
    const unsubscribe = list.subscribe((state) => {
      for (const change of state.changes) {
        if (change.kind === 'insert') {
          for (const node of change.nodes) {
            seen.push(Number(node.textContent))
          }
        }
      }
    })

    list.createMany([[1], [2], [3]])
    await wrap(sleep())

    expect(stripJsxCompilerProps(container.innerHTML)).toBe(
      '<span>1</span><span>2</span><span>3</span>',
    )
    expect(seen).toEqual([1, 2, 3])

    unsubscribe()
  }))

test('linked list move to head', () =>
  context.start(async () => {
    const list = reatomLinkedList((value: number) => <span>{value}</span>)
    const nodes = list.createMany([[1], [2], [3]])
    const [one, two, three] = nodes

    if (!one || !two || !three) {
      throw new Error('Expected linked list nodes to be created')
    }

    const container = <div>{list}</div>
    mount(parent(), container)

    await wrap(sleep())
    expect(stripJsxCompilerProps(container.innerHTML)).toBe(
      '<span>1</span><span>2</span><span>3</span>',
    )

    list.move(three, null)
    await wrap(sleep())
    expect(list.array()).toEqual([three, one, two])
    expect(stripJsxCompilerProps(container.innerHTML)).toBe(
      '<span>3</span><span>1</span><span>2</span>',
    )

    list.move(one, two)
    await wrap(sleep())
    expect(list.array()).toEqual([three, two, one])
    expect(stripJsxCompilerProps(container.innerHTML)).toBe(
      '<span>3</span><span>2</span><span>1</span>',
    )
  }))

test('linked list removeMany', () =>
  context.start(async () => {
    const list = reatomLinkedList((value: number) => <span>{value}</span>)
    const [one, two, three, four] = list.createMany([[1], [2], [3], [4]])

    const container = <div>{list}</div>
    mount(parent(), container)

    await wrap(sleep())
    expect(stripJsxCompilerProps(container.innerHTML)).toBe(
      '<span>1</span><span>2</span><span>3</span><span>4</span>',
    )

    list.removeMany([two!, four!])
    await wrap(sleep())
    expect(stripJsxCompilerProps(container.innerHTML)).toBe(
      '<span>1</span><span>3</span>',
    )

    list.removeMany([one!, three!])
    await wrap(sleep())
    expect(stripJsxCompilerProps(container.innerHTML)).toBe('')
  }))

test('linked list render inside a function child is not tracked', () =>
  context.start(async () => {
    let mapperCalls = 0
    const list = reatomLinkedList((value: number) => ({ value }), 'list')
    list.create(1)

    const container = (
      <div>
        {() => (
          <ul>
            {reatomListMap(
              list,
              (node) => {
                mapperCalls++
                return <li>{node.value}</li>
              },
              'list.views',
            )}
          </ul>
        )}
      </div>
    )
    mount(parent(), container)
    await wrap(sleep())
    expect(mapperCalls).toBe(1)

    // A tracked initial read would make the wrapper computed depend on the
    // list, so this create would recreate the subtree and remap every node.
    list.create(2)
    await wrap(sleep())
    expect(mapperCalls).toBe(2)
    expect(container.querySelectorAll('li').length).toBe(2)
  }))

test('linked list createMany and removeMany with reatomListMap', () =>
  context.start(async () => {
    const list = reatomLinkedList((value: number) => atom(value))
    const jsxList = reatomListMap(list, (n) => <span>{n}</span>)

    const container = <div>{jsxList}</div>
    mount(parent(), container)

    await wrap(sleep())
    expect(stripJsxCompilerProps(container.innerHTML)).toBe('')
    expect(isConnected(list)).toBe(true)
    expect(isConnected(jsxList)).toBe(true)

    const nodes = list.createMany([[1], [2], [3]])
    await wrap(sleep())
    expect(parent().innerText).toBe('123')
    expect(list.array()).toEqual(nodes)

    list.removeMany([nodes[0]!, nodes[2]!])
    await wrap(sleep())
    expect(parent().innerText).toBe('2')
    expect(list.array()).toEqual([nodes[1]])
  }))

test('positional fragment runs keep live bindings and retained input focus', () =>
  context.start(async () => {
    const value = atom('live', 'run.value')
    const rows = reatomLinkedList((id: number) => ({ id }), 'run.rows')
    const views = reatomListMap(
      rows,
      (row) => (
        <>
          <label>{row.id}</label>
          <input value={String(row.id)} />
          {value}
        </>
      ),
      'run.views',
    )
    const [a, b, c] = rows.createMany([[1], [2], [3]])
    const container = <div>{views}</div>
    const { unmount } = mount(parent(), container)
    await wrap(sleep())
    const inputs = container.querySelectorAll('input')
    inputs[1]!.focus()
    inputs[1]!.setSelectionRange(0, 1)
    rows.moveMany([b!, c!], null)
    await wrap(sleep())
    expect(
      [...container.querySelectorAll('label')].map((node) => node.textContent),
    ).toEqual(['2', '3', '1'])
    expect(document.activeElement).toBe(inputs[1])
    expect(inputs[1]!.selectionStart).toBe(0)
    rows.swap(a!, b!)
    rows.insertMany([{ id: 4 }, { id: 5 }], c!)
    await wrap(sleep())
    value.set('updated')
    await wrap(sleep())
    expect(
      [...container.querySelectorAll('label')].map((node) => node.textContent),
    ).toEqual(['1', '3', '4', '5', '2'])
    expect(container.textContent?.match(/updated/g)).toHaveLength(5)
    expect([...container.querySelectorAll('input')]).toContain(inputs[0])
    unmount()
  }))

test('missed versions reconcile live ranges and dispose only removed rows', () =>
  context.start(async () => {
    const value = atom('before', 'reconcile.value')
    const edits = atom(0, 'reconcile.edits')
    const mounted: string[] = [],
      removed: string[] = []
    const list = reatomLinkedList(
      (id: string) => (
        <>
          <label
            ref={() => {
              mounted.push(id)
              return () => {
                removed.push(id)
              }
            }}
          >
            {id}
          </label>
          <input value={id} on:input={() => edits.set((value) => value + 1)} />
          {value}
        </>
      ),
      'reconcile.rows',
    )
    const [a, b, c] = list.createMany([['a'], ['b'], ['c']])
    const container = <div>{list}</div>
    const { unmount } = mount(parent(), container)
    await wrap(sleep())
    const aInput = container.querySelector('input')!
    aInput.focus()
    aInput.setSelectionRange(0, 1)
    list.move(c!, null)
    list.remove(b!)
    list.create('d')
    await wrap(sleep())
    expect(
      [...container.querySelectorAll('label')].map((node) => node.textContent),
    ).toEqual(['c', 'a', 'd'])
    expect(mounted).toEqual(['a', 'b', 'c', 'd'])
    expect(removed).toEqual(['b'])
    expect(document.activeElement).toBe(aInput)
    expect(aInput.selectionEnd).toBe(1)
    aInput.dispatchEvent(new Event('input', { bubbles: true }))
    expect(edits()).toBe(1)
    value.set('after')
    await wrap(sleep())
    expect(container.textContent?.match(/after/g)).toHaveLength(3)
    list.remove(a!)
    await wrap(sleep())
    expect(removed).toEqual(['b', 'a'])
    list.clear()
    await wrap(sleep())
    expect(removed).toEqual(['b', 'a', 'c', 'd'])
    expect(isConnected(value)).toBe(false)
    unmount()
  }))

test('linked list replaced before any other change', () =>
  context.start(async () => {
    const list = reatomLinkedList(
      { initState: [<span>1</span>, <span>2</span>] },
      'replaced',
    )

    const container = <div>{list}</div>
    mount(parent(), container)
    await wrap(sleep())
    expect(stripJsxCompilerProps(container.innerHTML)).toBe(
      '<span>1</span><span>2</span>',
    )

    // A new state does not continue the rendered one: the rows are rebuilt.
    list.set(list.initiateFromState([<span>3</span>]))
    await wrap(sleep())
    expect(stripJsxCompilerProps(container.innerHTML)).toBe('<span>3</span>')

    list.set(list.initiateFromState([<span>4</span>, <span>5</span>]))
    await wrap(sleep())
    expect(stripJsxCompilerProps(container.innerHTML)).toBe(
      '<span>4</span><span>5</span>',
    )
  }))

test('a row shown again through a filter is the same live element', () =>
  context.start(async () => {
    const list = reatomLinkedList((label: string) => ({ label: atom(label) }))
    const isHidden = atom(false, 'isHidden')
    const visible = reatomListFilter(
      list,
      computed(() => {
        const hidden = isHidden()
        return (row: { label: Atom<string> }) => !hidden
      }, 'predicate'),
    )
    let clicks = 0
    const render = vi.fn((row: { label: Atom<string> }) => (
      <p on:click={() => clicks++}>{row.label}</p>
    ))
    const rows = reatomListMap(visible, render)
    const [a] = list.createMany([['a']])
    const host = parent()
    const element = <div>{rows}</div>
    mount(host, element)
    await wrap(sleep())
    const first = element.querySelector('p')!

    isHidden.set(true)
    await wrap(sleep())
    expect(element.querySelector('p')).toBe(null)
    // Hidden: suspended, so its listener is inert.
    first.dispatchEvent(new MouseEvent('click'))
    expect(clicks).toBe(0)
    // An update while hidden shows up once the row is shown again.
    a!.label.set('hidden')
    isHidden.set(false)
    await wrap(sleep())

    const shown = element.querySelector('p')!
    expect(shown).toBe(first)
    expect(render).toHaveBeenCalledTimes(1)
    expect(shown.textContent).toBe('hidden')
    a!.label.set('A!')
    await wrap(sleep())
    expect(shown.textContent).toBe('A!')
    shown.dispatchEvent(new MouseEvent('click'))
    expect(clicks).toBe(1)
    element.remove()
  }))

test('multiple same-tick mutations update DOM incrementally without batch()', () =>
  context.start(async () => {
    const list = reatomLinkedList((value: number) => <span>{value}</span>)
    const container = <div>{list}</div>
    const { unmount } = mount(parent(), container)
    await wrap(sleep())

    // Clear and populate in the same tick
    list.clear()
    const [a, b, c] = list.createMany([[1], [2], [3]])
    await wrap(sleep())
    expect(stripJsxCompilerProps(container.innerHTML)).toBe(
      '<span>1</span><span>2</span><span>3</span>',
    )

    // Chain remove, move, create, and swap in a single tick
    list.remove(b!)
    list.move(c!, null)
    const d = list.create(4)
    list.swap(a!, d)
    await wrap(sleep())

    expect(stripJsxCompilerProps(container.innerHTML)).toBe(
      '<span>3</span><span>4</span><span>1</span>',
    )
    expect([...container.children]).toEqual([c, d, a])

    unmount()
  }))

test('a list in a condition or a fragment stays live', () =>
  context.start(async () => {
    const list = reatomLinkedList((label: string) => ({ label }))
    const isOpen = atom(true, 'isOpen')
    const rows = reatomListMap(list, ({ label }) => <li>{label}</li>)
    const inCondition = (
      <ul>
        <li>head</li>
        {() => (isOpen() && list().size ? rows : 'nothing')}
        <li>foot</li>
      </ul>
    )
    const [a, b] = [list.create('a'), list.create('b')]
    const { unmount } = mount(parent(), inCondition)
    await wrap(sleep())
    expect(inCondition.textContent).toBe('headabfoot')
    const first = inCondition.children[1]

    const c = list.create('c')
    list.move(c, null)
    await wrap(sleep())
    expect(inCondition.textContent).toBe('headcabfoot')
    expect(inCondition.children[2]).toBe(first)

    isOpen.set(false)
    list.remove(b)
    await wrap(sleep())
    expect(inCondition.textContent).toBe('headnothingfoot')
    expect(isConnected(rows)).toBe(false)

    isOpen.set(true)
    await wrap(sleep())
    expect(inCondition.textContent).toBe('headcafoot')
    expect(inCondition.children[2]).toBe(first)

    list.clear()
    await wrap(sleep())
    expect(inCondition.textContent).toBe('headnothingfoot')
    list.create('d')
    await wrap(sleep())
    expect(inCondition.textContent).toBe('headdfoot')
    unmount()
    await wrap(sleep())
    expect(isConnected(rows)).toBe(false)

    const inFragment = (
      <ul>
        <>
          <li>head</li>
          {rows}
        </>
      </ul>
    )
    mount(parent(), inFragment)
    await wrap(sleep())
    list.createMany([['e'], ['f']])
    await wrap(sleep())
    expect(inFragment.textContent).toBe('headdef')
  }))

test('a fragment row that comes back has its nodes', () =>
  context.start(async () => {
    const list = reatomLinkedList((label: string) => ({ label: atom(label) }))
    const [a, b] = list.createMany([['a'], ['b']])
    const isFiltered = atom(false, 'isFiltered')
    const visible = reatomListFilter(
      list,
      computed(() => {
        const filtered = isFiltered()
        return (row) => !filtered || row === a
      }, 'predicate'),
    )
    const rows = reatomListMap(visible, ({ label }) => (
      <>
        <dt>{label}</dt>
        <dd>!</dd>
      </>
    ))
    const view = <dl>{rows}</dl>
    mount(parent(), view)
    await wrap(sleep())
    const [, , term] = view.children

    isFiltered.set(true)
    await wrap(sleep())
    expect(view.textContent).toBe('a!')
    expect(isConnected(b!.label)).toBe(false)

    isFiltered.set(false)
    await wrap(sleep())
    b!.label.set('B')
    await wrap(sleep())
    expect(view.textContent).toBe('a!B!')
    expect(view.children[2]).toBe(term)
  }))

test('a row with a control named "remove" is removed', () =>
  context.start(async () => {
    const list = reatomLinkedList((label: string) => ({ label }))
    const row = list.create('a')
    const rows = reatomListMap(list, ({ label }) => (
      <form>
        <input name="remove" />
        {label}
      </form>
    ))
    const view = <div>{rows}</div>
    mount(parent(), view)
    await wrap(sleep())
    list.remove(row)
    await wrap(sleep())
    expect(view.textContent).toBe('')
  }))

test('unmount removes a fragment root', () =>
  context.start(async () => {
    const list = reatomLinkedList((label: string) => ({ label }))
    list.create('a')
    const rows = reatomListMap(list, ({ label }) => <p>{label}</p>)
    const target = parent()
    const { unmount } = mount(target, <>{rows}</>)
    await wrap(sleep())
    expect(target.textContent).toBe('a')
    unmount()
    list.create('b')
    await wrap(sleep())
    expect(target.textContent).toBe('')
    expect(isConnected(rows)).toBe(false)
  }))
