import { randomUUID } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { readdir, realpath } from 'node:fs/promises'
import { basename, dirname, join, resolve, sep } from 'node:path'

import { ApplicationMenu, BrowserWindow, Utils } from 'electrobun/main'

// The system webview has no File System Access API. This process shows the
// folder dialog and serves the chosen folders to its own window only: every
// request needs the secret cookie, and paths can't leave a chosen folder.

const views = join(dirname(process.execPath), '..', 'Resources', 'app', 'views')
const gallery = join(views, 'gallery')
const { identifier } = JSON.parse(
  readFileSync(join(views, '..', '..', 'version.json'), 'utf8'),
) as { identifier: string }

const rootsFile = join(Utils.paths.appData, identifier, 'folders.json')
const roots = new Map<string, string>(
  existsSync(rootsFile) ? JSON.parse(readFileSync(rootsFile, 'utf8')) : [],
)

function addRoot(path: string) {
  for (const [id, known] of roots) if (known === path) return id
  const id = randomUUID()
  roots.set(id, path)
  mkdirSync(dirname(rootsFile), { recursive: true })
  writeFileSync(rootsFile, JSON.stringify([...roots]))
  return id
}

async function resolvePath(url: URL) {
  const root = roots.get(url.searchParams.get('root') ?? '')
  if (root === undefined) return null
  const base = await realpath(root)
  const path = await realpath(
    resolve(base, `.${sep}${url.searchParams.get('path') ?? ''}`),
  )
  return path === base || path.startsWith(base + sep) ? path : null
}

async function pick() {
  // `GALLERY_FOLDER` skips the dialog in automated checks
  const [path] = process.env.GALLERY_FOLDER
    ? [process.env.GALLERY_FOLDER]
    : await Utils.openFileDialog({
        startingFolder: Utils.paths.pictures,
        canChooseFiles: false,
        canChooseDirectory: true,
        allowsMultipleSelection: false,
      })
  if (!path) return new Response(null, { status: 204 })
  return Response.json({ root: addRoot(path), name: basename(path) })
}

async function list(path: string) {
  const entries = await readdir(path, { withFileTypes: true })
  const result: Array<[name: string, directory: boolean]> = []
  for (const entry of entries) {
    if (entry.name.startsWith('.')) continue
    if (entry.isDirectory()) result.push([entry.name, true])
    else if (entry.isFile()) result.push([entry.name, false])
  }
  return Response.json(result)
}

function readFile(path: string) {
  const file = Bun.file(path)
  return new Response(file, {
    headers: { 'x-last-modified': String(file.lastModified) },
  })
}

async function readApp(pathname: string) {
  if (pathname === '/__bridge.js') {
    return new Response(Bun.file(join(views, 'bridge', 'index.js')))
  }
  const path = resolve(gallery, `.${pathname}`)
  if (path.startsWith(gallery + sep) && (await Bun.file(path).exists())) {
    return new Response(Bun.file(path))
  }
  const html = await Bun.file(join(gallery, 'index.html')).text()
  return new Response(
    html.replace('<head>', '<head><script src="/__bridge.js"></script>'),
    { headers: { 'content-type': 'text/html; charset=utf-8' } },
  )
}

// The origin owns IndexedDB, so the port must survive a restart.
let hash = 0
for (const char of identifier) hash = (hash * 31 + char.charCodeAt(0)) >>> 0
const port = 47_000 + (hash % 1000)
const cookie = `gallery${port}`
const secret = randomUUID()

const server = Bun.serve({
  hostname: '127.0.0.1',
  port,
  async fetch(request) {
    const url = new URL(request.url)
    if (url.host !== `127.0.0.1:${port}`) {
      return new Response(null, { status: 403 })
    }
    if (url.pathname === `/__open/${secret}`) {
      return new Response(null, {
        status: 302,
        headers: {
          location: '/',
          'set-cookie': `${cookie}=${secret}; Path=/; HttpOnly; SameSite=Strict`,
        },
      })
    }
    const cookies = (request.headers.get('cookie') ?? '').split('; ')
    if (!cookies.includes(`${cookie}=${secret}`)) {
      return new Response(null, { status: 403 })
    }

    let response: Response
    try {
      if (url.pathname === '/__fs/pick' && request.method === 'POST') {
        response = await pick()
      } else if (url.pathname.startsWith('/__fs/')) {
        const path = await resolvePath(url)
        response =
          path === null
            ? new Response(null, { status: 404 })
            : url.pathname === '/__fs/list'
              ? await list(path)
              : readFile(path)
      } else {
        response = await readApp(decodeURIComponent(url.pathname))
      }
    } catch (error) {
      const { code } = error as { code?: string }
      if (code !== 'ENOENT') console.error(error)
      response = new Response(null, { status: code === 'ENOENT' ? 404 : 500 })
    }
    response.headers.set('cross-origin-opener-policy', 'same-origin')
    response.headers.set('cross-origin-embedder-policy', 'require-corp')
    return response
  },
})

// Copy, paste and quit shortcuts need the menu on macOS
ApplicationMenu.setApplicationMenu([
  { submenu: [{ role: 'hide' }, { role: 'quit' }] },
  {
    label: 'Edit',
    submenu: [{ role: 'cut' }, { role: 'copy' }, { role: 'paste' }],
  },
])

const url = `${server.url.origin}/__open/${secret}`
if (process.env.GALLERY_FOLDER) console.log(`gallery url: ${url}`)

new BrowserWindow({
  title: 'Gallery',
  url,
  frame: { width: 1280, height: 860, x: 80, y: 60 },
})
