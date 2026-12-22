// A static file server without dependencies, for the online sandbox and local use.
import { createReadStream } from 'node:fs'
import { stat } from 'node:fs/promises'
import { createServer } from 'node:http'
import { extname, join, normalize } from 'node:path'

const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.wasm': 'application/wasm',
  '.ttf': 'font/ttf',
}
const port = Number(process.env.PORT ?? 4780)

createServer(async (request, response) => {
  const path = normalize(decodeURIComponent(new URL(request.url, 'http://localhost').pathname))
  const file = join(import.meta.dirname, path.endsWith('/') ? `${path}index.html` : path)
  const found = await stat(file).catch(() => null)
  if (!found?.isFile() || path.includes('/.')) {
    response.writeHead(404).end('Not found')
    return
  }
  response.writeHead(200, {
    'content-type': types[extname(file)] ?? 'application/octet-stream',
    'content-length': found.size,
    'cache-control': 'no-cache',
  })
  createReadStream(file).pipe(response)
}).listen(port, () => console.log(`http://localhost:${port}`))
