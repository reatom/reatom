/**
 * Materials of living things. Dry, everything is pale and warm. Where water
 * goes, colour spreads, and flowers come out of the ground. The wind is the
 * speed of the finger. Wink pushes nearby leaves away from the path.
 */
import * as THREE from 'three'

import { isCalm } from './look.ts'

export const SPOTS = 10
export const soul = {
  uTime: { value: 0 },
  uBrush: { value: new THREE.Vector4(0, 0, 0, 0) },
  uWind: { value: new THREE.Vector3() },
  /** Life of the whole garden, from 0 to 1. */
  uLife: { value: 0 },
  /** Places with water: x, y, z and the radius. */
  uSpots: {
    value: Array.from({ length: SPOTS }, () => new THREE.Vector4(0, 0, 0, 0)),
  },
}

const VERTEX = /* glsl */ `
  attribute vec3 soul;
  attribute vec3 root;
  uniform float uTime, uLife;
  uniform vec3 uWind;
  uniform vec4 uBrush;
  uniform vec4 uSpots[${SPOTS}];
  varying float vDry, vFront;
  varying vec2 vPlace;
  float lifeAt(vec3 p, out float front) {
    float life = uLife;
    front = 0.;
    for (int i = 0; i < ${SPOTS}; i++) {
      vec4 s = uSpots[i];
      if (s.w <= 0.) continue;
      float d = distance(p, s.xyz);
      life = max(life, 1. - smoothstep(s.w - .9, s.w, d));
      front = max(front, smoothstep(s.w - 1.1, s.w - .3, d) * (1. - smoothstep(s.w - .3, s.w, d)));
    }
    return life;
  }`
const MOVE = /* glsl */ `
  #include <begin_vertex>
  vec3 place = (modelMatrix * vec4(mix(position, root, soul.z), 1.)).xyz;
  vPlace = place.xz;
  float life = lifeAt(place, vFront);
  // The light runs only over living things.
  vFront *= max(soul.x, soul.z);
  vDry = (1. - life) * soul.x;
  // A flower opens a little too far and comes back.
  float open = smoothstep(.15, .85, life);
  open *= 1. + .35 * sin(open * 3.1416);
  // Asleep, it is a small pale bud.
  float asleep = 1. - open;
  open = max(open, .34);
  vDry = mix(vDry, asleep, soul.z);
  transformed = mix(transformed, root + (transformed - root) * open, soul.z);
  float gust = sin(uTime * 1.7 + place.x * 1.3 + place.z * .9) * .5
    + sin(uTime * 2.9 + place.x * 2.1 - place.z * 1.7) * .25;
  transformed.xz += (vec2(.05, .03) * gust + uWind.xz) * soul.y;
  if (soul.y > 0. && uBrush.w > 0.) {
    // Height keeps leaves on a different island still. Roots stay planted.
    vec3 away = place - uBrush.xyz;
    float bend = (1. - smoothstep(.45, 1.48, length(away))) * uBrush.w;
    transformed.xz += away.xz * (.67 * bend * soul.y);
  }`
const COLOUR = /* glsl */ `
  #include <color_fragment>
  {
    float light = dot(diffuseColor.rgb, vec3(.25, .6, .15));
    vec3 dry = ${
      isCalm
        ? 'mix(vec3(.42, .22, .30), vec3(.88, .62, .52), smoothstep(.05, .6, light))'
        : 'mix(vec3(.30, .19, .20), vec3(.93, .80, .55), smoothstep(.01, .5, light))'
    };
    // Some old green stays in the grass: it sleeps.
    float patches = .5 + .5 * sin(vPlace.x * 1.7 + 1.) * cos(vPlace.y * 2.1);
    diffuseColor.rgb = mix(diffuseColor.rgb, dry, vDry * mix(.62, .84, patches));
    diffuseColor.rgb += vec3(.45, .5, .2) * vFront * .35;
  }`

/** Adds life, wind and a light edge to a material of three.js. */
const withSoul = <M extends THREE.Material>(
  material: M,
  rim: number,
  inner = 0,
) => {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, soul)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${VERTEX}`)
      .replace('#include <begin_vertex>', MOVE)
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying float vDry, vFront;\nvarying vec2 vPlace;',
      )
      .replace('#include <color_fragment>', COLOUR)
      .replace(
        '#include <opaque_fragment>',
        /* glsl */ `
        float edge = pow(1. - clamp(dot(normalize(vViewPosition), normal), 0., 1.), 2.5);
        outgoingLight += vec3(1., .93, .82) * edge * ${rim.toFixed(2)} * (diffuseColor.rgb * .7 + .3);
        outgoingLight += diffuseColor.rgb * ${inner.toFixed(2)};
        #include <opaque_fragment>`,
      )
  }
  // Without a key, three.js takes the first program for all of them.
  material.customProgramCacheKey = () => `soul ${rim} ${inner}`
  return material
}

/**
 * Water that runs. `stream` runs along the y axis of its shape, `water` lies
 * flat. The lines of light are a little brighter than the water.
 */
const water = (isStream: boolean) =>
  new THREE.ShaderMaterial({
    uniforms: { uTime: soul.uTime },
    vertexShader: /* glsl */ `
      varying vec2 at;
      varying float high;
      void main() {
        vec3 w = (modelMatrix * vec4(position, 1.)).xyz;
        at = ${isStream ? 'vec2((position.x + position.z) * 3., position.y * 1.1)' : 'vec2(w.x + w.z, w.x - w.z) * 1.5'};
        high = normal.y;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec2 at;
      varying float high;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3. - 2. * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x),
          mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
      }
      void main() {
        float t = uTime * ${isStream ? '2.2' : '.8'};
        vec2 p = ${isStream ? 'at * vec2(2.2, 1.6) - vec2(0., t)' : 'at * 1.7 + vec2(t * .7, t * .4)'};
        float a = noise(p), b = noise(p * 2.1 + 7.);
        float line = smoothstep(.06, .0, abs(a * .65 + b * .35 - .5));
        vec3 c = mix(vec3(.05, .42, .74), vec3(.16, .68, .93), smoothstep(.25, .75, a));
        c = mix(c, vec3(.86, .97, 1.), line * .75);
        gl_FragColor = vec4(c, 1.);
        #include <colorspace_fragment>
      }`,
  })

export const makeMaterials = (): Record<string, THREE.Material> => {
  const lit = { vertexColors: true }
  const both = { ...lit, side: THREE.DoubleSide }
  return {
    land: withSoul(new THREE.MeshLambertMaterial(lit), 0.12),
    calm: withSoul(new THREE.MeshLambertMaterial(lit), 0),
    matte: withSoul(new THREE.MeshLambertMaterial(lit), 0.22),
    leaf: withSoul(new THREE.MeshLambertMaterial(both), 0.25, 0.1),
    petal: withSoul(new THREE.MeshLambertMaterial(both), 0.12, 0.1),
    /** Flowers that come out of the ground. They cast no shadow. */
    bloom: withSoul(new THREE.MeshLambertMaterial(both), 0.2, 0.22),
    gloss: withSoul(
      new THREE.MeshPhongMaterial({
        ...lit,
        shininess: 70,
        specular: '#7a6a58',
      }),
      0.28,
    ),
    glow: new THREE.MeshBasicMaterial({ ...lit, toneMapped: false }),
    water: water(false),
    stream: water(true),
    cloud: withSoul(
      new THREE.MeshLambertMaterial({
        ...lit,
        emissive: '#cfe0f5',
        emissiveIntensity: 0.32,
      }),
      0.4,
    ),
  }
}
