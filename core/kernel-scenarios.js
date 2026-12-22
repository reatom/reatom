// The scenarios of packages/core/bench/bench_aot.ts from #1426, in steps of one.
let sink = 0
const listen = (value) => {
  sink += value
}

export const kernelScenarios = [
  {
    name: 'Read an atom',
    time({ atom }) {
      const entry = atom(1, 'entry')
      return (n) => {
        for (let i = 0; i < n; i++) sink += entry()
      }
    },
  },
  {
    name: 'Read an atom with an object',
    time({ atom }) {
      const entry = atom({ value: 1 }, 'entry')
      return (n) => {
        for (let i = 0; i < n; i++) sink += entry().value
      }
    },
  },
  {
    name: 'Read a computed without subscribers',
    time({ atom, computed }) {
      const entry = atom(1, 'entry')
      const double = computed(() => entry() * 2, 'double')
      const sum = computed(() => double() + entry(), 'sum')
      return (n) => {
        for (let i = 0; i < n; i++) sink += sum()
      }
    },
  },
  {
    name: 'Update a diamond of 8 computeds',
    time({ atom, computed, notify }) {
      const entry = atom(0, 'entry')
      const a = computed(() => entry(), 'a')
      const b = computed(() => a() + 1, 'b')
      const c = computed(() => a() + 1, 'c')
      const d = computed(() => b() + c(), 'd')
      const e = computed(() => d() + 1, 'e')
      const f = computed(() => d() + e(), 'f')
      const g = computed(() => d() + e(), 'g')
      computed(() => f() + g(), 'h').subscribe(listen)
      let value = 0
      return (n) => {
        for (let i = 0; i < n; i++) {
          entry.set(++value)
          notify()
        }
      }
    },
  },
  {
    name: 'Update 100 computeds of one atom',
    time({ atom, computed, notify }) {
      const entry = atom(0, 'entry')
      for (let i = 0; i < 100; i++) {
        computed(() => entry() + i, `fan${i}`).subscribe(listen)
      }
      let value = 0
      return (n) => {
        for (let i = 0; i < n; i++) {
          entry.set(++value)
          notify()
        }
      }
    },
  },
  {
    name: 'Create, subscribe, unsubscribe',
    time({ atom, computed, notify }) {
      return (n) => {
        for (let i = 0; i < n; i++) {
          const entry = atom(i, 'entry')
          computed(() => entry() * 2, 'double').subscribe(listen)()
          notify()
        }
      }
    },
  },
]
