import { reatomRoute } from '@reatom/core'
import { Note } from './Note'

// Edit any text here and save: both sides get the same hot update.
export const layoutRoute = reatomRoute(
  {
    layout: true,
    render: ({ outlet }) => (
      <main>
        <h1>Layout route</h1>
        {outlet()}
      </main>
    ),
  },
  'layoutRoute',
)

export const notesRoute = layoutRoute.reatomRoute(
  {
    path: ':side/notes',
    render: () => (
      <section key="notes">
        <h2>Child route, version 1</h2>
        <Note />
      </section>
    ),
  },
  'notesRoute',
)
