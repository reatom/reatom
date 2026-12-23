import { mount } from '@reatom/jsx'

import { App } from './App'
import { createAudio } from './audio'
import { levels } from './levels'
import { reatomApp } from './model'
import type { View } from './ui/Stage'
import './style.css'

const app = reatomApp(levels)
const audio = createAudio()
const hook: { app: typeof app; view?: View } = { app }

const { unmount } = mount(
  document.getElementById('app')!,
  <App
    app={app}
    audio={audio}
    levels={levels}
    onView={(view) => {
      hook.view = view
    }}
  />,
)

if (import.meta.env.MODE !== 'production')
  Object.assign(globalThis, { __drizzle: hook })

if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    unmount()
    audio.dispose()
  })
  import.meta.hot.accept()
}
