import * as THREE from 'three'

import type { Mood } from '../engine/build.ts'
import type { Paint } from '../engine/world.ts'

export const TONES = 16
/** Tones from here on belong to the robot and the lights. */
export const OWN = 8

const PAINTS: Paint[] = [
  'plain',
  'tile',
  'trim',
  'brick',
  'window',
  'windows',
  'door',
  'magnet',
  'goal',
  'plate',
  'grip',
  'water',
  'fall',
  'grass',
  'arch',
  'none',
]
export const paintCode = (paint: Paint) => PAINTS.indexOf(paint)

/** One set of values for everything on the screen. */
export const shared = {
  uTime: { value: 0 },
  uLit: { value: 0 },
  uCall: { value: 0 },
  uFoldOn: { value: 1 },
  uUp: { value: new THREE.Vector3() },
  uScreen: { value: new THREE.Vector2(1, 1) },
  uSky: { value: [0, 1, 2].map(() => new THREE.Color()) },
  uDusk: { value: [0, 1, 2].map(() => new THREE.Color()) },
  uShade: { value: new THREE.Color() },
  uGlow: { value: new THREE.Color() },
  uMist: { value: -8 },
  uTones: {
    value: Array.from({ length: TONES * 3 }, () => new THREE.Color()),
  },
  uWet: { value: 0 },
  /** The sky goes along when the camera turns. */
  uPan: { value: new THREE.Vector2() },
  uMoon: { value: new THREE.Vector4(0.5, 0.72, 0.2, 0) },
}

const skyCode = /* glsl */ `
  uniform vec3 uSky[3];
  uniform vec3 uDusk[3];
  uniform vec2 uScreen;
  uniform float uLit;
  vec3 skyAt(float y) {
    vec3 a = mix(uDusk[2], uSky[2], uLit);
    vec3 b = mix(uDusk[1], uSky[1], uLit);
    vec3 c = mix(uDusk[0], uSky[0], uLit);
    return y < .45 ? mix(a, b, smoothstep(0., .45, y)) : mix(b, c, smoothstep(.45, 1., y));
  }
`

const vertex = /* glsl */ `
  attribute float aTone;
  attribute float aPaint;
  attribute float aFold;
  attribute float aSeed;
  uniform float uFold;
  uniform float uFoldOn;
  uniform vec3 uUp;
  varying vec3 vNormal2;
  varying vec2 vUv2;
  varying float vHeight;
  flat varying int vTone;
  flat varying int vPaint;
  flat varying float vSeed;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.);
    vHeight = dot(world.xyz, uUp);
    world.xyz += aFold * uFold * uFoldOn;
    vNormal2 = normalize(mat3(modelMatrix) * normal);
    vUv2 = uv;
    vTone = int(aTone + .5);
    vPaint = int(aPaint + .5);
    vSeed = aSeed;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`

const fragment = /* glsl */ `
  uniform vec3 uTones[${TONES * 3}];
  uniform vec3 uShade;
  uniform vec3 uGlow;
  uniform float uMist;
  uniform float uTime;
  uniform float uWet;
  uniform float uFlash;
  uniform float uCall;
  ${skyCode}
  varying vec3 vNormal2;
  varying vec2 vUv2;
  varying float vHeight;
  flat varying int vTone;
  flat varying int vPaint;
  flat varying float vSeed;

  float line(float d, float w) {
    float a = fwidth(d) * .8;
    return 1. - smoothstep(w - a, w + a, abs(d));
  }
  float fill(float d) {
    float a = fwidth(d) * .8;
    return 1. - smoothstep(-a, a, d);
  }
  float archShape(vec2 p, float w, float h) {
    // Rectangle with a round top. The origin is the middle of the base.
    float body = max(abs(p.x) - w, max(-p.y, p.y - h));
    float top = length(vec2(p.x, p.y - h)) - w;
    return min(body, top);
  }

  void main() {
    vec3 n = normalize(vNormal2);
    vec3 w = n * n;
    vec3 top = uTones[vTone * 3];
    vec3 right = uTones[vTone * 3 + 1];
    vec3 left = uTones[vTone * 3 + 2];
    vec3 color =
      w.y * (n.y > 0. ? top : left * .72) +
      w.x * (n.x > 0. ? right : left * .86) +
      w.z * (n.z > 0. ? left : right * .8);
    float glow = 0.;
    vec3 glowColor = uGlow;
    vec2 q = vUv2 - .5;
    float edge = max(abs(q.x), abs(q.y));

    if (vPaint == 1 || vPaint == 8 || vPaint == 9 || vPaint == 10) {
      color *= 1. - .1 * line(edge - .5, .022);
      color = mix(color, color * 1.045, fill(edge - .36));
    }
    if (vPaint == 2) {
      // A light band under the floor.
      float y = vUv2.y;
      color = mix(color, mix(color, top, .55), fill(y - .17));
      color *= 1. - .12 * line(y - .19, .014);
    }
    if (vPaint == 3) {
      float row = floor(vUv2.y * 4.);
      vec2 b = vec2(fract(vUv2.x * 2. + .5 * mod(row, 2.)), fract(vUv2.y * 4.));
      float pick = fract(sin(row * 7.1 + floor(vUv2.x * 2. + .5 * mod(row, 2.)) * 3.7 + vSeed * 91.) * 43.7);
      float inside = fill(max(abs(b.x - .5) * .5 - .2, abs(b.y - .5) * .25 - .085));
      color *= 1. + (step(.72, pick) * .1 - .02) * inside;
    }
    if (vPaint == 4 || vPaint == 5) {
      vec2 p = vec2(q.x, .5 - q.y - .5);
      float d;
      if (vPaint == 4) d = archShape(vec2(q.x, -q.y + .28), .15, .36);
      else d = min(archShape(vec2(abs(q.x) - .22, -q.y + .2), .09, .26), 9.);
      float on = smoothstep(vSeed * .8, vSeed * .8 + .15, uLit);
      color = mix(color, mix(right, left, .5) * 1.16, fill(d - .05));
      vec3 pane = mix(uTones[vTone * 3 + 2] * .42, glowColor, on);
      color = mix(color, pane, fill(d));
      glow = fill(d) * on;
    }
    if (vPaint == 6 || vPaint == 14) {
      float d = archShape(vec2(q.x, -q.y + .5), .27, .5);
      color = mix(color, top, fill(d - .07) * .7);
      color = mix(color, left * .38, fill(d));
      if (vPaint == 6) {
        float on = smoothstep(.2, .6, uLit);
        color = mix(color, mix(left * .5, glowColor, on * .8), fill(d + .05));
        color *= 1. - .25 * line(q.x, .012) * fill(d + .05);
        glow = fill(d + .05) * on * .7;
      }
    }
    if (vPaint == 7) {
      // Horseshoe magnets show where the feet hold.
      color *= 1. - .1 * line(edge - .5, .022);
      vec2 p = q;
      float ring = abs(length(p - vec2(0., .02)) - .2) - .065;
      float u = p.y > .02 ? max(abs(abs(p.x) - .2) - .065, p.y - .26) : ring;
      vec3 metal = p.y > .15 ? vec3(.93, .95, 1.) : vec3(1., .33, .33);
      color = mix(color, metal * mix(1.25, 1., uLit), fill(u) * .95);
    }
    if (vPaint == 8) {
      float r = length(q);
      float pulse = .5 + .5 * sin(uTime * 2.4);
      float rings = line(r - .33, .028) + fill(r - .17);
      color = mix(color, glowColor, rings * (.65 + .35 * pulse));
      glow = rings * .6;
    }
    if (vPaint == 9) {
      float r = length(q);
      color = mix(color, uTones[2 * 3 + 1], fill(r - .36));
      color = mix(color, uTones[2 * 3], fill(r - .28));
    }
    if (vPaint == 10) {
      vec2 g = abs(q) - .13;
      color = mix(color, color * 1.22, fill(length(g) - .055));
    }
    if (vPaint == 11 || vPaint == 12) {
      float run = vPaint == 12 ? vUv2.y * .5 + uTime * -1.1 : vUv2.y + uTime * -.55;
      float wave = sin(run * 12.566 + sin(vUv2.x * 9.) * .8) * .5 + .5;
      vec3 deep = uTones[5 * 3 + 1];
      vec3 foam = uTones[5 * 3];
      vec3 dry = uTones[5 * 3 + 2];
      vec3 wet = mix(deep, foam, step(.78, wave) * .8 + .12 * wave);
      color = mix(dry, wet, vSeed > .5 ? 1. : uWet);
      if (vPaint == 12) color = mix(color, foam, .25);
    }
    if (vPaint == 13) {
      float g = sin(vUv2.x * 21. + vSeed * 6.) * sin(vUv2.y * 19. + vSeed * 9.);
      color *= 1. + .05 * step(.45, g);
    }

    float own = vTone >= ${OWN} ? .4 : vTone == 2 ? .42 : .9;
    vec3 shaded = color * mix(vec3(1.), uShade, own);
    color = mix(shaded, color, uLit);
    color = mix(color, glowColor * 1.05, glow * mix(.35, .85, uLit) * step(.01, glow));
    color += uFlash * .35 * glowColor;
    if (vTone == 2) color += uCall * (.09 - .09 * cos(uTime * 3.)) * glowColor;
    float mist = smoothstep(uMist, uMist - 5.5, vHeight);
    color = mix(color, skyAt(gl_FragCoord.y / uScreen.y), mist);
    gl_FragColor = vec4(color, 1.);
    #include <colorspace_fragment>
  }
`

export const blockMaterial = () =>
  new THREE.ShaderMaterial({
    vertexShader: vertex,
    fragmentShader: fragment,
    uniforms: { ...shared, uFold: { value: 0 }, uFlash: { value: 0 } },
  })

export const skyMaterial = () =>
  new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: shared,
    vertexShader: /* glsl */ `
      void main() { gl_Position = vec4(position.xy, 1., 1.); }
    `,
    fragmentShader: /* glsl */ `
      ${skyCode}
      uniform float uTime;
      uniform vec4 uMoon;
      uniform vec2 uPan;
      uniform vec3 uGlow;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 45758.5); }
      float soft(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3. - 2. * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x),
                   mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
      }
      void main() {
        vec2 uv = gl_FragCoord.xy / uScreen;
        float side = min(uScreen.x, uScreen.y);
        vec2 p = gl_FragCoord.xy / side + uPan;
        vec3 color = skyAt(uv.y);

        vec2 cell = floor(p * 26.);
        vec2 inCell = fract(p * 26.) - .5;
        float seed = hash(cell);
        vec2 off = (vec2(hash(cell + 3.), hash(cell + 7.)) - .5) * .7;
        float twinkle = .55 + .45 * sin(uTime * (1. + seed * 2.) + seed * 40.);
        float star = step(.86, seed) * smoothstep(.1 * seed, 0., length(inCell - off));
        color += (1. - uLit * .85) * star * twinkle * smoothstep(.35, .8, uv.y) * .75;

        // The moon grows with every lantern. uMoon: x, y, radius, phase 0..1.
        vec2 m = (gl_FragCoord.xy - uMoon.xy * uScreen) / (side * uMoon.z);
        float d = length(m);
        float aa = fwidth(d);
        float disc = 1. - smoothstep(1. - aa, 1. + aa, d);
        float phase = uMoon.w;
        float y = sqrt(max(0., 1. - m.y * m.y));
        float edge = y * (1. - 2. * phase);
        float bright = disc * smoothstep(edge - .03, edge + .03, m.x) * step(.001, phase);
        vec3 pale = mix(vec3(1.), uGlow, .3);
        float craters = 0.;
        for (int i = 0; i < 9; i++) {
          vec2 at = vec2(hash(vec2(i, 1.)), hash(vec2(i, 5.))) * 1.7 - .85;
          float r = .09 + .2 * hash(vec2(i, 9.));
          craters = max(craters, 1. - smoothstep(r - .04, r, length(m - at)));
        }
        pale *= 1. - .055 * craters;
        color = mix(color, color * 1.14 + .03, disc * .8);
        color = mix(color, pale, bright);
        color += uGlow * .22 * phase * exp(-max(0., d - 1.) * 2.4) * (1. - disc);

        float band = soft(vec2(p.x * 1.4 + uTime * .012, p.y * 7.)) * .65
          + soft(vec2(p.x * 3. - uTime * .02, p.y * 15.)) * .35;
        color = mix(color, skyAt(max(0., uv.y - .2)) * 1.05,
          smoothstep(.55, .85, band) * .35 * smoothstep(1., .3, uv.y));
        gl_FragColor = vec4(color, 1.);
        #include <colorspace_fragment>
      }
    `,
  })

const OWN_TONES: [string, string, string][] = [
  ['#fffaf0', '#f3d9c4', '#e2c3bd'], // body
  ['#5fd6c4', '#35a6a4', '#2c8a97'], // bands
  ['#ff7f74', '#e2504f', '#b93f56'], // magnets
  ['#3b3c66', '#2a2a50', '#24244a'], // visor
  ['#c9fff2', '#a6fbea', '#8ff3e4'], // eyes
  ['#eef0fa', '#b9bfd8', '#99a0c4'], // metal
  ['#fff3b8', '#ffe07a', '#ffcf5a'], // bulb
  ['#6a5a78', '#4d4163', '#40375a'], // iron
]

/** Colours of the robot and the lights. They are the same everywhere. */
export const setOwnTones = () =>
  OWN_TONES.forEach((tone, i) =>
    tone.forEach((c, k) => shared.uTones.value[(OWN + i) * 3 + k]!.set(c)),
  )

/** Colours of a level. */
export const setMood = (mood: Mood) => {
  mood.sky.forEach((c, i) => shared.uSky.value[i]!.set(c))
  mood.dusk.forEach((c, i) => shared.uDusk.value[i]!.set(c))
  shared.uShade.value.set(mood.shade)
  shared.uGlow.value.set(mood.glow)
  mood.tones.forEach((tone, i) =>
    tone.forEach((c, k) => shared.uTones.value[i * 3 + k]!.set(c)),
  )
  // The cat has the same fur everywhere.
  ;['#f7b267', '#e08e50', '#bf6d52'].forEach((c, k) =>
    shared.uTones.value[7 * 3 + k]!.set(c),
  )
}
