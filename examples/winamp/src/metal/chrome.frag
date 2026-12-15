#version 300 es
precision highp float;
precision highp sampler2D;

in vec2 uv;
out vec4 color;
uniform sampler2D paint;
uniform sampler2D elevation;
uniform vec4 light;
uniform float height;
uniform float flash;
uniform float shadows;

#define mapSize vec2(textureSize(paint, 0))
const vec3 silver = vec3(.96,.98,1.);
const vec3 brass = vec3(1.,.79,.5);

float depthAt(vec2 p, float lod) {
  return dot(textureLod(elevation, p / mapSize, lod).rg, vec2(32.,32./255.));
}

float depthAt(vec2 p) {
  return depthAt(p,0.);
}

float box(vec2 p, vec2 halfSize, float radius) {
  vec2 q = abs(p) - halfSize + radius;
  return length(max(q,0.)) + min(max(q.x,q.y),0.) - radius;
}

float grain(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973));
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z) - .5;
}

// Follow the line from this surface point to the light. Sample densely near
// contact and widen the penumbra as the blocker moves away from the receiver.
float visibility(vec2 p, float z, vec3 lamp) {
  float distance = length(lamp.xy);
  if (distance < 1.) return 1.;
  float slope = lamp.z / distance;
  vec2 dir = lamp.xy / distance;
  float horizon = -1.;
  for (int i = 0; i < 20; ++i) {
    float stepIndex = float(i);
    float d = 1.4 + stepIndex * (1.15 + stepIndex * .085);
    float h = z + slope * d;
    if (h > 25.) break;
    float blocker = depthAt(p + dir * d, log2(1. + d * .26)) - h;
    float width = .7 + d * (.09 + 18. / distance);
    horizon = max(horizon, (blocker - .6) / width);
  }
  return 1. - smoothstep(-1.,1.,horizon);
}

// Broad studio reflections and two narrow strip lights roll over the bevels.
vec3 studio(vec3 ray) {
  float u = ray.x + .21 * ray.y;
  vec3 sky = mix(vec3(.18,.19,.23),vec3(.55,.74,.99),smoothstep(.02,.44,abs(u)));
  sky += vec3(.34,.23,.1) * smoothstep(.1,.53,-u);
  sky += silver * .68 * exp(-abs(u - .58) * 21.);
  sky += vec3(1.,.88,.68) * .8 * exp(-abs(u + .34) * 32.);
  sky += vec3(.6,.75,.95) * .55 * exp(-abs(ray.y + .49) * 28.);
  return sky;
}

// Polished brass mirrors the bright ceiling and narrow lights on the workbench.
vec3 brassReflection(vec3 ray) {
  float band = ray.y + .09 * ray.x;
  float ceiling = smoothstep(-.05,.48,-band);
  float strips = exp(-abs(band + .31) * 10.) + .65 * exp(-abs(band - .67) * 14.);
  float edge = exp(-abs(abs(ray.x) - .7) * 18.);
  return brass * (.27 + .58 * ceiling + .64 * edge)
    + vec3(1.,.92,.76) * strips;
}

void main() {
  vec2 p = uv * vec2(mapSize.x,height);
  float outer = box(p - vec2(639.,height * .5),vec2(635.,height * .5 - 4.),32.);
  if (outer > 1. || (p.x > 34. && p.x < 1144. && p.y > 1356. && p.y < height - 36.)) {
    color = vec4(0.);
    return;
  }

  vec2 delta = light.xy - p;
  float power = light.z * exp(-dot(delta,delta) / 88000.);
  float glass = box(p - vec2(639.,425.),vec2(575.,329.),14.);
  if (glass < 0.) {
    float recess = box(p - vec2(642.,432.),vec2(575.,329.),14.);
    float shade = .64 * smoothstep(-17.,9.,recess);
    if (power * shadows > .001 && glass > -65.) {
      float blocked = 1. - visibility(p,1.,vec3(delta,104.));
      shade += (1. - shade) * (1. - exp(-power * shadows * blocked));
    }
    float sheen = power * (.07 * exp(-dot(delta,delta) / 23000.)
      + .035 * exp(-abs(delta.x + .38 * delta.y) / 28.));
    float reflection = sheen * (1. - smoothstep(535.,625.,p.y));
    float alpha = shade + reflection * (1. - shade);
    color = vec4(vec3(.79,.90,1.) * reflection * (1. - shade) / max(alpha,.001),alpha);
    return;
  }

  vec4 pigment = textureLod(paint,p / mapSize,0.);
  float grip = smoothstep(.55,.95,pigment.a);
  vec3 tint = mix(silver,brass,min(1.,2. * pigment.a));
  float ink = smoothstep(.06,.38,dot(pigment.rgb,vec3(.3,.55,.15)));
  float z = depthAt(p);
  vec2 dx = vec2(1.25,0.);
  vec2 dy = dx.yx;
  vec2 slope = vec2(depthAt(p - dx) - depthAt(p + dx),
                    depthAt(p - dy) - depthAt(p + dy)) / 2.5;
  float brush = grain(floor(p * vec2(.09,1.4)));
  vec3 n = normalize(vec3(slope + vec2(0.,.012 * brush),1.));
  vec3 eye = normalize(vec3((vec2(640.,750.) - p) * .00068,1.));
  vec3 ray = reflect(-eye,n);
  vec3 reflected = studio(ray) * tint;
  vec3 metal = mix(pigment.rgb, reflected, ink * (.25 + .16 * (1. - n.z)));
  vec3 lamp = vec3(delta,105. - z);
  vec3 l = normalize(lamp);
  if (grip > 0.) {
    // The local light moves the reflected bands across the curved grip.
    vec3 incoming = normalize(mix(eye,l,.85 * power));
    metal = mix(metal, brassReflection(reflect(-incoming,n)), grip * ink * .72);
  }

  // Nearby higher surfaces cut off ambient light in seams and underneath caps.
  vec2 offset = vec2(7.,0.);
  vec4 neighbors = vec4(depthAt(p - offset,2.4),depthAt(p + offset,2.4),
                        depthAt(p - offset.yx,2.4),depthAt(p + offset.yx,2.4));
  float cavity = dot(clamp((neighbors - z) / 10.,0.,1.),vec4(.22));
  float key = dot(n.xy,vec2(-.42,-.91));
  vec3 surface = metal * (1.01 + .38 * min(key,0.)) + tint * ink * .38 * max(key,0.);
  surface += .023 * brush + .016 * grain(floor(p));
  surface *= (1. - cavity) * (.59 + .41 * visibility(p,z,vec3(-.43,-.91,1.05)));

  if (power > .001) {
    vec3 halfVector = normalize(l + vec3(0.,0.,1.));
    float facing = max(0.,dot(n,l));
    float spec = max(0.,dot(n,halfVector));
    // The narrow reflection follows the grain of the metal and breaks up on ribs.
    vec3 miss = reflect(-l,n) - vec3(0.,0.,1.);
    float strip = exp(-dot(miss * vec3(90.,11.,30.),miss));
    float reflection = .13 * pow(spec,24.) + (.29 + .32 * flash) * pow(spec,185.) + .42 * strip;
    float softbox = exp(-dot(miss * vec3(3.,58.,9.),miss));
    reflection += grip * (1.18 * softbox + .5 * pow(spec,48.));
    float direct = visibility(p,z,lamp) * smoothstep(-.16,.22,dot(n,l));
    float shade = exp(-shadows * power * (1. - direct) * .92);
    float falloff = power * lamp.z * inversesqrt(dot(lamp,lamp));
    vec3 fill = (metal * .16 + tint * .08) * facing + mix(tint,vec3(1.,.94,.8),grip) * reflection;
    surface *= shade;
    surface += ink * falloff * direct * fill * max(vec3(0.), 1.21 - .94 * surface);
  }
  color = vec4(surface,1. - smoothstep(-1.,1.,outer));
}
