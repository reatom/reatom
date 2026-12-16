// Render on demand: changing the canvas also invalidates the glass backdrop filters.
// Animation is opt-in; the default material does no continuous idle repainting.
const fragment = `
precision mediump float;
uniform vec2 resolution;
uniform float dark;
uniform float time;
// A curved sheet catches a narrow highlight, then falls off into its tint.
vec3 sheet(vec3 underneath, vec3 tint, float distance, float width) {
  float edge = smoothstep(-.004, .004, distance);
  float reflection = exp(-abs(distance) / width);
  vec3 body = mix(tint, underneath, .24);
  vec3 color = mix(underneath, body, edge);
  color += reflection * mix(.085, .22, dark) * mix(.3, 1., edge);
  return color + .095 * exp(-abs(distance) * 260.);
}

void main() {
  vec2 uv = gl_FragCoord.xy / resolution;
  float t = time * .09;
  float x = uv.x + .045 * sin(t);
  float y = uv.y + .035 * sin(t * .7);
  float slope = y - .52 * x;
  float wave = slope + .16 * sin(5.2 * x + 1.3 * y + .4 * sin(t));
  float across = smoothstep(.05, .95, x + .21 * y);
  vec3 ice = mix(vec3(.45,.74,1.), vec3(.035,.29,.45), dark);
  vec3 iris = mix(vec3(.68,.61,.98), vec3(.22,.15,.49), dark);
  vec3 sky = mix(vec3(.85,.91,1.), vec3(.025,.065,.16), dark);
  vec3 dusk = mix(vec3(1.,.79,.78), vec3(.52,.19,.42), dark);
  vec3 sea = mix(vec3(.49,.89,.92), vec3(.015,.38,.43), dark);

  vec3 color = mix(ice, iris, across);
  color = mix(color, sky, smoothstep(.15,.95,y));
  color = mix(color, iris, .48 * smoothstep(.55,1.,y) * across);
  color = sheet(color, mix(ice,dusk,across), .55 - wave - .36*x*x, .09);
  color = sheet(color, mix(sea,iris,smoothstep(.22,.96,x)), .39 - wave, .12);
  color = sheet(color, mix(ice,sky,across), .21 - slope + .18*sin(5.*x + y), .05);
  color = sheet(color, mix(iris,ice,across), .05 - wave + .22*cos(4.*x), .14);
  color = sheet(color, mix(sky,sea,across), -.22 - slope + .12*sin(6.*x), .06);
  // Keep the crest highlights from washing out in light mode.
  color = mix(color, 1. - .1 * exp((.9 - color) * 10.), step(.9, color));
  gl_FragColor = vec4(color, 1.);
}`

function mountBackground(canvas: HTMLCanvasElement) {
  const root = canvas.parentElement!
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  const transparency = matchMedia('(prefers-reduced-transparency: reduce)')
  const contrast = matchMedia(
    '(prefers-contrast: more), (forced-colors: active)',
  )
  const gl = canvas.getContext('webgl', {
    alpha: false,
    antialias: false,
    depth: false,
    stencil: false,
    powerPreference: 'low-power',
  })
  if (!gl) return
  let program: WebGLProgram | null = null
  let buffer: WebGLBuffer | null = null
  let resolutionUniform: WebGLUniformLocation | null = null
  let darkUniform: WebGLUniformLocation | null = null
  let timeUniform: WebGLUniformLocation | null = null
  let timer = 0
  let elapsed = 0
  let previous = 0
  let frame = 0
  let disposed = false

  function init() {
    const shaders: WebGLShader[] = []
    program = gl!.createProgram()
    if (!program) return false
    for (const [type, source] of [
      [
        gl!.VERTEX_SHADER,
        'attribute vec2 position; void main(){gl_Position=vec4(position,0.,1.);}',
      ],
      [gl!.FRAGMENT_SHADER, fragment],
    ] as const) {
      const shader = gl!.createShader(type)
      if (!shader) return false
      shaders.push(shader)
      gl!.shaderSource(shader, source)
      gl!.compileShader(shader)
      gl!.attachShader(program, shader)
    }
    gl!.linkProgram(program)
    for (const shader of shaders) gl!.deleteShader(shader)
    if (!gl!.getProgramParameter(program, gl!.LINK_STATUS)) return false
    gl!.useProgram(program)
    buffer = gl!.createBuffer()
    gl!.bindBuffer(gl!.ARRAY_BUFFER, buffer)
    gl!.bufferData(
      gl!.ARRAY_BUFFER,
      new Float32Array([-1, -1, 3, -1, -1, 3]),
      gl!.STATIC_DRAW,
    )
    const position = gl!.getAttribLocation(program, 'position')
    gl!.enableVertexAttribArray(position)
    gl!.vertexAttribPointer(position, 2, gl!.FLOAT, false, 0, 0)
    resolutionUniform = gl!.getUniformLocation(program, 'resolution')
    darkUniform = gl!.getUniformLocation(program, 'dark')
    timeUniform = gl!.getUniformLocation(program, 'time')
    return true
  }
  function stop() {
    clearTimeout(timer)
    cancelAnimationFrame(frame)
    previous = 0
  }
  function draw(now: number) {
    frame = 0
    if (disposed || gl!.isContextLost()) return
    const animate = root.dataset.glassAnimation === 'true' && !motion.matches
    if (animate && previous) elapsed += Math.min(now - previous, 200)
    previous = animate ? now : 0
    gl!.uniform1f(timeUniform, elapsed / 1000)
    gl!.uniform2f(resolutionUniform, canvas.width, canvas.height)
    gl!.uniform1f(darkUniform, root.dataset.themeMode === 'dark' ? 1 : 0)
    gl!.drawArrays(gl!.TRIANGLES, 0, 3)
    if (animate)
      timer = window.setTimeout(() => {
        frame = requestAnimationFrame(draw)
      }, 50)
  }
  function update() {
    stop()
    const active =
      root.dataset.themePack === 'glass' &&
      !document.hidden &&
      !transparency.matches &&
      !contrast.matches
    canvas.style.display =
      active && program && !gl!.isContextLost() ? 'block' : 'none'
    if (canvas.style.display === 'none') return
    // Ignore devicePixelRatio: CSS interpolation is desirable for this soft material.
    const width = root.clientWidth,
      height = root.clientHeight
    const scale = Math.min(
      1,
      960 / Math.max(width, height),
      Math.sqrt(400000 / Math.max(1, width * height)),
    )
    canvas.width = Math.max(1, Math.round(width * scale))
    canvas.height = Math.max(1, Math.round(height * scale))
    gl!.viewport(0, 0, canvas.width, canvas.height)
    frame = requestAnimationFrame(draw)
  }
  function lost(event: Event) {
    event.preventDefault()
    stop()
    canvas.style.display = 'none'
  }
  function restored() {
    if (init()) update()
  }
  if (!init()) {
    gl.deleteProgram(program)
    gl.deleteBuffer(buffer)
    return
  }
  const resize = new ResizeObserver(update)
  resize.observe(root)
  const theme = new MutationObserver(update)
  theme.observe(root, {
    attributes: true,
    attributeFilter: [
      'data-theme-pack',
      'data-theme-mode',
      'data-glass-animation',
    ],
  })
  document.addEventListener('visibilitychange', update)
  for (const query of [motion, transparency, contrast])
    query.addEventListener('change', update)
  canvas.addEventListener('webglcontextlost', lost)
  canvas.addEventListener('webglcontextrestored', restored)
  update()
  return () => {
    disposed = true
    stop()
    resize.disconnect()
    theme.disconnect()
    document.removeEventListener('visibilitychange', update)
    for (const query of [motion, transparency, contrast])
      query.removeEventListener('change', update)
    canvas.removeEventListener('webglcontextlost', lost)
    canvas.removeEventListener('webglcontextrestored', restored)
    gl.deleteBuffer(buffer)
    gl.deleteProgram(program)
  }
}

export const GlassBackground = () => (
  <canvas
    attr:aria-hidden="true"
    ref={mountBackground}
    css={`
      display: none;
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      z-index: -1;
      pointer-events: none;
    `}
  />
)
