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

#define mapSize vec2(textureSize(paint, 0))
const vec3 silver = vec3(.96,.98,1.);
const vec3 gold = vec3(1.,.85,.64);
const float focalLength = 1750.;
const float panelZ = 9.;
const float lampZ = 105.;
const float lampRadius = 18.;
const vec2 keyDir = normalize(vec2(-.48,-.88));
const vec3 warm = vec3(1.,.94,.83);
const vec3 cool = vec3(.68,.84,1.);

float depthAt(vec2 p, float lod) {
  return dot(textureLod(elevation, p / mapSize, lod).rg, vec2(32.,32./255.));
}

float depthAt(vec2 p) {
  return depthAt(p,0.);
}

// The panel at z = 9 is the reference plane for the native controls.
vec2 raySample(vec2 pixel, vec2 towardEye, float z) {
  return vec2(z,z - depthAt(pixel + towardEye * (z - panelZ)));
}

// Trace from the camera to the first visible surface. Each step moves at
// most one texel along either axis, even at the corners in compact mode.
vec3 projectSurface(vec2 pixel, vec2 towardEye) {
  vec2 above = raySample(pixel,towardEye,25.);
  vec2 below = above;
  for (int i = 0; i < 13; ++i) {
    below = raySample(pixel,towardEye,above.x - 2.);
    if (below.y <= 0.) break;
    above = below;
  }
  // Refine steep edges and interpolate the signed gap for smooth travel.
  for (int i = 0; i < 2; ++i) {
    vec2 mid = raySample(pixel,towardEye,.5 * (below.x + above.x));
    if (mid.y <= 0.) below = mid;
    else above = mid;
  }
  float z = mix(below.x,above.x,-below.y / (above.y - below.y));
  return vec3(pixel + towardEye * (z - panelZ),z);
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
float visibility(vec2 p, float z, vec3 lamp, float radius) {
  float distance = length(lamp.xy);
  if (distance < .001) return 1.;
  float slope = lamp.z / distance;
  float spread = .09 + radius / distance;
  vec2 dir = lamp.xy / distance;
  float horizon = -1.;
  for (int i = 0; i < 20; ++i) {
    float stepIndex = float(i);
    float d = 1.4 + stepIndex * (1.15 + stepIndex * .085);
    float h = z + slope * d;
    if (h > 25.) break;
    float blocker = depthAt(p + dir * d, log2(1. + d * .26)) - h;
    float width = .7 + d * spread;
    horizon = max(horizon, (blocker - .6) / width);
  }
  return 1. - smoothstep(-1.,1.,horizon);
}

// The broad panels reflect blue sky and a warm floor. Narrow light strips
// catch the rolled edges as their normals turn away from the viewer.
vec3 studio(vec3 ray) {
  float u = ray.x + .17 * ray.y;
  vec3 sky = mix(vec3(.17,.15,.18),vec3(.43,.69,1.),smoothstep(.03,.19,abs(u)));
  sky = mix(sky,vec3(1.,.85,.62),smoothstep(.26,.42,-u));
  sky += silver * .83 * exp(-abs(u - .32) * 21.);
  sky += vec3(1.,.93,.78) * .9 * exp(-abs(u + .21) * 28.);
  sky += vec3(.83,.91,1.) * 1.4 * exp(-abs(abs(ray.y) - .68) * 32.);
  return sky;
}

// Pale gold in the ceiling reflection, deeper amber below the horizon.
vec3 goldReflection(vec3 ray) {
  float band = ray.y + .045 * ray.x;
  float ceiling = 1. - smoothstep(.06,.38,band);
  float strip = 1. - smoothstep(.055,.15,abs(band + .08));
  float edge = exp(-abs(abs(ray.x) - .58) * 13.);
  return mix(vec3(.32,.17,.065),vec3(.74,.57,.39),ceiling)
    + vec3(1.,.98,.95) * (.89 * strip + .81 * exp(-abs(band - .74) * 14.) + .95 * edge);
}

void main() {
  vec2 p = uv * vec2(mapSize.x,height);
  vec2 center = vec2(mapSize.x,height) * .5;
  vec2 towardEye = (center - p) / focalLength;
  float outer = box(p - vec2(639.,height * .5),vec2(635.,height * .5 - 4.),32.);
  float glass = box(p - vec2(639.,425.),vec2(575.,329.),14.);
  // The inside and outside edges face opposite ways. Take derivatives before
  // the cutouts discard fragments, with screen Y increasing down the player.
  float edge = min(-outer,glass);
  vec2 outward = vec2(-dFdx(edge),dFdy(edge));
  float list = box(p - vec2(589.,(height + 1320.) * .5),vec2(555.,(height - 1392.) * .5),0.);
  if (outer > 1. || list < 0.) {
    color = vec4(0.);
    return;
  }

  // Place the lamp on the mirror ray through the cursor on the flat panel.
  // Raised controls then displace the glint according to their real height.
  vec2 lampXY = light.xy + (light.xy - center) * ((lampZ - panelZ) / focalLength);
  vec2 delta = light.xy - p;
  float power = light.z * exp(-dot(delta,delta) / 88000.);
  if (glass < 0.) {
    vec2 back = p + (1. - panelZ) * towardEye;
    float recess = box(back - vec2(642.,432.),vec2(575.,329.),14.);
    float shade = .64 * smoothstep(-17.,9.,recess);
    if (power > .001 && glass > -65.) {
      float blocked = 1. - visibility(back,1.,vec3(lampXY - back,lampZ - 1.),lampRadius);
      shade += (1. - shade) * (1. - exp(-power * blocked));
    }
    float sheen = power * (.07 * exp(-dot(delta,delta) / 23000.)
      + .035 * exp(-abs(delta.x + .38 * delta.y) / 28.));
    float reflection = sheen * (1. - smoothstep(535.,625.,p.y));
    float alpha = shade + reflection * (1. - shade);
    color = vec4(vec3(.79,.90,1.) * reflection * (1. - shade) / max(alpha,.001),alpha);
    return;
  }

  // Keep the DOM openings and outer silhouette fixed at their cut lines.
  float margin = min(edge,list);
  vec3 hit = projectSurface(p,towardEye * smoothstep(0.,8.,margin));
  p = hit.xy;
  float z = hit.z;
  vec4 pigment = textureLod(paint,p / mapSize,0.);
  float grip = smoothstep(.55,.95,pigment.a);
  float gilding = min(1.,2. * pigment.a);
  vec3 tint = mix(silver,gold,gilding);
  float ink = smoothstep(.06,.38,dot(pigment.rgb,vec3(.3,.55,.15)));
  vec2 dx = vec2(1.25,0.);
  vec2 dy = dx.yx;
  vec2 slope = vec2(depthAt(p - dx) - depthAt(p + dx),
                    depthAt(p - dy) - depthAt(p + dy)) / 2.5;
  // Fine horizontal polishing marks perturb reflections in the metal only.
  vec2 streak = p * vec2(.04,1.);
  float brush = mix(grain(floor(streak)),grain(floor(streak) + vec2(1.,0.)),fract(streak.x));
  brush *= ink * (1. - grip);
  vec3 n = normalize(vec3(slope + vec2(0.,.009 * brush),1.));
  vec3 eye = normalize(vec3(towardEye,1.));
  vec3 ray = reflect(-eye,n);
  vec3 reflected = studio(ray) * tint;
  float bevel = 1. - n.z;
  vec3 metal = mix(pigment.rgb, reflected, ink * (.10 + .30 * bevel));
  // The studio stays fixed when the pointer light moves.
  if (grip > 0.) metal = mix(metal,goldReflection(ray),grip * ink * .85);

  // Nearby higher surfaces cut off ambient light in seams and underneath caps.
  vec2 offset = vec2(7.,0.);
  vec4 neighbors = vec4(depthAt(p - offset,2.4),depthAt(p + offset,2.4),
                        depthAt(p - offset.yx,2.4),depthAt(p + offset.yx,2.4));
  float cavity = dot(clamp((neighbors - z) / 10.,0.,1.),vec4(.22));
  float key = dot(n.xy,keyDir);
  // Lift the midtones without washing out ink, grooves or contact shadows.
  float luma = dot(metal,vec3(.28,.6,.12));
  metal += ink * (mix(.33,.17,gilding) * (metal - luma) + .36 * metal * (1. - metal));
  vec3 surface = metal * (1.02 + .5 * min(key,0.));
  surface += tint * ink * (.49 * warm * max(key,0.) + .19 * cool * max(-key,0.));

  // A thin reflection and a wider shoulder follow the rolled case and bezel.
  // Both catch the warm key and a weaker cool light from the opposite corner.
  float rim = 0.;
  if (edge < 11.) {
    float pixelWidth = length(outward);
    outward /= max(pixelWidth,.001);
    float facing = dot(outward,keyDir);
    float d = abs(edge - (glass < -outer ? 4.5 : 2.8));
    vec2 bands = max(vec2(0.),1. - d / vec2(max(1.55,1.5 * pixelWidth),5.5));
    rim = max(bands.x * bands.x,.38 * bands.y * bands.y) + .09 * exp(-.28 * d);
    vec3 shine = warm * max(facing,0.) + .58 * cool * max(-facing,0.);
    surface += rim * ink * shine * (1.12 - clamp(surface,0.,1.));
  }
  surface += .021 * brush + .009 * grain(floor(p));
  // The polished trim retains the studio reflection inside the recessed rail.
  float polish = gilding * (1. - grip) * smoothstep(.3,.9,luma);
  float sheen = .62 + .38 * smoothstep(0.,.18,bevel);
  // The directional key has a fixed angular spread. Only the cursor lamp
  // uses a physical radius in panel pixels.
  float keyLight = visibility(p,z,vec3(keyDir,1.05),.55);
  float overhead = 1. - smoothstep(0.,1100.,p.y);
  float raised = smoothstep(13.,20.,z);
  float silverMask = ink * (1. - gilding);
  float exposure = .82 + silverMask * (.13 * overhead + .09 * raised);
  vec3 ceiling = mix(vec3(1.,.97,1.02),vec3(1.,.97,.88),smoothstep(.16,.22,-ray.x));
  surface *= mix(vec3(1.),ceiling,overhead * silverMask);
  float ambient = exposure * (.68 + .32 * keyLight);
  surface *= (1. - cavity) * mix(ambient,1.,polish * sheen);
  // Let the brightest parts of the rolled lip approach ivory.
  surface += polish * mix(vec3(.07,.025,0.),vec3(.16,.15,.14),smoothstep(.85,1.,luma));

  if (power > .001) {
    vec3 lamp = vec3(lampXY - p,lampZ - z);
    vec3 l = normalize(lamp);
    vec3 halfVector = normalize(l + eye);
    float facing = max(0.,dot(n,l));
    float spec = max(0.,dot(n,halfVector));
    // The narrow reflection follows the grain of the metal and breaks up on ribs.
    vec3 miss = reflect(-l,n) - eye;
    float strip = exp(-dot(miss * vec3(90.,11.,30.),miss));
    vec2 play = p - vec2(231.5,974.5);
    if (abs(play.x) < 61. && abs(play.y) < 55.5) {
      vec2 tangent = vec2(-play.y,play.x) / max(length(play),1.);
      float across = dot(tangent,miss.xy);
      float spun = exp(-85. * across * across - 2. * dot(miss,miss));
      strip = mix(strip,1.4 * spun,smoothstep(4.,12.,-box(play,vec2(61.,55.5),15.)));
    }
    float reflection = .13 * pow(spec,24.) + (.29 + .32 * flash) * pow(spec,185.) + .42 * strip;
    if (grip > 0.) {
      // The broad lamp and its narrow upright edge sweep across the ribs.
      float softbox = exp(-dot(miss * vec3(3.,58.,9.),miss));
      float glint = exp(-dot(miss * vec3(154.,2.4,3.),miss));
      reflection += grip * (1.04 * softbox + .8 * glint + .45 * pow(spec,48.));
    }
    if (rim > 0.) {
      float along = dot(delta,vec2(-outward.y,outward.x));
      reflection += rim * 1.3 * exp(-along * along / 1500.);
    }
    float direct = visibility(p,z,lamp,lampRadius) * smoothstep(-.16,.22,dot(n,l));
    float shade = exp(-power * (1. - direct) * .92);
    float falloff = power * lamp.z * inversesqrt(dot(lamp,lamp));
    vec3 fill = (metal * .16 + tint * .08) * facing + mix(tint,vec3(1.,.94,.8),grip) * reflection;
    surface *= shade;
    surface += ink * falloff * direct * fill * max(vec3(0.), 1.21 - .94 * surface);
  }
  // Ease bright glints into white so the colored shoulders survive.
  vec3 peak = max(surface - .95,0.);
  surface -= peak * peak / (.05 + peak);
  color = vec4(surface,1. - smoothstep(-1.,1.,outer));
}
