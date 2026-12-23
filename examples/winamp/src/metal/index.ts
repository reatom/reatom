import { effect } from '@reatom/core'

import { getEqualizerGains, preamp } from '../equalizer'
import { duration, isPlaying, position, volume } from '../model'
import { playerWindow } from '../windowControls'
import fragment from './chrome.frag?raw'
import { bindControls } from './controls'
import surface from './surface.frag?raw'

const vertex = `#version 300 es
out vec2 uv;
void main() {
  vec2 p = vec2(gl_VertexID == 1 ? 2.0 : 0.0, gl_VertexID == 2 ? 2.0 : 0.0);
  uv = vec2(p.x, 1.0 - p.y);
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`

const artwork = import.meta.glob<string>('../skin/*.{webp,svg}', {
  eager: true,
  import: 'default',
  query: '?url',
})

// The display cutout holds the volume groove and the lettering mask.
const tiles: [string, number, number][] = [
  ['header', 0, 0],
  ['titlebar', 0, 1500],
  ['left', 0, 96],
  ['right', 1214, 96],
  ['controls', 0, 754],
  ['eq-left', 0, 1080],
  ['eq-right', 1236, 1080],
  ['playlist', 0, 1310],
  ['edge', 0, 1356],
  ['menu', 1144, 1356],
  ['footer', 0, 1464],
  ['groove', 300, 200],
]

// Keep the accessible labels and the lettering stamped into the metal in sync.
function labelMask(player: HTMLElement) {
  const mask = document.createElement('canvas')
  mask.width = 11 * 96
  // Three rows of 96 × 64 cells per layout. Switching to PiP needs no upload.
  mask.height = 6 * 64
  const ctx = mask.getContext('2d')!
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  for (const compact of [false, true]) {
    const y = compact ? 225 : 33
    ctx.font = compact ? 'bold 32px Arial' : 'bold 19px "Arial Narrow", Arial'
    player.querySelectorAll<HTMLElement>('.fader span').forEach((label, i) => {
      const text = compact ? label.dataset.compact : label.textContent
      ctx.fillText(text ?? '', i * 96 + 48, y, compact ? 84 : 74)
    })
    ctx.font = compact ? 'bold 28px Arial' : 'bold 18px Arial'
    player.querySelectorAll('.eq-options > *').forEach((button, i) => {
      const x = i * 96 + 48 - (i === 0 ? (compact ? 10 : 7) : 0)
      ctx.fillText(
        button.firstChild?.textContent ?? '',
        x,
        y + 64,
        compact ? 78 : 52,
      )
    })
    ctx.font = compact ? 'bold 27px Arial' : 'bold 22px Arial'
    player.querySelectorAll('.playlist-actions button').forEach((button, i) => {
      ctx.fillText(button.textContent ?? '', i * 96 + 48, y + 128, 74)
    })
  }
  return mask
}

async function loadTile([name, x, y]: (typeof tiles)[number]) {
  const image = new Image()
  const ext = name === 'titlebar' ? 'svg' : 'webp'
  image.src = artwork[`../skin/${name}.${ext}`]
  await image.decode()
  return { image, x, y }
}

function createRenderer(
  gl: WebGL2RenderingContext,
  images: Awaited<ReturnType<typeof loadTile>>[],
  labels: HTMLCanvasElement,
) {
  const programs: WebGLProgram[] = []
  const textures: WebGLTexture[] = []
  const framebuffer = gl.createFramebuffer()!

  function dispose() {
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    gl.useProgram(null)
    gl.deleteFramebuffer(framebuffer)
    for (const program of programs) gl.deleteProgram(program)
    for (const texture of textures) gl.deleteTexture(texture)
  }

  function compile(fragment: string) {
    const program = gl.createProgram()!
    programs.push(program)
    for (const [type, source] of [
      [gl.VERTEX_SHADER, vertex],
      [gl.FRAGMENT_SHADER, fragment],
    ] as const) {
      const shader = gl.createShader(type)!
      gl.shaderSource(shader, source)
      gl.compileShader(shader)
      gl.attachShader(program, shader)
      gl.deleteShader(shader)
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        throw new Error(
          gl.getShaderInfoLog(shader) ?? 'Shader compilation failed',
        )
      }
    }
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      throw new Error(gl.getProgramInfoLog(program) ?? 'Shader linking failed')
    }
    return program
  }

  function allocate(unit: number, format: number, height: number, levels = 1) {
    const texture = gl.createTexture()!
    textures.push(texture)
    gl.activeTexture(gl.TEXTURE0 + unit)
    gl.bindTexture(gl.TEXTURE_2D, texture)
    gl.texStorage2D(gl.TEXTURE_2D, levels, format, 1280, height)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, levels - 1)
    gl.texParameteri(
      gl.TEXTURE_2D,
      gl.TEXTURE_MIN_FILTER,
      levels > 1 ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR,
    )
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    return texture
  }

  try {
    const geometry = compile(surface)
    const lighting = compile(fragment)
    allocate(0, gl.RGBA8, 1540)
    for (const { image, x, y } of images) {
      gl.texSubImage2D(gl.TEXTURE_2D, 0, x, y, gl.RGBA, gl.UNSIGNED_BYTE, image)
    }
    gl.texSubImage2D(
      gl.TEXTURE_2D,
      0,
      80,
      288,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      labels,
    )

    // One texel per design pixel, including space for the taller mobile playlist.
    gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer)
    const paint = allocate(1, gl.RGBA8, 1704)
    const depth = allocate(2, gl.RG8, 1704, 4)
    gl.framebufferTexture2D(
      gl.FRAMEBUFFER,
      gl.COLOR_ATTACHMENT0,
      gl.TEXTURE_2D,
      paint,
      0,
    )
    gl.framebufferTexture2D(
      gl.FRAMEBUFFER,
      gl.COLOR_ATTACHMENT1,
      gl.TEXTURE_2D,
      depth,
      0,
    )
    gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1])
    if (
      gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE ||
      gl.getError() !== gl.NO_ERROR
    )
      throw new Error('Surface buffers unavailable')
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)

    const sliders = gl.getUniformLocation(geometry, 'sliders')
    const levels = gl.getUniformLocation(geometry, 'levels[0]')
    const control = gl.getUniformLocation(geometry, 'pressed')
    const pressure = gl.getUniformLocation(geometry, 'pressure')
    const latch = gl.getUniformLocation(geometry, 'playing')
    const size = gl.getUniformLocation(geometry, 'height')
    gl.useProgram(lighting)
    gl.uniform1i(gl.getUniformLocation(lighting, 'paint'), 1)
    gl.uniform1i(gl.getUniformLocation(lighting, 'elevation'), 2)
    const light = gl.getUniformLocation(lighting, 'light')
    const glint = gl.getUniformLocation(lighting, 'flash')
    const height = gl.getUniformLocation(lighting, 'height')
    return {
      dispose,
      buildSurface(
        ySize: number,
        pressed: Float32Array,
        travel: number,
        state: Float32Array,
      ) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer)
        gl.viewport(0, 0, 1280, ySize)
        gl.useProgram(geometry)
        gl.uniform1f(size, ySize)
        gl.uniform1f(pressure, travel)
        gl.uniform1f(latch, state[13])
        gl.uniform2fv(control, pressed)
        gl.uniform2f(sliders, state[0], state[1])
        gl.uniform1fv(levels, state, 2, 11)
        gl.drawArrays(gl.TRIANGLES, 0, 3)
        gl.bindFramebuffer(gl.FRAMEBUFFER, null)
        gl.activeTexture(gl.TEXTURE2)
        gl.generateMipmap(gl.TEXTURE_2D)
      },
      draw(ySize: number, pointer: Float32Array, flash: number) {
        gl.useProgram(lighting)
        gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight)
        gl.uniform1f(height, ySize)
        gl.uniform4fv(light, pointer)
        gl.uniform1f(glint, flash)
        gl.drawArrays(gl.TRIANGLES, 0, 3)
      },
    }
  } catch (error) {
    dispose()
    throw error
  }
}

export function bindMetal(canvas: HTMLCanvasElement) {
  const player = canvas.parentElement!
  const gl = canvas.getContext('webgl2', {
    antialias: false,
    depth: false,
    premultipliedAlpha: false,
    powerPreference: 'low-power',
  })
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  if (!gl) return bindControls(player, motion)
  const events = new AbortController()
  const options = { signal: events.signal }
  const state = new Float32Array(14)
  let needsSurface = true
  let renderer: ReturnType<typeof createRenderer> | undefined
  let frame = 0
  let needsResize = true
  let view = window
  const pointer = new Float32Array(4)
  const pressed = new Float32Array([-1, -1])
  let pendingDwell = 0
  let recoil = 0
  let releaseAfter = 0
  let intensity = 0
  let pressure = 0
  let flash = 0
  let lastTime = 0

  function requestDraw() {
    if (!renderer) return
    const current = canvas.ownerDocument.defaultView ?? window
    if (frame && view === current) return
    if (frame) view.cancelAnimationFrame(frame)
    view = current
    frame = view.requestAnimationFrame(draw)
  }

  function draw(now: number) {
    frame = 0
    if (!renderer || gl?.isContextLost()) return
    // Measure after the parent observer has applied the player's scale.
    if (needsResize) {
      const rect = canvas.getBoundingClientRect()
      if (!rect.width) return
      // Downsample fine lettering and grooves in small pop-out windows.
      const scale = Math.min(
        1.5,
        Math.max(0.75, (rect.width / 1280) * view.devicePixelRatio),
      )
      const width = Math.round(1280 * scale)
      const height = Math.round(canvas.offsetHeight * scale)
      if (canvas.width !== width) canvas.width = width
      if (canvas.height !== height) canvas.height = height
      needsResize = false
    }
    const dt = Math.max(1, Math.min(64, now - lastTime))
    lastTime = now
    // Ease the light and the mechanical travel, never the cursor coordinates.
    function ease(value: number, target: number, time = 48) {
      const gap = (value - target) * Math.exp(-dt / time)
      return Math.abs(gap) < 0.002 ? target : target + gap
    }
    pointer[2] = ease(pointer[2], intensity)
    // A quick tap can start and end between frames. Count its dwell from
    // the first rendered frame so even a busy GPU shows the full stroke.
    if (pendingDwell) {
      releaseAfter = now + pendingDwell
      pendingDwell = 0
    }
    const holding = now < releaseAfter
    const travel = holding ? 1 : pressure
    if (needsSurface || pointer[3] !== travel) {
      pointer[3] = holding ? 1 : ease(pointer[3], travel, recoil)
      renderer.buildSurface(canvas.offsetHeight, pressed, pointer[3], state)
      needsSurface = false
    }
    renderer.draw(canvas.offsetHeight, pointer, flash)
    if (!player.hasAttribute('data-metal')) player.dataset.metal = ''
    flash *= Math.exp(-dt / 110)
    if (
      holding ||
      pointer[2] !== intensity ||
      pointer[3] !== travel ||
      flash > 0.005
    )
      requestDraw()
  }

  function resize() {
    needsResize = true
    needsSurface = true
    requestDraw()
  }

  function point(event: PointerEvent) {
    if (motion.matches) return
    const rect = canvas.getBoundingClientRect()
    if (!rect.width || !rect.height) return
    pointer[0] = ((event.clientX - rect.left) * 1280) / rect.width
    pointer[1] =
      ((event.clientY - rect.top) * canvas.offsetHeight) / rect.height
    intensity = 1
    requestDraw()
  }

  function leave() {
    intensity = 0
    requestDraw()
  }

  const unbindControls = bindControls(player, motion, {
    down(key, range, dwell, returnTime) {
      pressed.set([key, range])
      pendingDwell = dwell
      recoil = returnTime
      pressure = 1
      releaseAfter = 0
      needsSurface = true
      flash = 1
      requestDraw()
    },
    up() {
      pressure = 0
      requestDraw()
    },
    cancel() {
      pendingDwell = releaseAfter = pressure = flash = intensity = 0
      pointer[2] = pointer[3] = 0
      needsSurface = true
      requestDraw()
    },
  })

  let observer: ResizeObserver
  const syncWindow = effect(() => {
    const current = playerWindow().document.defaultView!
    releaseAfter = 0
    observer?.disconnect()
    observer = new current.ResizeObserver(resize)
    observer.observe(player.parentElement!)
    observer.observe(canvas)
    resize()
  }, 'metal.window')
  player.addEventListener('pointermove', point, options)
  player.addEventListener('pointerdown', point, options)
  player.addEventListener('pointerup', point, options)
  player.addEventListener('pointerleave', leave, options)

  const sync = effect(() => {
    state.set([
      duration() ? position() / duration() : 0,
      volume(),
      preamp(),
      ...getEqualizerGains(),
      Number(isPlaying()),
    ])
    needsSurface = true
    requestDraw()
  }, 'metal.controls')

  function start() {
    Promise.all(tiles.map(loadTile))
      .then((images) => {
        if (events.signal.aborted || renderer || !gl || gl.isContextLost())
          return
        renderer = createRenderer(gl, images, labelMask(player))
        resize()
      })
      .catch((error) => console.warn('Using static Winamp skin', error))
  }

  function stop() {
    delete player.dataset.metal
    view.cancelAnimationFrame(frame)
    frame = 0
    renderer?.dispose()
    renderer = undefined
  }

  canvas.addEventListener(
    'webglcontextlost',
    (event) => {
      event.preventDefault()
      stop()
    },
    options,
  )
  canvas.addEventListener('webglcontextrestored', start, options)
  start()
  return () => {
    unbindControls()
    events.abort()
    syncWindow.unsubscribe()
    observer.disconnect()
    sync.unsubscribe()
    stop()
  }
}
