import { longEdge, type Size } from './decodePolicy'
import { ADJUSTMENTS, type Edits } from './edits'
import { editedSize, frameSize, sourcePoint } from './geometry'

const VERTEX = `#version 300 es
void main() {
  // One triangle that covers the canvas.
  gl_Position = vec4(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1., 0., 1.);
}`

// Each tone curve maps 0 to 0 and 1 to 1 and never turns back, so no amount
// can invert tones or grey out clipped whites.
const FRAGMENT = `#version 300 es
precision highp float;
uniform sampler2D photo;
uniform vec2 size;
uniform float exposure, contrast, highlights, shadows, temperature, saturation;
uniform bool opaque, transformPhoto;
uniform mat3 toSource;
out vec4 color;

const vec3 LUMA = vec3(.2126, .7152, .0722);

vec3 toLinear(vec3 c) {
  return mix(c / 12.92, pow((c + .055) / 1.055, vec3(2.4)), step(.04045, c));
}
vec3 toSrgb(vec3 c) {
  return mix(c * 12.92, 1.055 * pow(c, vec3(1. / 2.4)) - .055, step(.0031308, c));
}

vec3 adjust(vec3 c) {
  vec3 light = toLinear(c);
  vec3 white = vec3(exp2(temperature * .5), 1., exp2(-temperature * .5));
  light *= white / dot(white, LUMA);
  float gain = exp2(exposure * 2.);
  light = gain > 1. ? gain * light / (1. + (gain - 1.) * light) : gain * light;
  c = toSrgb(clamp(light, 0., 1.));

  float y = dot(c, LUMA), dark = 1. - y;
  float tone = y
    + (shadows > 0. ? 2. : .9) * shadows * y * dark * dark * dark
    + (highlights < 0. ? 2. : .9) * highlights * y * y * y * dark;
  c *= tone / max(y, 1e-4);

  c = clamp(c, 0., 1.);
  c += .9 * contrast * c * (1. - c) * (2. * c - 1.);
  c = mix(vec3(dot(c, LUMA)), c, 1. + saturation);
  return clamp(c, 0., 1.);
}

void main() {
  vec2 uv = vec2(gl_FragCoord.x, size.y - gl_FragCoord.y) / size;
  if (transformPhoto) {
    uv = (toSource * vec3(uv, 1.)).xy;
    if (any(lessThan(uv, vec2(0.))) || any(greaterThan(uv, vec2(1.)))) {
      color = opaque ? vec4(1.) : vec4(0.);
      return;
    }
  }
  vec4 source = texture(photo, uv);
  vec3 c = source.a > 0. ? source.rgb / source.a : vec3(0.);
  if (exposure != 0. || contrast != 0. || highlights != 0. ||
      shadows != 0. || temperature != 0. || saturation != 0.) c = adjust(c);
  color = opaque ? vec4(mix(vec3(1.), c, source.a), 1.) : vec4(c * source.a, source.a);
}`

type DrawOptions = {
  opaque?: boolean
  wholeFrame?: boolean
  /** Original dimensions for a scaled export, before rounding the decode size. */
  sourceSize?: Size
  maxLongEdge?: number
}

export type EditRenderer = ReturnType<typeof createEditRenderer>

let supported: boolean | undefined
export function supportsEditing() {
  if (supported !== undefined || typeof OffscreenCanvas === 'undefined')
    return supported ?? false
  const probe = new OffscreenCanvas(1, 1).getContext('webgl2')
  probe?.getExtension('WEBGL_lose_context')?.loseContext()
  return (supported = !!probe)
}

/**
 * Draws a photo with its edits. The photo stays on the GPU between draws, so
 * moving a slider costs one draw and no upload.
 */
export function createEditRenderer() {
  const canvas = new OffscreenCanvas(1, 1)
  const gl = canvas.getContext('webgl2', { antialias: false, depth: false })
  if (!gl) throw new Error('Editing needs WebGL 2')

  const program = gl.createProgram()
  for (const [type, source] of [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, FRAGMENT],
  ] as const) {
    const shader = gl.createShader(type)!
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    gl.attachShader(program, shader)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS) && !gl.isContextLost())
    throw new Error(`Edit shader failed: ${gl.getProgramInfoLog(program)}`)
  gl.useProgram(program)
  const uniform = (name: string) => gl.getUniformLocation(program, name)

  const texture = gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D, texture)
  for (const [name, value] of [
    [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
    [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
    [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
    [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
  ] as const)
    gl.texParameteri(gl.TEXTURE_2D, name, value)

  const maxSize: number = gl.getParameter(gl.MAX_TEXTURE_SIZE)
  let source = { width: 1, height: 1 }

  return {
    canvas,
    /** Takes the pixels over: the bitmap is closed. */
    load(bitmap: ImageBitmap) {
      const { width, height } = bitmap
      if (Math.max(width, height) > maxSize) {
        bitmap.close()
        throw new Error('This photo is too large to edit on this device')
      }
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        bitmap,
      )
      bitmap.close()
      source = { width, height }
    },
    /** Read the canvas in the same task, before the browser clears it. */
    draw(
      edits: Edits,
      {
        opaque = false,
        wholeFrame = false,
        sourceSize = source,
        maxLongEdge,
      }: DrawOptions = {},
    ) {
      const size = wholeFrame
        ? frameSize(edits, sourceSize)
        : editedSize(edits, sourceSize)
      const scale = maxLongEdge ? Math.min(1, maxLongEdge / longEdge(size)) : 1
      const width = Math.max(1, Math.round(size.width * scale))
      const height = Math.max(1, Math.round(size.height * scale))
      if (canvas.width !== width) canvas.width = width
      if (canvas.height !== height) canvas.height = height
      gl.viewport(0, 0, width, height)
      gl.uniform2f(uniform('size'), width, height)
      gl.uniform1i(uniform('opaque'), Number(opaque))
      const transform = Boolean(
        edits.turns || edits.flip || edits.angle || (!wholeFrame && edits.crop),
      )
      gl.uniform1i(uniform('transformPhoto'), Number(transform))
      if (transform) {
        const origin = sourcePoint(edits, sourceSize, 0, 0, wholeFrame)
        const right = sourcePoint(edits, sourceSize, 1, 0, wholeFrame)
        const bottom = sourcePoint(edits, sourceSize, 0, 1, wholeFrame)
        gl.uniformMatrix3fv(uniform('toSource'), false, [
          right.x - origin.x,
          right.y - origin.y,
          0,
          bottom.x - origin.x,
          bottom.y - origin.y,
          0,
          origin.x,
          origin.y,
          1,
        ])
      }
      for (const name of ADJUSTMENTS)
        gl.uniform1f(uniform(name), edits[name] / 100)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      return canvas
    },
    isLost: () => gl.isContextLost(),
    dispose() {
      gl.getExtension('WEBGL_lose_context')?.loseContext()
    },
  }
}
