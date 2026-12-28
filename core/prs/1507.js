import { compareD157 } from '../embedded.js'
import { tick } from '../revisit.js'
import { element } from '../demo.js'

const items = ['Buy milk', 'Return library books']

// The default memory fallback stores objects without serializing them.
// Use the same Web Storage adapter with a string store if the browser blocks storage.
function storageFor({ withLocalStorage, reatomPersistWebStorage }, key) {
  try {
    localStorage.setItem(key, '[]')
    localStorage.removeItem(key)
    return { storage: localStorage, persist: withLocalStorage, label: 'Local storage' }
  } catch {
    const data = new Map()
    const storage = {
      getItem: (key) => data.get(key) ?? null,
      setItem: (key, value) => data.set(key, value),
      removeItem: (key) => data.delete(key),
    }
    return { storage, persist: reatomPersistWebStorage('todos', storage), label: 'Memory fallback' }
  }
}

function save(core) {
  const { action, atom, notify } = core
  const key = 'reatom-preview-1507-' + crypto.randomUUID()
  const { storage, persist, label } = storageFor(core, key)
  try {
    // Removing a live item must not trigger another save of the snapshot.
    const live = atom([], 'todos')
    const calls = []
    live.set(items.map((_, index) => {
      const id = index + 1
      return {
        id,
        remove: action(() => {
          calls.push(id)
          live.set((list) => list.filter((item) => item.id !== id))
        }, `todo#${id}.remove`),
      }
    }))
    const snapshot = atom([], 'savedTodos').extend(persist(key))
    snapshot.set(live())
    notify()
    const json = JSON.stringify(JSON.parse(storage.getItem(key))?.data)
    const remaining = live().map((item) => item.id)
    const ok = !calls.length && remaining.length === items.length && json === '[{"id":1},{"id":2}]'
    return { remaining, calls, json, label, ok }
  } finally {
    persist.storageAtom().clear({ key })
  }
}

export default {
  title: 'Does saving a todo list remove its items?',
  summary: 'Press Save. Each todo has an ID and a remove action. Saving should keep both items and write only their IDs.',
  artifact: 'https://github.com/reatom/reatom/pull/1507/artifacts/1',
  builds: compareD157(
    'fix/action-json',
    'ede461b16e116fee62cbb224516c2a62e64320eb',
    'e6aa62cb0329de1f31e3d201b13d9ee1e3c687cecb4565fa8dff45d1f607c0c4',
  ),
  demoHeight: '16rem',
  demoOrder: ['Save'],
  demo(core, _, root) {
    const status = element('div', { className: 'banner busy' }, '2 todos · 0 removed')
    const list = element('div', { className: 'card' })
    const label = element('small', {}, 'Saved data')
    const data = element('code', {}, 'Not saved yet')
    root.replaceChildren(status, list, element('div', { className: 'card' }, label, data))
    function draw(remaining) {
      list.replaceChildren(...items.map((title, i) => {
        const kept = remaining.includes(i + 1)
        return element('div', { className: kept ? '' : 'problem' },
          element(kept ? 'span' : 'del', {}, `${i + 1}. ${title}`),
          kept ? '' : ' · Removed')
      }))
    }
    draw([1, 2])
    return {
      steps: {
        Save() {
          const result = save(core)
          draw(result.remaining)
          status.className = result.ok ? 'banner' : 'banner failed'
          status.textContent = `${result.remaining.length} left · ${items.length - result.remaining.length} removed`
          label.textContent = result.label + ' · saved data'
          data.textContent = result.json ?? 'No record'
        },
      },
      stop() {},
    }
  },
  scenarios: [
    {
      name: 'Save two todos with local storage',
      check(core) {
        const { calls, json, ok, label } = save(core)
        return {
          value: `${calls.length} remove calls`,
          text: json === '[{"id":1},{"id":2}]' ? label + ' · expected 0' : 'wrong saved data',
          ok,
        }
      },
    },
    {
      name: 'Write an async action to JSON',
      check({ action, withAsync }) {
        let started = 0
        const save = action(async () => { started++ }, 'save').extend(withAsync())
        const json = JSON.stringify({ save }, null, 1)
        return { value: `${started} started · ${json}`, ok: started === 0 && json === '{}' }
      },
    },
    {
      name: 'Write form.submit to JSON',
      async check({ reatomForm }) {
        let sent = 0
        const form = reatomForm({ title: 'a' }, { onSubmit: () => { sent++ } })
        const json = JSON.stringify({ submit: form.submit })
        await tick()
        return { value: `${sent} submit ${sent === 1 ? 'call' : 'calls'}`, ok: sent === 0 && json === '{}' }
      },
    },
    {
      name: 'An action reads its argument',
      check({ action }) {
        const rename = action((title) => title.trim(), 'rename')
        try {
          const value = JSON.stringify({ title: 'a', rename }, null, 1)
          return { value, ok: value === JSON.stringify({ title: 'a' }, null, 1) }
        } catch (error) {
          return { value: error.name, ok: false }
        }
      },
    },
    {
      name: 'An atom owns an action',
      check({ atom, action }) {
        let calls = 0
        const title = atom('milk', 'title')
        title.remove = action(() => { calls++ }, 'remove')
        const value = JSON.stringify(title)
        return { value, ok: !calls && value === '"milk"', text: `${calls} calls` }
      },
    },
    {
      name: 'An action has its own toJSON',
      check({ action }) {
        let calls = 0
        const save = action(() => { calls++ }, 'save')
        save.toJSON = () => 'save'
        const value = JSON.stringify({ save }, null, 1)
        return { value, ok: !calls && value === JSON.stringify({ save: 'save' }, null, 1), text: `${calls} calls` }
      },
    },
    {
      name: 'Write an atom to JSON',
      check({ atom }) {
        const value = JSON.stringify(atom(42))
        return { value, ok: value === '42' }
      },
    },
    {
      name: 'Write an array with one action',
      check({ action }) {
        let calls = 0
        const value = JSON.stringify([action(() => ++calls)])
        return { value, ok: !calls && value === '[null]', text: calls + (calls === 1 ? ' call' : ' calls') }
      },
    },
    ...['withToJson on an action', 'An action as a form field value'].map((name, form) => ({
      name, group: { area: 'Known limits of #1507', expanded: true },
      check({ action, withToJson, reatomForm }) {
        let calls = 0
        const save = action(() => ++calls)
        JSON.stringify(form ? reatomForm({ save }) : save.extend(withToJson((value) => value)))
        return { value: calls + (calls === 1 ? ' call' : ' calls'), ok: !calls }
      },
    })),
  ],
  notes: [
    'Each Save starts with two todos. Their remove actions change the live list. The saved data comes from a separate snapshot. Both builds can store the same IDs even when the live list changes.',
    'Each run gives withLocalStorage a unique key and clears it after reading the record. If the browser blocks storage, the same Web Storage adapter writes JSON to memory.',
    'The async action and the form only count calls. They send no requests.',
  ],
}
