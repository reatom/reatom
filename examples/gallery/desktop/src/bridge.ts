// File System Access API for the desktop window, backed by `main.ts`. It has
// only what the gallery reads: `values`, `getDirectoryHandle` and `getFile`.

type HandleData = { root: string; name: string; path: string }

async function request(method: string, { root, path }: HandleData) {
  const response = await fetch(
    `/__fs/${method}?${new URLSearchParams({ root, path })}`,
  )
  if (!response.ok) {
    throw new DOMException(
      `Can't read "${path}"`,
      response.status === 404 ? 'NotFoundError' : 'NotReadableError',
    )
  }
  return response
}

// Handles have only cloneable fields: the gallery keeps the selected one in
// IndexedDB, and `reviveDirectoryHandle` restores its methods.
class DesktopHandle {
  constructor(
    readonly root: string,
    readonly name: string,
    readonly path: string,
  ) {}

  protected child(name: string) {
    return this.path ? `${this.path}/${name}` : name
  }
}

class DesktopFileHandle extends DesktopHandle {
  readonly kind = 'file'

  async getFile() {
    const response = await request('file', this)
    const blob = await response.blob()
    return new File([blob], this.name, {
      type: blob.type,
      lastModified: Number(response.headers.get('x-last-modified')),
    })
  }
}

class DesktopDirectoryHandle extends DesktopHandle {
  readonly kind = 'directory'

  async *values() {
    const response = await request('list', this)
    const entries = (await response.json()) as Array<[string, boolean]>
    for (const [name, directory] of entries) {
      yield new (directory ? DesktopDirectoryHandle : DesktopFileHandle)(
        this.root,
        name,
        this.child(name),
      )
    }
  }

  async getDirectoryHandle(name: string) {
    const handle = new DesktopDirectoryHandle(this.root, name, this.child(name))
    await request('list', handle)
    return handle
  }
}

Object.assign(globalThis, {
  async showDirectoryPicker() {
    const response = await fetch('/__fs/pick', { method: 'POST' })
    if (response.status === 204) {
      throw new DOMException('The dialog was closed', 'AbortError')
    }
    if (!response.ok) throw new Error("Can't open the folder dialog")
    const { root, name } = (await response.json()) as HandleData
    return new DesktopDirectoryHandle(root, name, '')
  },
  reviveDirectoryHandle({ root, name, path }: HandleData) {
    return new DesktopDirectoryHandle(root, name, path)
  },
})
