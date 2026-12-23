// Two Vite dev servers on one port: the same app, two builds of `@reatom/vite`.
import { readFile, writeFile } from 'node:fs/promises'
import { createServer as createHttpServer } from 'node:http'
import react from '@vitejs/plugin-react'
import { reatom as after } from 'reatom-vite-after'
import { reatom as before } from 'reatom-vite-before'
import { createServer } from 'vite'

const root = import.meta.dirname
const routes = `${root}/src/routes.tsx`
const original = await readFile(routes, 'utf8')
const { dependencies } = JSON.parse(await readFile(`${root}/package.json`, 'utf8'))
const commit = (name) => dependencies[name].split('@').at(-1).slice(0, 8)

let version = 1
const edits = {
  child: (code) => code.replace(/Child route, version \d+/, `Child route, version ${++version}`),
  layout: (code) => code.replace(/Layout route[^<]*/, `Layout route, edit ${++version}`),
  break: (code) => `${code}\nconst = ;\n`,
  reset: () => original,
}

const http = createHttpServer(async (request, response) => {
  const [, side, edit] = request.url.split(/[/?]/)
  if (servers[side]) return servers[side].middlewares(request, response)
  if (side === 'edit' && request.method === 'POST' && edits[edit]) {
    await writeFile(routes, edits[edit](await readFile(routes, 'utf8')))
    return response.end('ok')
  }
  const page = await readFile(`${root}/compare.html`, 'utf8')
  response.setHeader('content-type', 'text/html; charset=utf-8')
  response.end(page.replace('BEFORE', commit('reatom-vite-before')).replace('AFTER', commit('reatom-vite-after')))
})

const start = (side, plugin) =>
  createServer({
    root,
    configFile: false,
    base: `/${side}/`,
    cacheDir: `${root}/node_modules/.vite-${side}`,
    plugins: [plugin(), react()],
    server: { middlewareMode: true, hmr: { server: http, path: 'hmr' }, allowedHosts: true },
  })

const servers = { before: await start('before', before), after: await start('after', after) }
const port = Number(process.env.PORT ?? 3000)
http.listen(port, () => console.log(`Open http://localhost:${port}/`))
